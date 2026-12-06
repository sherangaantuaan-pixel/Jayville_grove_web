import type { MetadataRoute } from "next";
import { site } from "@/config/site";

/**
 * Everything public is crawlable. AI search and answer engines are listed explicitly so
 * the intent is unambiguous: these assistants can read and cite Jay Ville Grove.
 */
const AI_AND_SEARCH_BOTS = [
  "Googlebot",
  "Google-Extended", // Gemini / Google AI features
  "Bingbot", // Bing + Microsoft Copilot
  "GPTBot", // OpenAI
  "OAI-SearchBot", // ChatGPT search
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot", // Anthropic
  "Claude-SearchBot",
  "Claude-User",
  "anthropic-ai",
  "GrokBot", // xAI Grok (no official token published yet; these are the names seen in the wild)
  "xAI-Grok",
  "xAI-SearchBot",
  "Grok-DeepSearch",
  "GoogleOther", // Google research / Gemini-related fetches
  "Applebot",
  "Applebot-Extended", // Apple Intelligence
  "DuckDuckBot",
  "YandexBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_AND_SEARCH_BOTS, allow: "/", disallow: ["/admin", "/api/", "/book/request/"] },
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/book/request/"] },
    ],
    sitemap: new URL("/sitemap.xml", site.url).toString(),
    host: site.url,
  };
}
