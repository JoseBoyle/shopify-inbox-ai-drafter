import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";

export type Product = {
  product_id: string;
  title: string;
  description: string;
  ingredient_list: string;
  allergen_statement: string;
};

export type ShopperQuestion = {
  question_id: string;
  product_id: string;
  chat_received_at: string;
  shopper_first_name: string;
  question_text: string;
  question_category: string;
};

const DATA_DIR = path.join(process.cwd(), "data");

function readCsv<T>(fileName: string): T[] {
  const text = fs.readFileSync(path.join(DATA_DIR, fileName), "utf8");
  const parsed = Papa.parse<T>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.length > 0) {
    throw new Error(`Could not parse ${fileName}: ${parsed.errors[0].message}`);
  }
  return parsed.data;
}

// Source: "Shopify Dev Store Product Pages (catalog snapshot, 16 Nov 2026)"
export function loadProducts(): Map<string, Product> {
  const rows = readCsv<Product>("product-pages.csv");
  return new Map(rows.map((p) => [p.product_id.trim(), p]));
}

// Source: "Shopify Inbox Shopper Questions (19 Oct - 16 Nov 2026)"
export function loadQuestions(): ShopperQuestion[] {
  return readCsv<ShopperQuestion>("shopper-questions.csv");
}

export function findQuestionWithProduct(questionId: string) {
  const question = loadQuestions().find((q) => q.question_id === questionId);
  if (!question) throw new Error(`No question with id ${questionId}`);
  const product = loadProducts().get(question.product_id.trim());
  if (!product) {
    throw new Error(`Question ${questionId} points to unknown product ${question.product_id}`);
  }
  return { question, product };
}
