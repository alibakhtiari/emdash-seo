import type { SeoPluginContext, SeoPluginOptions } from "../types.js";
import { BLOG_INTENT_TEMPLATES } from "../engine/blog-skill-engine.js";
import { escapeHtml } from "../engine/head-compiler.js";

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/**
 * GET /.well-known/mcp.json & /_emdash/api/seo/v1/agent-manifest
 * Machine-readable Agentic Readiness & WebMCP endpoint discovery manifest.
 */
export async function handleAgentManifest(
  _ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<Response> {
  const siteUrl = options.siteUrl.replace(/\/+$/, "");
  return jsonRes({
    schemaVersion: "1.0",
    name: options.siteName || "EmDash Site",
    url: siteUrl,
    agentReadiness: {
      llmsTxt: `${siteUrl}/llms.txt`,
      llmsFullTxt: `${siteUrl}/llms-full.txt`,
      sitemapXml: `${siteUrl}/sitemap.xml`,
      schemaMapXml: `${siteUrl}/schemamap.xml`,
      answersApi: `${siteUrl}/_emdash/api/seo/v1/answers`,
      markdownApi: `${siteUrl}/_emdash/api/seo/v1/markdown`,
      skillsManifest: `${siteUrl}/_emdash/api/seo/v1/skills`,
      ...(options.nlwebEndpoint
        ? { nlwebEndpoint: options.nlwebEndpoint }
        : {}),
    },
    aiCrawlerPolicy:
      options.aiCrawlerPolicy ??
      (options.blockAiBots ? "block-all" : "allow-all"),
    capabilities: [
      "structured-qa-answers",
      "clean-markdown-retrieval",
      "connected-jsonld-graph",
      "7-signal-citability-audit",
      "5-gate-blog-delivery-contract",
      "antislop-copy-linter",
    ],
  });
}

/**
 * GET /_emdash/api/seo/v1/skills
 * Returns embedded SEO/GEO Audit, Blog Content Engine, and Anti-Slop skill specs & templates.
 */
export async function handleEmbeddedSkillsManifest(
  _ctx: SeoPluginContext,
  _options: SeoPluginOptions,
): Promise<Response> {
  return jsonRes({
    success: true,
    embeddedSkills: [
      {
        id: "seo-geo-audit",
        name: "SEO, GEO & Agentic Readiness Audit",
        compositeWeights: {
          aiCitability: 0.25,
          contentAndEeat: 0.2,
          entityAndBrandAuthority: 0.2,
          technicalAndCrawlers: 0.15,
          structuredDataAndLlms: 0.1,
          platformOptimization: 0.1,
        },
        optimalPassageWords: [134, 167],
        endpoint: "/_emdash/api/seo/v1/geo/audit",
      },
      {
        id: "blog-content-engine",
        name: "5-Gate 100-Point Blog Content Engine & Brief Generator",
        publishThreshold: 90,
        templates: BLOG_INTENT_TEMPLATES.map((t) => ({
          id: t.id,
          label: t.label,
          recommendedSchema: t.recommendedSchema,
          minWords: t.minWords,
          targetWords: t.targetWords,
        })),
        endpoints: {
          audit: "/_emdash/api/seo/v1/blog/audit",
          brief: "/_emdash/api/seo/v1/blog/brief",
          clusters: "/_emdash/api/seo/v1/clusters/audit",
        },
      },
      {
        id: "antislop-copywriting",
        name: "Anti-Slop Copywriting & Editorial Hygiene Linter",
        enforcedRules: ["R-02", "R-15", "R-16", "R-17", "R-36", "R-38"],
      },
    ],
  });
}

/**
 * GET /_emdash/api/seo/v1/og-card.svg?title=...&category=...&author=...
 * Zero-dependency 1200x630 dynamic SVG OpenGraph social card template (< 0.2ms CPU).
 */
export function handleDynamicOgCardSvg(
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Response {
  const req = ctx?.request || ctx?.req;
  const url = req?.url ? new URL(req.url, "http://localhost") : null;
  const rawTitle = (
    url?.searchParams.get("title") ||
    options.siteName ||
    "Article"
  ).slice(0, 110);
  const category = (url?.searchParams.get("category") || "Insights").slice(
    0,
    36,
  );
  const author = (
    url?.searchParams.get("author") ||
    options.defaultAuthor?.name ||
    options.siteName
  ).slice(0, 48);
  const domain = (() => {
    try {
      return new URL(options.siteUrl).hostname;
    } catch {
      return options.siteName;
    }
  })();

  // Wrap title cleanly across up to 2 lines (~42 chars per line)
  const words = rawTitle.split(/\s+/);
  let line1 = "";
  let line2 = "";
  for (const w of words) {
    if ((line1 + " " + w).trim().length <= 42) {
      line1 = (line1 + " " + w).trim();
    } else {
      line2 = (line2 + " " + w).trim();
    }
  }
  if (line2.length > 46) line2 = `${line2.slice(0, 43)}...`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="64" y="64" width="1072" height="502" rx="24" fill="#0b1120" fill-opacity="0.55" stroke="#334155" stroke-width="2"/>
  <rect x="112" y="116" width="${Math.max(130, category.length * 13 + 36)}" height="42" rx="8" fill="#f6821f" fill-opacity="0.18" stroke="#f6821f" stroke-width="1.5"/>
  <text x="130" y="143" fill="#fb923c" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="700" letter-spacing="0.04em">${escapeHtml(category.toUpperCase())}</text>
  <text x="112" y="256" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="52" font-weight="800">${escapeHtml(line1)}</text>
  ${line2 ? `<text x="112" y="324" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="52" font-weight="800">${escapeHtml(line2)}</text>` : ""}
  <line x1="112" y1="456" x2="1088" y2="456" stroke="#334155" stroke-width="1.5"/>
  <text x="112" y="508" fill="#cbd5e1" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="600">${escapeHtml(author)}</text>
  <text x="1088" y="508" text-anchor="end" fill="#94a3b8" font-family="ui-monospace, monospace" font-size="22">${escapeHtml(domain)}</text>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
