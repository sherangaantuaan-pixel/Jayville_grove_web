import { llmsSummary } from "@/lib/llms";

export const dynamic = "force-static";

/** llms.txt (llmstxt.org) — concise, citable summary for AI assistants, generated from the site's verified data. */
export function GET() {
  return new Response(llmsSummary(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
