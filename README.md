# shopify-inbox-ai-drafter

Drafts replies to Shopify Inbox shopper questions with the Vercel AI SDK and a free OpenRouter model.
Each draft uses only the product page: `description`, `ingredient_list` and `allergen_statement`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (any `:free` model id).
3. `npm run dev`, then open http://localhost:3000 and click **Draft reply** on a question.

Command line: `npm run draft -- Q-029 Q-033 Q-013`

## How it works

- `data/` holds the product page and shopper question CSVs. Each question is matched to its product by `product_id`.
- `lib/prompt.ts` holds the merchant's rule (the system prompt) and a check that every quoted phrase in a draft appears on the page word for word.
- `lib/draft.ts` calls the model. `app/api/draft/route.ts` serves `POST /api/draft {"questionId":"Q-001"}`.

Free models are rate-limited. If you get a 429 error, wait a moment or set a different `:free` model in `.env.local`.
