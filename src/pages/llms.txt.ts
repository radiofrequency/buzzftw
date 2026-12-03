import type { APIRoute } from "astro";
import { allCommunities } from "../data/marketplace-communities";
import { llmsTxt } from "../lib/site-seo";

export const GET: APIRoute = () =>
  new Response(llmsTxt(allCommunities()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
