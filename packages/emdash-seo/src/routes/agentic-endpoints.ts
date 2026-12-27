/**
 * Agentic Web, Embedded Skills API, Clean Markdown Export & Dynamic OG Card Routes
 * Implements Next-Gen SEO/AEO/GEO endpoints for EmDash CMS on Cloudflare Workers (< 1ms CPU).
 */

import type { SeoPluginOptions } from "../types.js";
import {
  cleanHtmlStructure,
  extractAutoFaqs,
  extractSpeakableText,
  scorePassages,
} from "../engine/geo-aeo-analyzer.js";
import {
  BLOG_INTENT_TEMPLATES,
  generateBlogBrief,
  auditBlogDeliveryContract,
  auditTopicClusters,
  detectContentDecay,
  type BlogIntentId,
  type ClusterEntryInput,
} from "../engine/blog-skill-engine.js";
import { auditAntiSlopCopy } from "../engine/antislop-linter.js";
import {
  computeCompositeSeoGeoScore,
  scoreQuestionOpportunity,
} from "../engine/seo-geo-skill.js";
import { escapeHtml } from "../engine/head-compiler.js";

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function readBody(ctx: any): Promise<Record<string, any>> {
  if (ctx?.input && typeof ctx.input === "object") return ctx.input;
  const req = ctx?.request || ctx?.req;
  if (req && typeof req.json === "function") {
    try {
      return (await req.json()) || {};
    } catch {
      return {};
    }
  }
  return {};
}

/**
 * GET /_emdash/api/seo/v1/markdown?collection=posts&id=... (or &slug=...)
 * Public, draft-safe Markdown endpoint for AI agents and RAG pipelines.
 */
export async function handleMarkdownRepresentation(
  ctx: any,
  options: SeoPluginOptions,
): Promise<Response> {
  const req = ctx?.request || ctx?.req;
  const url = req?.url ? new URL(req.url, "http://localhost") : null;
  const collection =
    url?.searchParams.get("collection") || ctx?.params?.collection || "posts";
  const id = url?.searchParams.get("id") || ctx?.params?.id || "";
  const slugQuery = url?.searchParams.get("slug") || "";

  let entry: any = null;
  if (ctx?.content?.get && id) {
    try {
      entry = await ctx.content.get(collection, id);
    } catch {
      entry = null;
    }
  } else if (ctx?.content?.list && slugQuery) {
    try {
      const page = await ctx.content.list(collection, {
        limit: 50,
        where: { status: "published" },
      });
      entry =
        (page?.items || []).find(
          (it: any) => it.slug === slugQuery || it.data?.slug === slugQuery,
        ) || null;
    } catch {
      entry = null;
    }
  }

  if (!entry) {
    return new Response(
      "# 404 Not Found\n\nRequested published content entry was not found.\n",
      {
        status: 404,
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
      },
    );
  }

  const status = entry.status || entry.data?.status;
  if (status && status !== "published") {
    return new Response("# 404 Not Found\n", {
      status: 404,
      headers: { "Content-Type": "text/markdown; charset=utf-8" },
    });
  }

  const data = entry.data || {};
  if (data.seo?.noIndex === true) {
    return new Response("# 404 Not Found\n", {
      status: 404,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  const siteUrl = options.siteUrl.replace(/\/+$/, "");
  const slug = entry.slug || data.slug || id;
  const title = data.title || entry.title || slug;
  const description =
    data.seo?.metaDescription || data.excerpt || data.description || "";
  const canonical =
    data.seo?.canonicalUrl ||
    `${siteUrl}/${collection === "pages" ? "" : `${collection}/`}${String(slug).replace(/^\/+/, "")}/`;
  const authorName =
    (typeof data.seo?.author === "object"
      ? data.seo?.author?.name
      : data.seo?.author) ||
    entry.author ||
    data.author ||
    options.defaultAuthor?.name ||
    options.siteName;
  const published = entry.createdAt || data.createdAt || "";
  const modified = entry.updatedAt || data.updatedAt || published;
  const rawHtml = typeof data.content === "string" ? data.content : "";
  const cleanBody = rawHtml.includes("<")
    ? cleanHtmlStructure(rawHtml)
    : rawHtml;
  const speakable = extractSpeakableText(rawHtml, description);
  const passages = scorePassages(rawHtml, data.seo?.focusKeywords?.[0] || "");
  const faqs =
    Array.isArray(data.seo?.faqs) && data.seo.faqs.length > 0
      ? data.seo.faqs
      : extractAutoFaqs(rawHtml);

  const lines: string[] = [
    "---",
    `title: "${String(title).replace(/"/g, '\\"')}"`,
    ...(description
      ? [`description: "${String(description).replace(/"/g, '\\"')}"`]
      : []),
    `canonical: "${canonical}"`,
    `author: "${String(authorName).replace(/"/g, '\\"')}"`,
    ...(published ? [`datePublished: "${published}"`] : []),
    ...(modified ? [`dateModified: "${modified}"`] : []),
    "---",
    "",
    `# ${title}`,
    "",
  ];

  if (speakable) {
    lines.push(`> **Summary:** ${speakable}`, "");
  }
  if (passages.length > 0) {
    lines.push("## Key Quotable Passages", "");
    for (const p of passages) {
      lines.push(`- ${p.text}`);
    }
    lines.push("");
  }
  if (cleanBody) {
    lines.push("## Content", "", cleanBody, "");
  }
  if (faqs.length > 0) {
    lines.push("## Frequently Asked Questions", "");
    for (const faq of faqs.slice(0, 6)) {
      lines.push(`### ${faq.question}`, "", faq.answer, "");
    }
  }

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

/**
 * GET /.well-known/mcp.json & /_emdash/api/seo/v1/agent-manifest
 * Machine-readable Agentic Readiness & WebMCP endpoint discovery manifest.
 */
export async function handleAgentManifest(
  _ctx: any,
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
  _ctx: any,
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
 * POST /_emdash/api/seo/v1/blog/audit
 */
export async function handleBlogSkillAudit(
  ctx: any,
  _options: SeoPluginOptions,
): Promise<Response> {
  const body = await readBody(ctx);
  if (!body.title && !body.content && !body.contentHtml) {
    return jsonRes(
      {
        error:
          "Provide title or content to run the 5-Gate Blog Delivery audit.",
      },
      400,
    );
  }
  const report = auditBlogDeliveryContract({
    title: String(body.title || ""),
    slug: body.slug ? String(body.slug) : undefined,
    metaDescription: body.metaDescription || body.description,
    content: String(body.content || body.contentHtml || ""),
    focusKeywords: Array.isArray(body.focusKeywords)
      ? body.focusKeywords
      : body.focusKeyword
        ? [String(body.focusKeyword)]
        : [],
    authorName: body.authorName,
    datePublished: body.datePublished,
    dateModified: body.dateModified,
    canonicalUrl: body.canonicalUrl,
    schemaType: body.schemaType,
    faqsCount: typeof body.faqsCount === "number" ? body.faqsCount : undefined,
    allowEmDashes: Boolean(body.allowEmDashes),
  });
  return jsonRes({ success: true, report });
}

/**
 * POST /_emdash/api/seo/v1/blog/brief
 */
export async function handleBlogBriefGenerate(
  ctx: any,
  _options: SeoPluginOptions,
): Promise<Response> {
  const body = await readBody(ctx);
  if (!body.topic || typeof body.topic !== "string" || !body.topic.trim()) {
    return jsonRes(
      {
        error:
          "Provide a non-empty topic string to generate a blog content brief.",
      },
      400,
    );
  }
  const brief = generateBlogBrief({
    topic: body.topic,
    focusKeyword: body.focusKeyword,
    intent: body.intent as BlogIntentId | undefined,
    audience: body.audience,
    pillarUrl: body.pillarUrl,
  });
  const questionScore = body.question
    ? scoreQuestionOpportunity({
        question: String(body.question),
        specificity: (body.specificity || 4) as 1 | 2 | 3 | 4 | 5,
        answerGap: (body.answerGap || 4) as 1 | 2 | 3 | 4 | 5,
        brandFit: (body.brandFit || 4) as 1 | 2 | 3 | 4 | 5,
      })
    : undefined;
  return jsonRes({
    success: true,
    brief,
    ...(questionScore ? { questionOpportunity: questionScore } : {}),
  });
}

/**
 * POST /_emdash/api/seo/v1/geo/audit
 */
export async function handleCompositeGeoAudit(
  ctx: any,
  options: SeoPluginOptions,
): Promise<Response> {
  const body = await readBody(ctx);
  const content = String(body.content || body.contentHtml || "");
  if (!content && !body.title) {
    return jsonRes(
      { error: "Provide content or title for composite SEO/GEO evaluation." },
      400,
    );
  }
  const report = computeCompositeSeoGeoScore({
    content,
    title: body.title,
    metaDescription: body.metaDescription || body.description,
    focusKeyword: body.focusKeyword || body.focusKeywords?.[0],
    seoScore: typeof body.seoScore === "number" ? body.seoScore : undefined,
    eciScore: typeof body.eciScore === "number" ? body.eciScore : undefined,
    authorName: body.authorName || options.defaultAuthor?.name,
    datePublished: body.datePublished,
    dateModified: body.dateModified,
    canonicalUrl: body.canonicalUrl,
    noIndex: Boolean(body.noIndex),
    aiCrawlerPolicy: body.aiCrawlerPolicy || options.aiCrawlerPolicy,
    enableLlmsTxt: options.enableLlmsTxt,
    enableIndexNow: options.enableIndexNow,
    hasSchemaGraph: body.hasSchemaGraph ?? true,
    organizationSameAsCount: options.business?.sameAs?.length ?? 0,
  });
  const antiSlop = auditAntiSlopCopy(content, {
    title: body.title,
    allowEmDashes: Boolean(body.allowEmDashes),
  });
  return jsonRes({ success: true, geoReport: report, antiSlop });
}

/**
 * POST /_emdash/api/seo/v1/clusters/audit
 */
export async function handleClustersAndDecayAudit(
  ctx: any,
  _options: SeoPluginOptions,
): Promise<Response> {
  const body = await readBody(ctx);
  const entries: ClusterEntryInput[] = Array.isArray(body.entries)
    ? [...body.entries]
    : [];

  if (entries.length === 0 && ctx?.content?.list) {
    for (const col of ["posts", "services", "pages"]) {
      try {
        const res = await ctx.content.list(col, {
          limit: 100,
          where: { status: "published" },
        });
        for (const item of res?.items || []) {
          entries.push({
            id: item.id,
            slug: item.slug || item.data?.slug || "",
            title: item.data?.title || item.title || "",
            content:
              typeof item.data?.content === "string" ? item.data.content : "",
            category: item.data?.category,
            focusKeywords: item.data?.seo?.focusKeywords || [],
            cornerstone: Boolean(
              item.data?.seo?.cornerstone ?? item.data?.cornerstone,
            ),
            dateModified:
              item.updatedAt || item.data?.updatedAt || item.createdAt,
          });
        }
      } catch {
        // Continue
      }
    }
  }

  return jsonRes({
    success: true,
    clusters: auditTopicClusters(entries),
    decay: detectContentDecay(entries),
  });
}

/**
 * GET /_emdash/api/seo/v1/og-card.svg?title=...&category=...&author=...
 * Zero-dependency 1200x630 dynamic SVG OpenGraph social card template (< 0.2ms CPU).
 */
export function handleDynamicOgCardSvg(
  ctx: any,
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
    },
  });
}
