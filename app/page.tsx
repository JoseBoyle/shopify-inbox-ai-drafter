import { loadProducts, loadQuestions } from "@/lib/data";
import Drafter from "./Drafter";

export const dynamic = "force-dynamic";

export default function Home() {
  const products = loadProducts();
  const questions = loadQuestions().map((q) => ({
    id: q.question_id,
    shopper: q.shopper_first_name,
    text: q.question_text,
    category: q.question_category,
    productTitle: products.get(q.product_id.trim())?.title ?? `Unknown product ${q.product_id}`,
  }));

  return (
    <main className="wrap">
      <h1>Shopify Inbox reply drafter</h1>
      <p className="muted">
        Drafts answer only from the product page. Review every draft before sending it.
      </p>
      <Drafter questions={questions} />
    </main>
  );
}
