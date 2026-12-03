import assert from "node:assert/strict";
import { test } from "node:test";
import { listStaticPagePaths } from "../../src/lib/site-routes.ts";
import {
  canonicalUrl,
  homeJsonLd,
  llmsTxt,
  robotsTxt,
  sitemapXml,
  type JsonLdDocument,
} from "../../src/lib/site-seo.ts";
import type { MarketplaceCommunity } from "../../src/data/marketplace-communities.ts";

const REAL_ROUTES = [
  "/",
  "/buzz",
  "/confirm",
  "/dashboard",
  "/dashboard/project",
  "/forgot-password",
  "/forgot-password/reset",
  "/launch",
  "/login",
  "/restaurant",
  "/signup",
];

function hive(partial: Partial<MarketplaceCommunity> & Pick<MarketplaceCommunity, "id" | "name">): MarketplaceCommunity {
  return {
    slug: partial.id,
    blurb: "",
    tags: [],
    access: "public",
    joinUrl: "",
    listedAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

test("static routes are the Astro pages, not hive slugs", () => {
  assert.deepEqual(listStaticPagePaths(), REAL_ROUTES);
});

test("canonical URLs use the apex and never www", () => {
  assert.equal(canonicalUrl("/"), "https://buzzftw.com/");
  assert.equal(canonicalUrl("/launch"), "https://buzzftw.com/launch/");
  assert.equal(
    canonicalUrl("/sitemap.xml", { trailingSlash: false }),
    "https://buzzftw.com/sitemap.xml",
  );
  assert.equal(canonicalUrl("/").includes("www."), false);
});

test("robots.txt allows every crawler and points at the apex sitemap", () => {
  const text = robotsTxt();
  for (const agent of [
    "*",
    "GPTBot",
    "ClaudeBot",
    "PerplexityBot",
    "Google-Extended",
    "OAI-SearchBot",
  ]) {
    assert.match(text, new RegExp(`User-agent: ${agent.replace("*", "\\*")}\\nAllow: /`));
  }
  assert.match(text, /^Sitemap: https:\/\/buzzftw\.com\/sitemap\.xml$/m);
  assert.equal(text.includes("Disallow"), false);
  assert.equal(text.includes("www."), false);
});

test("sitemap lists only the given routes on the apex", () => {
  const xml = sitemapXml(REAL_ROUTES);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(
    locs,
    REAL_ROUTES.map((pathname) => canonicalUrl(pathname)),
  );
  assert.equal(locs.every((loc) => loc.endsWith("/")), true);
  assert.equal(xml.includes("bitcoiners"), false);
  assert.equal(xml.includes("www.buzzftw.com"), false);
});

test("home JSON-LD is a WebSite plus a CollectionPage of hives", () => {
  const hives = [
    hive({
      id: "b",
      name: "Beta",
      blurb: "Second hive",
      joinUrl: "buzz://add-community?name=Beta",
      access: "invite",
    }),
    hive({
      id: "a",
      name: "Alpha",
      blurb: "  First hive  ",
      joinUrl: "https://alpha.example/invite",
      access: "public",
    }),
    hive({ id: "c", name: "Bare", joinUrl: "   " }),
  ];
  const doc = homeJsonLd(hives);
  const graph = doc["@graph"] as JsonLdDocument[];
  assert.equal(doc["@context"], "https://schema.org");
  assert.equal(graph[0]?.["@type"], "WebSite");
  assert.equal(graph[0]?.url, "https://buzzftw.com/");
  assert.equal(graph[1]?.["@type"], "CollectionPage");
  const list = (graph[1]?.mainEntity ?? {}) as JsonLdDocument;
  assert.equal(list["@type"], "ItemList");
  assert.equal(list.numberOfItems, 3);
  const items = list.itemListElement as JsonLdDocument[];
  assert.deepEqual(
    items.map((entry) => (entry.item as JsonLdDocument).name),
    ["Alpha", "Bare", "Beta"],
  );
  const alpha = items[0]?.item as JsonLdDocument;
  assert.equal(alpha.url, "https://alpha.example/invite");
  assert.equal(alpha.description, "First hive");
  const bare = items[1]?.item as JsonLdDocument;
  assert.equal("url" in bare, false);
  assert.equal("description" in bare, false);
  assert.equal(JSON.stringify(doc).includes("www.buzzftw.com"), false);
});

test("llms.txt explains Buzz and links every hive from the catalog", () => {
  const hives = [
    hive({
      id: "zeta",
      name: "Zeta",
      blurb: "Last room",
      joinUrl: "https://zeta.example/invite",
      host: "zeta.example",
      access: "invite",
    }),
    hive({
      id: "alpha",
      name: "Alpha",
      blurb: "First room",
      joinUrl: "buzz://add-community?name=Alpha",
      host: "alpha.example",
      access: "public",
    }),
  ];
  const text = llmsTxt(hives);
  assert.match(text, /^# BuzzFTW\n/);
  assert.match(text, /A hive is a Buzz\/Nostr community relay you can join/);
  assert.match(text, /either public \(anyone can join\) or invite-only/);
  assert.match(text, /https:\/\/buzzftw\.com\/launch/);
  assert.match(text, /2 hives \(1 public, 1 invite-only\)/);
  const alpha = text.indexOf("[Alpha](buzz://add-community?name=Alpha)");
  const zeta = text.indexOf("[Zeta](https://zeta.example/invite)");
  assert.equal(alpha > 0 && zeta > alpha, true);
  assert.match(text, /First room\. Public\. Relay: alpha\.example\./);
  assert.match(text, /Last room\. Invite-only\. Relay: zeta\.example\./);
});
