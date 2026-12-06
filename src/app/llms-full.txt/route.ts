import { llmsFull } from "@/lib/llms";

export const dynamic = "force-static";

/** Full plain-text content (villa, outdoor dining, experiences, Q&A) for AI assistants. */
export function GET() {
  return new Response(llmsFull(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
