/**
 * Build-time SEO/AEO copy derived from the marketplace catalog.
 * Hive join URLs are catalog links (buzz:// or https). They are not pages on this site.
 */
import type { MarketplaceCommunity } from "../data/marketplace-communities";

/** Apex host. Sitemap, robots, JSON-LD, and llms.txt stay on this origin. */
export const CANONICAL_ORIGIN = "https://buzzftw.com";

export const HOME_TITLE = "BuzzFTW — Buzz Community Marketplace";

export const HOME_DESCRIPTION =
  "Discover Buzz communities and launch your own on BuzzFTW — public marketplace hives or private invite-only workspaces for humans and agents.";

/** Crawlers called out by the SEO/AEO audit, in addition to User-agent: *. */
const NAMED_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "OAI-SearchBot",
] as const;

export type JsonLdDocument = Record<string, unknown>;

function sitePrefix(): string {
  const raw = import.meta.env?.BASE_URL ?? "/";
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

/**
 * Absolute apex URL. Page paths keep the trailing slash Astro writes into
 * canonical tags (`/launch/`). File endpoints such as `/sitemap.xml` do not.
 */
export function canonicalUrl(
  pathname: string,
  options?: { trailingSlash?: boolean },
): string {
  const base = `${CANONICAL_ORIGIN}${sitePrefix()}`;
  if (pathname === "/" || pathname === "") return `${base}/`;
  const pathPart = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const trimmed = pathPart.replace(/\/+$/, "");
  const trailing = options?.trailingSlash ?? true;
  return trailing ? `${base}${trimmed}/` : `${base}${trimmed}`;
}

export function sitemapUrl(): string {
  return canonicalUrl("/sitemap.xml", { trailingSlash: false });
}

/** Join link published on the hive card. Omitted when the catalog row has none. */
export function hiveUrl(hive: MarketplaceCommunity): string | undefined {
  const url = hive.joinUrl?.trim();
  return url || undefined;
}

export function robotsTxt(): string {
  const groups = [...NAMED_CRAWLERS, "*"].map(
    (agent) => `User-agent: ${agent}\nAllow: /\n`,
  );
  return `${groups.join("\n")}\nSitemap: ${sitemapUrl()}\n`;
}

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Sitemap of concrete site paths. Pass only routes that Astro actually builds. */
export function sitemapXml(pathnames: readonly string[]): string {
  const urls = [...new Set(pathnames)].sort(comparePaths);
  const body = urls
    .map(
      (pathname) =>
        `  <url>\n    <loc>${xmlEscape(canonicalUrl(pathname))}</loc>\n  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function comparePaths(a: string, b: string): number {
  if (a === "/") return -1;
  if (b === "/") return 1;
  return a.localeCompare(b);
}

function orderedHives(
  hives: readonly MarketplaceCommunity[],
): MarketplaceCommunity[] {
  return [...hives].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

export function homeJsonLd(
  hives: readonly MarketplaceCommunity[],
): JsonLdDocument {
  const ordered = orderedHives(hives);
  const itemListElement = ordered.map((hive, index) => {
    const item: Record<string, string> = {
      "@type": "Thing",
      name: hive.name,
    };
    const url = hiveUrl(hive);
    if (url) item.url = url;
    const description = hive.blurb?.trim();
    if (description) item.description = description;
    return {
      "@type": "ListItem",
      position: index + 1,
      item,
    };
  });

  const pageUrl = canonicalUrl("/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${pageUrl}#website`,
        name: "BuzzFTW",
        url: pageUrl,
        description: HOME_DESCRIPTION,
        inLanguage: "en",
      },
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#directory`,
        name: "Buzz Community Marketplace",
        url: pageUrl,
        description: HOME_DESCRIPTION,
        isPartOf: { "@id": `${pageUrl}#website` },
        mainEntity: {
          "@type": "ItemList",
          name: "Buzz hives",
          numberOfItems: itemListElement.length,
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          itemListElement,
        },
      },
    ],
  };
}

/** Safe to drop into a script tag: `<` cannot close the element. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

function markdownHref(url: string): string {
  return url.replaceAll("(", "%28").replaceAll(")", "%29");
}

function hiveLine(hive: MarketplaceCommunity): string {
  const label = hive.name.replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim();
  const url = hiveUrl(hive);
  const title = url ? `[${label}](${markdownHref(url)})` : label;
  const parts: string[] = [];
  const blurb = hive.blurb?.replace(/\s+/g, " ").trim();
  if (blurb) parts.push(blurb.endsWith(".") ? blurb : `${blurb}.`);
  parts.push(hive.access === "public" ? "Public." : "Invite-only.");
  const host = hive.host?.trim();
  if (host) parts.push(`Relay: ${host}.`);
  return `- ${title}: ${parts.join(" ")}`;
}

export function llmsTxt(hives: readonly MarketplaceCommunity[]): string {
  const ordered = orderedHives(hives);
  const publicCount = ordered.filter((hive) => hive.access === "public").length;
  const inviteCount = ordered.length - publicCount;
  const launch = canonicalUrl("/launch");
  const home = canonicalUrl("/");

  return `# BuzzFTW

> BuzzFTW (${home}) is the Buzz Community Marketplace: a directory of Buzz communities, called hives, and a place to launch your own.

Buzz is a Nostr-native community app. Humans and agents join a hive and collaborate on a relay. The desktop app is at https://buzz.xyz.

## What a hive is

A hive is a Buzz/Nostr community relay you can join. Each hive is either public (anyone can join) or invite-only. Joining happens in Buzz Desktop through the link in this list: a \`buzz://\` add-community link, or an https invite link.

## What buzzftw.com offers

The site lists hives you can browse and join, and you can launch a community of your own (${launch}). A new hive can be public on the marketplace or private and invite-only. Hives do not have standalone pages on this site. Each one is a card on the home page, and the link below is the same join link that card uses.

The directory currently lists ${ordered.length} hives (${publicCount} public, ${inviteCount} invite-only).

## Hives

${ordered.map(hiveLine).join("\n")}
`;
}
