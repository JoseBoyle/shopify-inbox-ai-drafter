import { draftReply } from "@/lib/draft";

export async function POST(request: Request) {
  let questionId: unknown;
  try {
    ({ questionId } = await request.json());
  } catch {
    return Response.json({ error: "Body must be JSON like {\"questionId\": \"Q-001\"}" }, { status: 400 });
  }
  if (typeof questionId !== "string") {
    return Response.json({ error: "questionId is required" }, { status: 400 });
  }
  try {
    return Response.json(await draftReply(questionId));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}
