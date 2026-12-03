import type { APIRoute } from "astro";
import { listStaticPagePaths } from "../lib/site-routes";
import { sitemapXml } from "../lib/site-seo";

export const GET: APIRoute = () =>
  new Response(sitemapXml(listStaticPagePaths()), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
