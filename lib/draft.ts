import { generateText } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { findQuestionWithProduct } from "./data";
import { SYSTEM_PROMPT, buildUserPrompt, checkQuotes } from "./prompt";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Add it to .env.local (see .env.example).`);
  return value;
}

export async function draftReply(questionId: string) {
  const { question, product } = findQuestionWithProduct(questionId);

  const openrouter = createOpenRouter({ apiKey: requireEnv("OPENROUTER_API_KEY") });
  const modelName = requireEnv("OPENROUTER_MODEL");

  const { text } = await generateText({
    model: openrouter(modelName),
    system: SYSTEM_PROMPT,
    prompt: buildUserPrompt(product, question),
    temperature: 0.2,
  });

  const reply = text.trim();
  return {
    questionId: question.question_id,
    productId: product.product_id,
    productTitle: product.title,
    shopper: question.shopper_first_name,
    question: question.question_text,
    reply,
    quoteCheck: checkQuotes(reply, product),
    model: modelName,
  };
}
