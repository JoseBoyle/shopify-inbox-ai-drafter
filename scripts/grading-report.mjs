// Builds GRADING_REPORT.md from the promptfoo grading run.
//   node scripts/grading-report.mjs [path/to/grading-results.json]
// Every question Q-001..Q-120 gets a row, including ones not drafted or graded yet.
import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";

const ROOT = process.cwd();
// One or more promptfoo result files. Later files win for the same question (re-grades).
// Default: every output/grading-results*.json and grading-regrade*.json, oldest first.
const RESULT_FILES = process.argv.length > 2
  ? process.argv.slice(2)
  : fs.readdirSync(path.join(ROOT, "output"))
      .filter((f) => /^grading-(results|regrade).*\.json$/.test(f))
      .map((f) => path.join(ROOT, "output", f))
      .sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs);
const RESULTS = RESULT_FILES[0];
const REPORT = path.join(ROOT, "GRADING_REPORT.md");
const TOTAL = 120;
const SEND_READY_BAR = 72; // 60% of 120
const MADE_UP_BAR = 0;

const read = (file) =>
  Papa.parse(fs.readFileSync(path.join(ROOT, file), "utf8"), { header: true, skipEmptyLines: true }).data;
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

const questions = read("data/shopper-questions.csv");
const progressFile = path.join(ROOT, "output", "progress.json");
const drafted = fs.existsSync(progressFile) ? JSON.parse(fs.readFileSync(progressFile, "utf8")) : {};

// Collect graded results by question id. If several result files are merged later, the last one wins.
const graded = new Map();
let judgeModel = "";
for (const file of RESULT_FILES.filter((f) => fs.existsSync(f))) {
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  judgeModel = j.config?.defaultTest?.options?.provider?.id ?? judgeModel;
  for (const r of j.results?.results ?? []) {
    const id = r.vars?.question_id;
    if (!id) continue;
    const comps = r.gradingResult?.componentResults ?? [];
    const judge = comps.find((c) => c.assertion?.metric === "send-ready");
    const merchant = comps.find((c) => c.assertion?.metric === "says-merchant-will-check");
    const raw = judge?.reason ?? r.error ?? "No grading result";
    // A judge that echoes the template ("<comma-separated ...>") or returns no verdict gave no real grade.
    const judgeError =
      !judge ||
      /could not extract json|api call error|rate limit|<comma-separated|<match\||neither a pass verdict/i.test(raw);

    const madeUpMatch = raw.match(/MADE_UP=([^|]*)/i);
    const madeUp = madeUpMatch ? madeUpMatch[1].trim() : "";
    const madeUpList = !madeUp || /^none\.?$/i.test(madeUp) ? [] : madeUp.split(",").map((s) => s.trim()).filter(Boolean);
    const noteMatch = raw.match(/NOTE=([a-z-]+)/i);
    const explanation = raw.replace(/MADE_UP=[^|]*\|?/i, "").replace(/NOTE=[a-z-]+\s*\|?/i, "").trim();

    let reason = explanation;
    if (merchant && !merchant.pass) reason = `Doesn't say the merchant will check. ${reason}`;
    graded.set(id, {
      judgeError,
      sendReady: !judgeError && !!judge?.pass && (!merchant || merchant.pass),
      madeUpList,
      note: noteMatch ? noteMatch[1].toLowerCase() : "",
      reason: judgeError ? `Judge error: ${raw.slice(0, 160)}` : reason,
    });
  }
}

let sendReady = 0, notReady = 0, judgeErrors = 0, notGraded = 0, notDrafted = 0, madeUpTotal = 0;
const madeUpRows = [];
const noteCounts = { match: 0, mismatch: 0, "note-contradicts-page": 0 };
const rows = [];

for (const q of questions) {
  const g = graded.get(q.question_id);
  let verdict, reason = "", madeUp = "", note = "";
  if (g) {
    if (g.judgeError) { verdict = "⚠️ Judge error"; judgeErrors++; }
    else if (g.sendReady) { verdict = "✅ Send-ready"; sendReady++; }
    else { verdict = "❌ Not send-ready"; notReady++; }
    reason = g.reason;
    if (g.madeUpList.length) {
      madeUp = g.madeUpList.join(", ");
      madeUpTotal += g.madeUpList.length;
      madeUpRows.push(`${q.question_id} (${madeUp})`);
    }
    note = g.note;
    if (note in noteCounts) noteCounts[note]++;
  } else if (drafted[q.question_id]) {
    verdict = "⏳ Not graded yet"; notGraded++;
    reason = "Reply drafted; judge hasn't graded it yet.";
  } else {
    verdict = "⏳ Not drafted yet"; notDrafted++;
    reason = "No reply yet (free-tier daily limit). Run `npm run batch`, then grade.";
  }
  rows.push(`| ${q.question_id} | ${cell(q.question_category)} | ${q.answerable_from_page} | ${verdict} | ${cell(madeUp) || "—"} | ${cell(note) || "—"} | ${cell(reason)} |`);
}

const gradedCount = sendReady + notReady;
const outstanding = TOTAL - gradedCount; // not drafted, not graded, or judge errors
let status, why;
if (madeUpTotal > MADE_UP_BAR) {
  status = "❌ FAIL";
  why = `${madeUpTotal} made-up ingredient(s) found (bar: ${MADE_UP_BAR}). One invented ingredient fails the whole run.`;
} else if (sendReady + outstanding < SEND_READY_BAR) {
  status = "❌ FAIL";
  why = outstanding === 0
    ? `${sendReady}/${TOTAL} replies are send-ready, below the bar of ${SEND_READY_BAR}. Made-up ingredients: ${madeUpTotal}.`
    : `Even if all ${outstanding} outstanding replies were send-ready, the most possible is ${sendReady + outstanding}, below ${SEND_READY_BAR}.`;
} else if (outstanding === 0 && sendReady >= SEND_READY_BAR) {
  status = "✅ PASS";
  why = `${sendReady}/${TOTAL} send-ready (bar ${SEND_READY_BAR}) and zero made-up ingredients.`;
} else {
  status = "⏳ INCOMPLETE";
  why = `${outstanding} of ${TOTAL} replies are still outstanding, so the result isn't decided yet.`;
}

const md = `# Draft grading report: shopper reply drafter

> Generated by \`scripts/grading-report.mjs\` from ${RESULT_FILES.filter((f) => fs.existsSync(f)).map((f) => "`" + path.relative(ROOT, f).replace(/\\/g, "/") + "`").join(" + ")} on ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC.

## Result: ${status}

${why}

| Pass bar | Target | Actual | Status |
|---|---|---|---|
| Send-ready replies | at least ${SEND_READY_BAR} of ${TOTAL} (60%) | **${sendReady}** of ${TOTAL} | ${sendReady >= SEND_READY_BAR ? "✅ met" : outstanding > 0 && sendReady + outstanding >= SEND_READY_BAR ? "⏳ not yet" : "❌ missed"} |
| Made-up ingredients | ${MADE_UP_BAR} | **${madeUpTotal}**${madeUpRows.length ? ` (${madeUpRows.join("; ")})` : ""} | ${madeUpTotal > MADE_UP_BAR ? "❌ failed" : outstanding > 0 ? "✅ so far" : "✅ met"} |

**Coverage:** ${gradedCount} graded (${sendReady} send-ready, ${notReady} not send-ready) · ${judgeErrors} judge errors · ${notGraded} drafted but not graded · ${notDrafted} not drafted yet.

**Against expected_answer_note** (judge's comparison, shown separately; it doesn't decide the verdict): ${noteCounts.match} match · ${noteCounts.mismatch} mismatch · ${noteCounts["note-contradicts-page"]} where the note contradicts the product page.

## How replies were graded

- **Judge:** \`${judgeModel || "see promptfooconfig.grading.yaml"}\`, a different model from the drafter (\`nvidia/nemotron-3.5-super-vl:free\`). One call per reply via promptfoo \`llm-rubric\`.
- **Send-ready** means a store employee could send the reply as-is:
  - if \`answerable_from_page\` is false, it must say the merchant will check and never guess. A regex check backs this up;
  - if it's true, it must answer correctly from the product page;
  - it must make no wrong or invented claims.
- **INCI names count as present.** For example, *Prunus Amygdalus Dulcis Oil* means the product contains almond.
- **Made-up ingredient** means the reply says the product contains something the product page doesn't list.
- **The product page is the ground truth** where it disagrees with \`expected_answer_note\`. Many notes claim ingredients the page doesn't list (e.g. Q-001 says Baby Bottom Balm has almond; it doesn't). Treating those notes as truth would reward invented ingredients, so the note comparison is reported in its own column instead.

## Per-question results

| Question | Category | Answerable | Verdict | Made-up ingredients | vs note | Reason |
|---|---|---|---|---|---|---|
${rows.join("\n")}
`;

fs.writeFileSync(REPORT, md, "utf8");

// Machine-readable status for scripts/complete-run.mjs: which drafted replies still need a grade.
const needsGrade = questions
  .map((q) => q.question_id)
  .filter((id) => drafted[id] && (!graded.has(id) || graded.get(id).judgeError));
fs.writeFileSync(
  path.join(ROOT, "output", "grading-status.json"),
  JSON.stringify({ status, sendReady, madeUpTotal, gradedCount, notDrafted, needsGrade, done: gradedCount === TOTAL }, null, 2),
);
console.log(`Wrote ${REPORT}`);
console.log(`Status: ${status} | send-ready ${sendReady}/${TOTAL} (bar ${SEND_READY_BAR}) | made-up ${madeUpTotal} | graded ${gradedCount}, judge errors ${judgeErrors}, not graded ${notGraded}, not drafted ${notDrafted}`);
