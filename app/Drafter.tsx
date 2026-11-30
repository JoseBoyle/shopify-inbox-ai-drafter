"use client";

import { useState } from "react";

type QuestionRow = {
  id: string;
  shopper: string;
  text: string;
  category: string;
  productTitle: string;
};

type DraftResult = {
  reply?: string;
  error?: string;
  quoteCheck?: { ok: boolean; notOnPage: string[] };
};

export default function Drafter({ questions }: { questions: QuestionRow[] }) {
  const [drafts, setDrafts] = useState<Record<string, DraftResult>>({});
  const [loading, setLoading] = useState<string | null>(null);

  async function draft(id: string) {
    setLoading(id);
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: id }),
      });
      const data: DraftResult = await res.json();
      setDrafts((d) => ({ ...d, [id]: data }));
    } catch {
      setDrafts((d) => ({ ...d, [id]: { error: "Could not reach the server." } }));
    } finally {
      setLoading(null);
    }
  }

  return (
    <ul className="list">
      {questions.map((q) => {
        const result = drafts[q.id];
        return (
          <li key={q.id} className="card">
            <div className="meta">
              {q.id} · {q.category} · {q.productTitle}
            </div>
            <p>
              <strong>{q.shopper}:</strong> {q.text}
            </p>
            <button onClick={() => draft(q.id)} disabled={loading !== null}>
              {loading === q.id ? "Drafting…" : result ? "Redraft" : "Draft reply"}
            </button>
            {result?.reply && <p className="reply">{result.reply}</p>}
            {result?.quoteCheck && !result.quoteCheck.ok && (
              <p className="warn">
                Check before sending: these quotes aren&apos;t on the product page:{" "}
                {result.quoteCheck.notOnPage.join(" | ")}
              </p>
            )}
            {result?.error && <p className="warn">{result.error}</p>}
          </li>
        );
      })}
    </ul>
  );
}
