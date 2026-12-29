/**
 * Agentic Web, Embedded Skills API, Clean Markdown Export & Dynamic OG Card Routes
 * Implements Next-Gen SEO/AEO/GEO endpoints for EmDash CMS on Cloudflare Workers (< 1ms CPU).
 */

import type {
  SeoContentEntry,
  SeoPluginContext,
  SeoPluginOptions,
} from "../types.js";
import {
  cleanHtmlStructure,
  extractAutoFaqs,
  extractSpeakableText,
  scorePassages,
} from "../engine/geo-aeo-analyzer.js";
import {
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
import { requireSeoCapFor } from "../engine/auth.js";
import { buildSeoHttpHeaders } from "../engine/http-seo-headers.js";
import { auditGeoCitationReadiness } from "../engine/geo-citation-readiness.js";

const ADMIN_COLLECTION_RE = /^(_emdash|api)(\/|$)/i;

function sanitizeYamlScalar(value: unknown): string {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .trim();
}

function singleLine(value: unknown): string {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

interface AgenticRequestBody {
  title?: string;
  slug?: string;
  metaDescription?: string;
  description?: string;
  content?: string;
  contentHtml?: string;
  focusKeywords?: string[];
  focusKeyword?: string;
  authorName?: string;
  datePublished?: string;
  dateModified?: string;
  canonicalUrl?: string;
  schemaType?: string;
  faqsCount?: number;
  allowEmDashes?: boolean;
  topic?: string;
  intent?: string;
  audience?: string;
  pillarUrl?: string;
  question?: string;
  specificity?: number;
  answerGap?: number;
  brandFit?: number;
  seoScore?: number;
  eciScore?: number;
  noIndex?: boolean;
  aiCrawlerPolicy?: SeoPluginOptions["aiCrawlerPolicy"];
  hasSchemaGraph?: boolean;
  entries?: ClusterEntryInput[];
  [k: string]: unknown;
}

async function readBody(ctx: SeoPluginContext): Promise<AgenticRequestBody> {
  if (ctx?.input && typeof ctx.input === "object")
    return ctx.input as AgenticRequestBody;
  const req = ctx?.request || ctx?.req;
  if (req && typeof req.json === "function") {
    try {
      return ((await req.json()) as AgenticRequestBody) || {};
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
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<Response> {
  const req = ctx?.request || ctx?.req;
  const url = req?.url ? new URL(req.url, "http://localhost") : null;
  const collection =
    url?.searchParams.get("collection") || ctx?.params?.collection || "posts";
  if (ADMIN_COLLECTION_RE.test(collection)) {
    return new Response("# 404 Not Found\n", {
      status: 404,
      headers: { "Content-Type": "text/markdown; charset=utf-8" },
    });
  }
  const id = url?.searchParams.get("id") || ctx?.params?.id || "";
  const slugQuery = url?.searchParams.get("slug") || "";

  let entry: SeoContentEntry | null = null;
  if (ctx?.content?.get && id) {
    try {
      entry = (await ctx.content.get(collection, id)) ?? null;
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
          (it: SeoContentEntry) =>
            it.slug === slugQuery || it.data?.slug === slugQuery,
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
  if (
    entry.seo?.noIndex === true ||
    data.seo?.noIndex === true ||
    data.noIndex === true
  ) {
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
    `title: "${sanitizeYamlScalar(title)}"`,
    ...(description
      ? [`description: "${sanitizeYamlScalar(description)}"`]
      : []),
    `canonical: "${sanitizeYamlScalar(canonical)}"`,
    `author: "${sanitizeYamlScalar(authorName)}"`,
    ...(published ? [`datePublished: "${sanitizeYamlScalar(published)}"`] : []),
    ...(modified ? [`dateModified: "${sanitizeYamlScalar(modified)}"`] : []),
    "---",
    "",
    `# ${singleLine(title)}`,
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
      lines.push(`### ${singleLine(faq.question)}`, "", faq.answer, "");
    }
  }

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      ...buildSeoHttpHeaders({ canonicalUrl: canonical }),
    },
  });
}

/**
 * POST /_emdash/api/seo/v1/blog/audit
 */
export async function handleBlogSkillAudit(
  ctx: SeoPluginContext,
  _options: SeoPluginOptions,
): Promise<Response> {
  const denied = await requireSeoCapFor(ctx, "audit");
  if (denied)
    return jsonRes(
      { error: "Forbidden: seo:manage capability required." },
      denied.status,
    );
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
  ctx: SeoPluginContext,
  _options: SeoPluginOptions,
): Promise<Response> {
  const denied = await requireSeoCapFor(ctx, "audit");
  if (denied)
    return jsonRes(
      { error: "Forbidden: seo:manage capability required." },
      denied.status,
    );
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
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<Response> {
  const denied = await requireSeoCapFor(ctx, "audit");
  if (denied)
    return jsonRes(
      { error: "Forbidden: seo:manage capability required." },
      denied.status,
    );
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
  const citationReadiness = auditGeoCitationReadiness(content, {
    dateModified: body.dateModified,
  });
  return jsonRes({
    success: true,
    geoReport: report,
    antiSlop,
    citationReadiness,
  });
}

/**
 * POST /_emdash/api/seo/v1/clusters/audit
 */
export async function handleClustersAndDecayAudit(
  ctx: SeoPluginContext,
  _options: SeoPluginOptions,
): Promise<Response> {
  const denied = await requireSeoCapFor(ctx, "audit");
  if (denied)
    return jsonRes(
      { error: "Forbidden: seo:manage capability required." },
      denied.status,
    );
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
            id: item.id || item._id || "",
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

export {
  handleAgentManifest,
  handleEmbeddedSkillsManifest,
  handleDynamicOgCardSvg,
} from "./agentic-discovery.js";
