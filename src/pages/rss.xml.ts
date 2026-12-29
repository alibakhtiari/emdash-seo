import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings } from "emdash";
import { buildSeoHttpHeaders, computeWeakEtag } from "@emdash/plugin-seo";

import { resolveBlogSiteIdentity } from "../utils/site-identity";
import { toHeadHandler } from "../utils/seo-endpoint";

export const GET: APIRoute = async ({ request, site, url }) => {
  const siteUrl = site ?? new URL(url.origin);
  const { siteTitle, siteTagline } = resolveBlogSiteIdentity(
    await getSiteSettings(),
  );

  const { entries: posts } = await getEmDashCollection("posts", {
    orderBy: { published_at: "desc" },
    limit: 20,
  });

  const safeSiteHref = escapeXml(siteUrl.href);
  const safeSiteTitle = escapeXml(siteTitle);
  let latestTimestamp = 0;

  const items = posts
    .map((post) => {
      if (!post.data.publishedAt) return null;
      const pubDate = post.data.publishedAt.toUTCString();
      const ts = post.data.publishedAt.getTime();
      if (ts > latestTimestamp) latestTimestamp = ts;

      const raw = post as unknown as { slug?: string };
      const slug = raw.slug || post.id;
      const postUrl = new URL(`/posts/${slug}`, siteUrl).href;
      const safePostUrl = escapeXml(postUrl);
      const title = escapeXml(post.data.title || "Untitled");
      const excerpt = escapeXml(post.data.excerpt || "");
      // Yoast SEO Premium-style canonical backlink attribution footer for RSS syndication
      const attribution = escapeXml(
        `<p>The post <a href="${postUrl}">${post.data.title || "Untitled"}</a> appeared first on <a href="${siteUrl.href}">${siteTitle}</a>.</p>`,
      );
      const description = excerpt ? `${excerpt} ${attribution}` : attribution;

      return `    <item>
      <title>${title}</title>
      <link>${safePostUrl}</link>
      <guid isPermaLink="true">${safePostUrl}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
    </item>`;
    })
    .filter(Boolean)
    .join("\n");

  const lastBuildDate = new Date(latestTimestamp || Date.now()).toUTCString();
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${safeSiteTitle}</title>
    <description>${escapeXml(siteTagline)}</description>
    <link>${safeSiteHref}</link>
    <atom:link href="${escapeXml(new URL("/rss.xml", siteUrl).href)}" rel="self" type="application/rss+xml"/>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
${items}
  </channel>
</rss>`;

  const etag = computeWeakEtag(rss);
  const seoHeaders = buildSeoHttpHeaders({
    canonicalUrl: siteUrl.href,
    noIndex: true,
    noFollow: false,
  });
  const headers: Record<string, string> = {
    "Content-Type": "application/rss+xml; charset=utf-8",
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    ETag: etag,
    ...seoHeaders,
  };

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(rss, { headers });
};

export const HEAD = toHeadHandler(GET);

const XML_ESCAPE_PATTERNS = [
  [/&/g, "&amp;"],
  [/</g, "&lt;"],
  [/>/g, "&gt;"],
  [/"/g, "&quot;"],
  [/'/g, "&apos;"],
] as const;

function escapeXml(str: string): string {
  let result = str;
  for (const [pattern, replacement] of XML_ESCAPE_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}
