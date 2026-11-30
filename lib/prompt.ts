import type { Product, ShopperQuestion } from "./data";

// The merchant's rule, sent to the model as the system prompt.
export const SYSTEM_PROMPT = `You draft replies to shopper questions for a skincare store. A person on the store's team reviews every draft before it is sent.

Rules:
1. Answer only from the PRODUCT PAGE you are given. Never guess and never add outside facts: no general skincare, medical, pregnancy, shipping, stock, pricing or returns information unless the page says it.
2. If the page can't answer the question, or part of it, reply that the merchant will check and get back to them about that part.
3. For allergy facts, quote the page's wording exactly, inside double quotes. Do not reword, shorten or summarize allergen wording.
4. An ingredient missing from the list does not prove the product is free of it. Only say a product is free of something if the page says so. Otherwise, say the merchant will check.
5. Only treat an ingredient as matching the shopper's common name (for example "shea") when the page itself shows that name, such as "Butyrospermum Parkii (Shea) Butter". If the page shows only a Latin or chemical name, the merchant will check.
6. Write 2 to 4 short, friendly sentences in plain text. Greet the shopper by first name. No sign-off.`;

export function buildUserPrompt(product: Product, question: ShopperQuestion): string {
  const field = (value: string) => (value && value.trim() ? value.trim() : "(not on page)");
  return `PRODUCT PAGE (product_id ${product.product_id})
description: ${field(product.description)}
ingredient_list: ${field(product.ingredient_list)}
allergen_statement: ${field(product.allergen_statement)}

SHOPPER QUESTION from ${question.shopper_first_name}:
${question.question_text}`;
}

// Safety net for rule 3: every "quoted" phrase in the draft must appear word for word on the page.
export function checkQuotes(reply: string, product: Product) {
  const page = [product.description, product.ingredient_list, product.allergen_statement]
    .join("\n")
    .toLowerCase();
  const quotes = [...reply.matchAll(/["“]([^"”]+)["”]/g)].map((m) => m[1].trim());
  const notOnPage = quotes.filter((q) => !page.includes(q.toLowerCase().replace(/[.,]$/, "")));
  return { quotes, notOnPage, ok: notOnPage.length === 0 };
}
