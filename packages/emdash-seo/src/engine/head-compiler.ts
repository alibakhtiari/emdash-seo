/**
 * Pre-Computed Edge Delivery Compiler for EmDash CMS & Astro on Cloudflare Workers.
 * Computes complete <head> metadata and connected JSON-LD @graph at write-time (save/publish),
 * enabling sub-0.1ms TTFB and near-zero CPU time on Cloudflare Workers Free Tier (< 10 ms CPU).
 */

import type { SeoContentEntry, SeoPluginOptions, FaqItem } from "../types.js";
import {
  normalizeOgLocale,
  generateRobotsDirective,
  stripPageParam,
  buildPagedPath,
} from "./metadata-utils.js";
import { buildConnectedSchemaGraph } from "./schema-builder.js";
import { generateAutoBreadcrumbs, type BreadcrumbItem } from "./breadcrumbs.js";
import { extractTableOfContents, type TocItem } from "./toc-extractor.js";
import { extractFaqsFromContent } from "../importers/rankmath-importer.js";

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function computeContentHash(content: unknown): string {
  if (content === null || content === undefined) return "00000000";
  const str = typeof content === "string" ? content : JSON.stringify(content);
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function isCacheValid(
  entry: SeoContentEntry,
  currentContent?: string,
): boolean {
  const seo = entry?.data?.seo || entry?.seo;
  if (!seo || !seo._cachedHead || !seo._cachedSchemaGraph || !seo._cachedHash) {
    return false;
  }
  if (currentContent !== undefined) {
    return seo._cachedHash === computeContentHash(currentContent);
  }
  return true;
}

import { extractNormalizedMetadata } from "./head-metadata.js";

export function compilePrecomputedHead(
  entry: SeoContentEntry,
  options: SeoPluginOptions,
): string {
  const meta = extractNormalizedMetadata(entry, options);
  const tags: string[] = [];

  tags.push(`<title>${escapeHtml(meta.fullTitle)}</title>`);
  if (meta.description) {
    tags.push(
      `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    );
  }

  if (options.verification?.google) {
    tags.push(
      `<meta name="google-site-verification" content="${escapeHtml(options.verification.google)}" />`,
    );
  }
  if (options.verification?.bing) {
    tags.push(
      `<meta name="msvalidate.01" content="${escapeHtml(options.verification.bing)}" />`,
    );
  }
  if (options.verification?.yandex) {
    tags.push(
      `<meta name="yandex-verification" content="${escapeHtml(options.verification.yandex)}" />`,
    );
  }
  if (options.verification?.pinterest) {
    tags.push(
      `<meta name="p:domain_verify" content="${escapeHtml(options.verification.pinterest)}" />`,
    );
  }

  if (!meta.seo.noIndex && meta.canonicalUrl) {
    tags.push(
      `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
    );
  }

  if (meta.pageNum > 1 && meta.canonicalUrl) {
    const base = stripPageParam(meta.pathname);
    const prev =
      meta.pageNum === 2
        ? `${meta.cleanSiteUrl}${base}`
        : `${meta.cleanSiteUrl}${buildPagedPath(base, meta.pageNum - 1)}`;
    tags.push(`<link rel="prev" href="${escapeHtml(prev)}" />`);
    tags.push(
      `<link rel="next" href="${escapeHtml(`${meta.cleanSiteUrl}${buildPagedPath(base, meta.pageNum + 1)}`)}" />`,
    );
  }

  const robotsDirective = generateRobotsDirective({
    noIndex: meta.seo.noIndex,
    noFollow: meta.seo.noFollow,
    noArchive: meta.seo.noArchive,
    noSnippet: meta.seo.noSnippet,
    maxSnippet: meta.seo.maxSnippet,
    noImageIndex: meta.seo.noImageIndex,
    noTranslate: meta.seo.noTranslate,
    maxImagePreview: meta.seo.maxImagePreview || "large",
    maxVideoPreview: meta.seo.maxVideoPreview,
    indexIfEmbedded: meta.seo.indexIfEmbedded,
    unavailableAfter: meta.seo.unavailableAfter,
    path: meta.pathname,
    archiveNoindex: options.archiveNoindex,
  });
  if (robotsDirective) {
    tags.push(
      `<meta name="robots" content="${escapeHtml(robotsDirective)}" />`,
    );
  }

  const alternateLinks = entry?.alternateLinks || meta.data?.alternateLinks;
  if (Array.isArray(alternateLinks)) {
    for (const alt of alternateLinks) {
      if (alt?.hreflang && alt?.href) {
        tags.push(
          `<link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`,
        );
      }
    }
    for (const alt of alternateLinks) {
      if (alt?.hreflang && alt.hreflang !== "x-default") {
        tags.push(
          `<meta property="og:locale:alternate" content="${escapeHtml(normalizeOgLocale(alt.hreflang))}" />`,
        );
      }
    }
  }

  if (options.nlwebEndpoint) {
    tags.push(
      `<link rel="nlweb" href="${escapeHtml(options.nlwebEndpoint)}" />`,
    );
  }

  if (options.enableLlmsTxt !== false) {
    tags.push(
      `<link rel="alternate" type="text/plain" title="LLM context" href="${escapeHtml(`${meta.cleanSiteUrl}/llms.txt`)}" />`,
    );
  }

  tags.push(
    `<meta property="og:title" content="${escapeHtml(meta.cleanSocialTitle)}" />`,
  );
  if (meta.ogDescription) {
    tags.push(
      `<meta property="og:description" content="${escapeHtml(meta.ogDescription)}" />`,
    );
  }
  if (meta.canonicalUrl) {
    tags.push(
      `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    );
  }
  tags.push(
    `<meta property="og:site_name" content="${escapeHtml(meta.siteName)}" />`,
  );
  tags.push(`<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`);
  tags.push(
    `<meta property="og:locale" content="${escapeHtml(meta.normalizedLocale)}" />`,
  );
  if (options.fbAppId) {
    tags.push(
      `<meta property="fb:app_id" content="${escapeHtml(options.fbAppId)}" />`,
    );
  }

  if (meta.finalImage) {
    tags.push(
      `<meta property="og:image" content="${escapeHtml(meta.finalImage)}" />`,
    );
    tags.push(`<meta property="og:image:width" content="1200" />`);
    tags.push(`<meta property="og:image:height" content="630" />`);
    tags.push(
      `<meta property="og:image:alt" content="${escapeHtml(meta.cleanSocialTitle)}" />`,
    );
    if (meta.finalImage.startsWith("https://")) {
      tags.push(
        `<meta property="og:image:secure_url" content="${escapeHtml(meta.finalImage)}" />`,
      );
    }
    const imgType = meta.finalImage.includes(".svg")
      ? "image/svg+xml"
      : meta.finalImage.endsWith(".png")
        ? "image/png"
        : meta.finalImage.endsWith(".webp")
          ? "image/webp"
          : meta.finalImage.endsWith(".gif")
            ? "image/gif"
            : "image/jpeg";
    tags.push(`<meta property="og:image:type" content="${imgType}" />`);
  }

  if (meta.ogType === "article") {
    if (meta.publishedTime) {
      tags.push(
        `<meta property="article:published_time" content="${escapeHtml(meta.publishedTime)}" />`,
      );
    }
    if (meta.modifiedTime) {
      tags.push(
        `<meta property="article:modified_time" content="${escapeHtml(meta.modifiedTime)}" />`,
      );
    }
    if (meta.author) {
      const authorName =
        typeof meta.author === "string"
          ? meta.author
          : (meta.author as { name?: string } | undefined)?.name;
      if (authorName)
        tags.push(
          `<meta property="article:author" content="${escapeHtml(authorName)}" />`,
        );
    }
    if (meta.category) {
      tags.push(
        `<meta property="article:section" content="${escapeHtml(meta.category)}" />`,
      );
    }
    for (const kw of (meta.taxonomy.keywords || []).slice(0, 10)) {
      tags.push(`<meta property="article:tag" content="${escapeHtml(kw)}" />`);
    }
  }

  tags.push(
    `<meta name="twitter:card" content="${escapeHtml(meta.twitterCard)}" />`,
  );
  tags.push(
    `<meta name="twitter:title" content="${escapeHtml(meta.twitterTitle)}" />`,
  );
  if (meta.twitterDescription) {
    tags.push(
      `<meta name="twitter:description" content="${escapeHtml(meta.twitterDescription)}" />`,
    );
  }
  if (meta.twitterImage) {
    tags.push(
      `<meta name="twitter:image" content="${escapeHtml(meta.twitterImage)}" />`,
    );
    tags.push(
      `<meta name="twitter:image:alt" content="${escapeHtml(meta.cleanSocialTitle)}" />`,
    );
  }
  if (options.twitterSite) {
    tags.push(
      `<meta name="twitter:site" content="${escapeHtml(options.twitterSite)}" />`,
    );
  }
  if (options.twitterCreator) {
    tags.push(
      `<meta name="twitter:creator" content="${escapeHtml(options.twitterCreator)}" />`,
    );
  }

  return tags.join("\n");
}

export function compilePrecomputedSchemaGraph(
  entry: SeoContentEntry,
  options: SeoPluginOptions,
): string {
  const meta = extractNormalizedMetadata(entry, options);

  let toc: TocItem[] = entry?.toc || meta.data?.toc || [];
  if (toc.length === 0 && meta.rawContent) {
    const tocResult = extractTableOfContents(meta.rawContent);
    if (tocResult.toc.length > 0) {
      toc = tocResult.toc;
    } else if (/#{2,3}\s+/.test(meta.rawContent)) {
      const mdRegex = /^(#{2,3})\s+(.+)$/gm;
      let match: RegExpExecArray | null;
      while ((match = mdRegex.exec(meta.rawContent)) !== null) {
        const level = match[1].length === 2 ? 2 : 3;
        const text = match[2].trim();
        const id = text
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .trim()
          .replace(/\s+/g, "-");
        toc.push({ id, text, level: level as 2 | 3 });
      }
    }
  }

  let faqs: FaqItem[] = meta.seo.faqs || entry?.faqs || meta.data?.faqs || [];
  if (faqs.length === 0 && meta.rawContent) {
    faqs = extractFaqsFromContent(meta.rawContent);
  }

  const breadcrumbs: BreadcrumbItem[] =
    entry?.breadcrumbs ||
    meta.data?.breadcrumbs ||
    generateAutoBreadcrumbs(
      meta.pathname,
      meta.cleanSiteUrl,
      meta.rawTitle,
      meta.category,
    );

  const graph = buildConnectedSchemaGraph({
    siteUrl: meta.cleanSiteUrl,
    siteName: meta.siteName,
    canonicalUrl: meta.canonicalUrl,
    title: meta.fullTitle,
    description: meta.description,
    imageUrl: meta.finalImage,
    datePublished: meta.publishedTime,
    dateModified: meta.modifiedTime,
    authorName:
      (typeof meta.author === "string" ? meta.author : meta.author?.name) ||
      meta.seo.author?.name ||
      "Editorial Team",
    author: meta.seo.author,
    reviewedBy: meta.seo.reviewedBy,
    speakableSelectors: meta.seo.speakableSelectors,
    howToSteps: meta.seo.howToSteps,
    breadcrumbs,
    pathname: meta.pathname,
    category: meta.category,
    toc,
    seo: meta.seo,
    business: options.business,
    faqs,
    publishingPrinciples: options.publishingPrinciples,
    copyrightYear: options.copyrightYear,
    licenseUrl: options.licenseUrl,
    blogUrl: options.blogUrl,
    blogName: options.blogName,
    navigationItems: options.navigationItems,
    keywords: meta.taxonomy.keywords?.length
      ? meta.taxonomy.keywords
      : meta.seo.focusKeywords || [],
    detectedEntities: meta.seo.detectedEntities,
    wordCount: meta.seo.wordCount,
    readingTimeMinutes: meta.seo.readingTimeMinutes,
    citations: meta.seo.citations,
    articleSection: meta.taxonomy.articleSection || meta.category,
    customGraphNodes:
      entry?.customGraphNodes || meta.data?.customGraphNodes || [],
  });

  const json = JSON.stringify(graph)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<script type="application/ld+json">${json}</script>`;
}
