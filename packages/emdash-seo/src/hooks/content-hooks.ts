import type { SeoPluginOptions } from "../types.js";
import { resolveSeoVariables } from "../config.js";
import {
  detectRankMathToc,
  stripRankMathTocBlock,
  extractFaqsFromContent,
  parseRankMathMeta,
} from "../importers/rankmath-importer.js";
import { parseYoastMeta } from "../importers/yoast-importer.js";
import { parseAioseoMeta } from "../importers/aioseo-importer.js";
import { parseSeopressMeta } from "../importers/seopress-importer.js";
import { parseTsfMeta } from "../importers/tsf-importer.js";
import {
  compilePrecomputedHead,
  compilePrecomputedSchemaGraph,
  computeContentHash,
} from "../engine/head-compiler.js";
import {
  handleIndexNowPublished,
  handleIndexNowTransition,
  handleIndexNowDelete,
} from "../engine/indexnow.js";
import { purgeProtocolCache } from "../engine/protocol-cache.js";
import {
  extractAutoFaqs,
  extractAutoHowTo,
  auditGeoAeo,
  scorePassages,
} from "../engine/geo-aeo-analyzer.js";
import {
  calculateEntityCoverage,
  extractTopicalNgrams,
  TOPIC_ENTITY_CLUSTERS,
} from "../engine/semantic-analyzer.js";
import { inferSchemaType } from "../engine/schema-nodes.js";
import { auditBlogDeliveryContract } from "../engine/blog-skill-engine.js";
import { computeCompositeSeoGeoScore } from "../engine/seo-geo-skill.js";

/**
 * Intercepts content before saving to SQLite/D1.
 * Auto-syncs custom collection fields, migrates 5 WordPress SEO plugins (Rank Math, Yoast,
 * AIOSEO, SEOPress, The SEO Framework), extracts entities/citations, runs embedded Blog & GEO
 * skills, and compiles pre-computed edge caches for sub-millisecond delivery.
 */
export async function handleContentBeforeSave(
  event: any,
  options: SeoPluginOptions,
) {
  const content = event.content;
  if (!content || !content.data) return content;

  content.data.seo = content.data.seo || {
    focusKeywords: [],
    noIndex: false,
    noFollow: false,
  };

  // Legacy 5-Engine WP meta merge (RankMath, Yoast, AIOSEO, SEOPress, The SEO Framework)
  {
    const m = content.meta || content.data?.meta || {};
    const rawMeta = {
      ...(content.data?.rawMeta || {}),
      ...m,
      ...(m._rankmath || {}),
      ...(m._yoast || {}),
      ...(m._tsf || {}),
      ...(content.data?.meta?._rankmath || {}),
      ...(content.data?.meta?._yoast || {}),
      ...(content.data?.meta?._tsf || {}),
    };
    const keys = Object.keys(rawMeta);
    const parsed = [
      keys.some(
        (k) => k.startsWith("rank_math_") || k.startsWith("_yoast_wpseo"),
      )
        ? { ...parseYoastMeta(rawMeta), ...parseRankMathMeta(rawMeta) }
        : null,
      keys.some((k) => k.startsWith("_aioseo"))
        ? parseAioseoMeta(rawMeta)
        : null,
      keys.some((k) => k.startsWith("_seopress"))
        ? parseSeopressMeta(rawMeta)
        : null,
      keys.some(
        (k) =>
          k.startsWith("_genesis_") ||
          k.startsWith("_open_graph_") ||
          k.startsWith("_tsf_"),
      )
        ? parseTsfMeta(rawMeta)
        : null,
    ];
    for (const p of parsed) {
      if (!p) continue;
      const s = content.data.seo;
      for (const f of [
        "metaTitle",
        "metaDescription",
        "canonicalUrl",
        "ogTitle",
        "ogDescription",
        "ogImage",
        "twitterTitle",
        "twitterDescription",
        "twitterImage",
      ] as const) {
        if (!s[f] && p[f]) (s as any)[f] = p[f];
      }
      if (
        (!s.focusKeywords || s.focusKeywords.length === 0) &&
        p.focusKeywords?.length
      ) {
        s.focusKeywords = p.focusKeywords;
      }
      s.noIndex = s.noIndex || (p as any).noIndex || false;
      s.noFollow = s.noFollow || (p as any).noFollow || false;
      if (!s.noArchive && (p as any).noArchive) s.noArchive = true;
      if (!s.cornerstone && (p as any).cornerstone) s.cornerstone = true;
    }
  }

  if (
    content.data.focus_keyword &&
    typeof content.data.focus_keyword === "string"
  ) {
    const kw = content.data.focus_keyword.trim();
    if (kw) {
      if (
        !content.data.seo.focusKeywords ||
        content.data.seo.focusKeywords.length === 0
      ) {
        content.data.seo.focusKeywords = [kw];
      } else if (!content.data.seo.focusKeywords.includes(kw)) {
        content.data.seo.focusKeywords = [
          kw,
          ...content.data.seo.focusKeywords,
        ];
      }
    }
  }
  if (
    content.data.schema_type &&
    typeof content.data.schema_type === "string"
  ) {
    content.data.seo.schemaType = content.data.schema_type;
  }

  for (const [field, key] of [
    ["product_sku", "sku"],
    ["product_gtin", "gtin"],
    ["product_mpn", "mpn"],
    ["product_brand", "brand"],
    ["product_price", "price"],
    ["product_price_currency", "priceCurrency"],
    ["product_availability", "availability"],
    ["product_condition", "itemCondition"],
    ["product_price_valid_until", "priceValidUntil"],
  ] as const) {
    const v = content.data[field];
    if (
      v !== undefined &&
      v !== null &&
      v !== "" &&
      (content.data.seo as any)[key] === undefined
    ) {
      (content.data.seo as any)[key] = v;
    }
  }
  if (content.data.cornerstone !== undefined) {
    content.data.seo.cornerstone = Boolean(content.data.cornerstone);
  }

  if (!content.data.seo.author || !content.data.seo.author.name) {
    const rawAuthor =
      content.author || content.data.author || options.defaultAuthor?.name;
    if (typeof rawAuthor === "string" && rawAuthor.trim()) {
      content.data.seo.author = {
        ...(options.defaultAuthor || {}),
        name: rawAuthor.trim(),
      };
    } else if (
      typeof rawAuthor === "object" &&
      rawAuthor !== null &&
      rawAuthor.name
    ) {
      content.data.seo.author = {
        ...(options.defaultAuthor || {}),
        ...rawAuthor,
      };
    } else if (options.defaultAuthor) {
      content.data.seo.author = { ...options.defaultAuthor };
    }
  }

  if (!content.data.seo.reviewedBy || !content.data.seo.reviewedBy.name) {
    const rawReviewer = content.reviewed_by || content.data.reviewed_by;
    if (typeof rawReviewer === "string" && rawReviewer.trim()) {
      content.data.seo.reviewedBy = { name: rawReviewer.trim() };
    } else if (
      typeof rawReviewer === "object" &&
      rawReviewer !== null &&
      rawReviewer.name
    ) {
      content.data.seo.reviewedBy = { ...rawReviewer };
    }
  }

  const entryPath = `/${content.slug || content.data?.slug || ""}`;
  content.data.seo.schemaType = inferSchemaType(
    entryPath,
    content.data.seo.schemaType || content.data.schema_type,
  ) as any;

  if (
    !content.data.seo.speakableSelectors ||
    content.data.seo.speakableSelectors.length === 0
  ) {
    content.data.seo.speakableSelectors = options.defaultSpeakableSelectors || [
      "#field-excerpt",
      ".post-lead",
      ".aeo-summary",
    ];
  }

  if (content.data.seo && content.data.seo.metaTitle) {
    content.data.seo.metaTitle = resolveSeoVariables(
      content.data.seo.metaTitle,
      {
        title: content.data.title,
        excerpt: content.data.excerpt,
        date: content.createdAt,
      },
      options,
    );
  }

  if (content.data.content) {
    const rawContent =
      typeof content.data.content === "string"
        ? content.data.content
        : JSON.stringify(content.data.content);

    if (detectRankMathToc(rawContent)) {
      content.data.seo.hasToc = true;
      if (typeof content.data.content === "string") {
        content.data.content = stripRankMathTocBlock(content.data.content);
      }
    }

    const faqs = extractFaqsFromContent(rawContent);
    if (
      faqs.length > 0 &&
      (!content.data.seo.faqs || content.data.seo.faqs.length === 0)
    ) {
      content.data.seo.faqs = faqs;
    } else if (!content.data.seo.faqs || content.data.seo.faqs.length === 0) {
      const autoFaqs = extractAutoFaqs(rawContent);
      if (autoFaqs.length > 0) content.data.seo.faqs = autoFaqs;
    }

    if (
      !content.data.seo.howToSteps ||
      content.data.seo.howToSteps.length === 0
    ) {
      const autoSteps = extractAutoHowTo(rawContent);
      if (autoSteps.length > 0) content.data.seo.howToSteps = autoSteps;
    }

    // Semantic entity extraction, word count, reading time & outbound citation capture
    const primaryKw = content.data.seo.focusKeywords?.[0] || "";
    const plainWords = rawContent
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    content.data.seo.wordCount = plainWords.length;
    content.data.seo.readingTimeMinutes = Math.max(
      1,
      Math.ceil(plainWords.length / 220),
    );

    if (
      !content.data.seo.detectedEntities ||
      content.data.seo.detectedEntities.length === 0
    ) {
      const clusterCandidates = [
        ...(primaryKw ? [primaryKw] : []),
        ...TOPIC_ENTITY_CLUSTERS.technical,
        ...TOPIC_ENTITY_CLUSTERS.general,
      ];
      const entityResult = calculateEntityCoverage(
        rawContent,
        clusterCandidates,
      );
      const topNgrams = Array.from(
        extractTopicalNgrams(rawContent, 2).entries(),
      )
        .filter(([phrase, freq]) => phrase.includes(" ") && freq >= 2)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([phrase]) => phrase);
      const mergedEntities = Array.from(
        new Set([...(entityResult.detected || []), ...topNgrams]),
      ).slice(0, 6);
      if (mergedEntities.length > 0) {
        content.data.seo.detectedEntities = mergedEntities;
      }
    }

    if (
      !content.data.seo.citations ||
      content.data.seo.citations.length === 0
    ) {
      const outUrls: string[] = [];
      const extRe = /href=["'](https?:\/\/[^"']+)["']/gi;
      let m: RegExpExecArray | null;
      const siteHost = (() => {
        try {
          return new URL(options.siteUrl).hostname;
        } catch {
          return "";
        }
      })();
      while (outUrls.length < 8 && (m = extRe.exec(rawContent)) !== null) {
        try {
          if (new URL(m[1]).hostname !== siteHost && !outUrls.includes(m[1]))
            outUrls.push(m[1]);
        } catch {
          // Skip invalid URL
        }
      }
      if (outUrls.length > 0) content.data.seo.citations = outUrls;
    }

    const entryTitle = content.data.title || content.title || "";
    const entryDesc =
      content.data.seo.metaDescription || content.data.excerpt || "";
    const geoAeo = auditGeoAeo(rawContent, {
      title: entryTitle,
      focusKeyword: primaryKw,
      excerpt: entryDesc,
    });
    content.data.seo.geoOptimization = {
      score: geoAeo.geo.score,
      quotableQuotes: geoAeo.geo.quotableQuotes,
      hasStatistics: geoAeo.geo.statisticalEvidenceScore > 40,
      hasAuthoritativeVoice: geoAeo.geo.firstPartyExperienceScore > 40,
    };
    content.data.seo.aeoOptimization = {
      score: geoAeo.aeo.score,
      directAnswerText: geoAeo.aeo.directAnswerCandidate,
      speakableText: geoAeo.aeo.speakableCandidate,
    };
    try {
      (content.data.seo.geoOptimization as any).topPassages = scorePassages(
        rawContent,
        primaryKw,
      );
      const blogSkill = auditBlogDeliveryContract({
        title: entryTitle,
        slug: content.slug || content.data.slug,
        metaDescription: entryDesc,
        content: rawContent,
        focusKeywords: content.data.seo.focusKeywords,
        authorName: content.data.seo.author?.name,
        datePublished: content.createdAt,
        dateModified: content.updatedAt || content.createdAt,
        schemaType: content.data.seo.schemaType,
      });
      const compositeGeo = computeCompositeSeoGeoScore({
        content: rawContent,
        title: entryTitle,
        metaDescription: entryDesc,
        focusKeyword: primaryKw,
        authorName: content.data.seo.author?.name,
        datePublished: content.createdAt,
        dateModified: content.updatedAt || content.createdAt,
        noIndex: content.data.seo.noIndex,
        aiCrawlerPolicy: options.aiCrawlerPolicy,
        enableLlmsTxt: options.enableLlmsTxt,
        enableIndexNow: options.enableIndexNow,
      });
      content.data.seo.blogDeliveryScore = blogSkill.totalScore;
      content.data.seo.antiSlopScore = blogSkill.antiSlop.score;
      content.data.seo.compositeGeoScore = compositeGeo.compositeScore;
    } catch {
      // Skill enrichment is best-effort
    }
  }

  content.data.seo = content.data.seo || {
    focusKeywords: [],
    noIndex: false,
    noFollow: false,
  };
  const bodyContent =
    typeof content.data.content === "string"
      ? content.data.content
      : JSON.stringify(content.data.content || "");
  content.data.seo._cachedHead = compilePrecomputedHead(content, options);
  content.data.seo._cachedSchemaGraph = compilePrecomputedSchemaGraph(
    content,
    options,
  );
  content.data.seo._cachedAt = new Date().toISOString();
  content.data.seo._cachedHash = computeContentHash(bodyContent);

  return content;
}

export async function handleContentAfterPublish(
  event: any,
  ctx: any,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  if (ctx?.log?.info) {
    ctx.log.info("SEO Suite: Indexed published entry", {
      id: event.id,
      collection: event.collection,
    });
  }
  await purgeProtocolCache(ctx);
  if (modIndexNow) {
    await handleIndexNowPublished(event, ctx, options);
  }
}

export async function handleContentAfterSave(
  event: any,
  ctx: any,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  await purgeProtocolCache(ctx);
  if (modIndexNow) {
    await handleIndexNowPublished(event, ctx, options);
  }
}

export async function handleContentAfterUnpublish(
  event: any,
  ctx: any,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  if (modIndexNow) {
    await handleIndexNowTransition(event, ctx, options);
  }
}

export async function handleContentAfterDelete(
  event: any,
  ctx: any,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  if (modIndexNow) {
    await handleIndexNowDelete(event, ctx, options);
  }
}
