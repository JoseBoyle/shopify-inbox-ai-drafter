// Draft replies from the command line:
//   npm run draft -- Q-029 Q-033 Q-013
import { draftReply } from "../lib/draft";

async function main() {
  const ids = process.argv.slice(2);
  if (ids.length === 0) {
    console.error("Usage: npm run draft -- Q-001 [Q-002 ...]");
    process.exit(1);
  }
  for (const [i, id] of ids.entries()) {
    // Free OpenRouter models are rate limited, so space requests out.
    if (i > 0) await new Promise((r) => setTimeout(r, 8000));
    const result = await draftReply(id);
    console.log(`\n=== ${result.questionId} -> ${result.productId} ${result.productTitle} (${result.model})`);
    console.log(`Q (${result.shopper}): ${result.question}`);
    console.log(`Draft: ${result.reply}`);
    if (!result.quoteCheck.ok) {
      console.log(`WARNING quotes not found on page: ${JSON.stringify(result.quoteCheck.notOnPage)}`);
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  // Show OpenRouter's own explanation (rate limit, bad model id, etc.) when there is one.
  const body = err?.lastError?.responseBody ?? err?.responseBody;
  if (body) console.error(`OpenRouter said: ${body}`);
  process.exit(1);
});
