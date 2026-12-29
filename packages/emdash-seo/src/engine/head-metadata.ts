import type {
  SeoContentEntry,
  SeoPluginOptions,
  EntrySeoMetadata,
} from "../types.js";
import { DEFAULT_OPTIONS, resolveSeoVariables } from "../config.js";
import {
  cleanOgTitle,
  normalizeOgLocale,
  extractTaxonomyTerms,
  pickTemplate,
  templateKeyFor,
  getPagedNumber,
  stripPageParam,
  buildPagedPath,
} from "./metadata-utils.js";

export function extractNormalizedMetadata(
  entry: SeoContentEntry,
  options: SeoPluginOptions,
) {
  const data = (entry?.data || entry || {}) as NonNullable<
    SeoContentEntry["data"]
  >;
  const rawSeo = (data.seo || entry?.seo || {}) as Partial<EntrySeoMetadata>;

  const rawFocusKws: string[] = rawSeo.focusKeywords || [];
  const fieldKw =
    typeof data.focus_keyword === "string" ? data.focus_keyword.trim() : "";
  const focusKeywords =
    fieldKw && !rawFocusKws.includes(fieldKw)
      ? [fieldKw, ...rawFocusKws]
      : rawFocusKws;

  const seo: EntrySeoMetadata = {
    focusKeywords,
    noIndex: Boolean(rawSeo.noIndex),
    noFollow: Boolean(rawSeo.noFollow),
    noArchive: rawSeo.noArchive,
    noSnippet: rawSeo.noSnippet,
    maxSnippet: rawSeo.maxSnippet,
    noImageIndex: rawSeo.noImageIndex,
    noTranslate: rawSeo.noTranslate,
    maxImagePreview: rawSeo.maxImagePreview || "large",
    maxVideoPreview: rawSeo.maxVideoPreview,
    indexIfEmbedded: rawSeo.indexIfEmbedded,
    unavailableAfter: rawSeo.unavailableAfter,
    metaTitle: rawSeo.metaTitle,
    metaDescription: rawSeo.metaDescription,
    canonicalUrl: rawSeo.canonicalUrl,
    ogTitle: rawSeo.ogTitle,
    ogDescription: rawSeo.ogDescription,
    ogImage: rawSeo.ogImage,
    ogType: rawSeo.ogType,
    twitterCard: rawSeo.twitterCard,
    twitterTitle: rawSeo.twitterTitle,
    twitterDescription: rawSeo.twitterDescription,
    twitterImage: rawSeo.twitterImage,
    schemaType: rawSeo.schemaType || data.schema_type,
    schemaOverrides: rawSeo.schemaOverrides,
    aggregateRating: rawSeo.aggregateRating,
    sku: rawSeo.sku || data.product_sku,
    gtin: rawSeo.gtin || data.product_gtin,
    mpn: rawSeo.mpn || data.product_mpn,
    brand: rawSeo.brand || data.product_brand,
    price: rawSeo.price ?? data.product_price,
    priceCurrency: rawSeo.priceCurrency || data.product_price_currency,
    priceValidUntil: rawSeo.priceValidUntil || data.product_price_valid_until,
    itemCondition: rawSeo.itemCondition || data.product_condition,
    availability: rawSeo.availability || data.product_availability,
    shippingDetails: rawSeo.shippingDetails,
    hasMerchantReturnPolicy: rawSeo.hasMerchantReturnPolicy,
    detectedEntities: rawSeo.detectedEntities,
    wordCount: rawSeo.wordCount,
    readingTimeMinutes: rawSeo.readingTimeMinutes,
    citations: rawSeo.citations,
    faqs: rawSeo.faqs,
    primaryCategory: rawSeo.primaryCategory,
    cornerstone:
      rawSeo.cornerstone ??
      (data.cornerstone !== undefined ? Boolean(data.cornerstone) : undefined),
    author:
      rawSeo.author ||
      (entry?.author
        ? {
            name:
              (typeof entry.author === "string"
                ? entry.author
                : entry.author.name) || "",
          }
        : options.defaultAuthor),
    reviewedBy:
      rawSeo.reviewedBy ||
      (entry?.reviewed_by
        ? {
            name:
              (typeof entry.reviewed_by === "string"
                ? entry.reviewed_by
                : entry.reviewed_by.name) || "",
          }
        : data.reviewed_by
          ? {
              name:
                (typeof data.reviewed_by === "string"
                  ? data.reviewed_by
                  : data.reviewed_by.name) || "",
            }
          : undefined),
    speakableSelectors:
      rawSeo.speakableSelectors || options.defaultSpeakableSelectors,
    howToSteps: rawSeo.howToSteps,
    geoOptimization: rawSeo.geoOptimization,
    aeoOptimization: rawSeo.aeoOptimization,
  };

  const siteName = options.siteName || DEFAULT_OPTIONS.siteName;
  const cleanSiteUrl = (options.siteUrl || DEFAULT_OPTIONS.siteUrl).replace(
    /\/+$/,
    "",
  );

  let canonicalUrl =
    seo.canonicalUrl ||
    entry?.canonicalUrl ||
    data.canonicalUrl ||
    entry?.url ||
    data.url;
  if (!canonicalUrl) {
    const slug = entry?.slug || data.slug || "";
    const collection = entry?.collection || data.collection || "";
    if (slug) {
      const pathPart =
        collection && collection !== "pages"
          ? `/${collection}/${slug}`
          : `/${slug}`;
      canonicalUrl = `${cleanSiteUrl}${pathPart.endsWith("/") ? pathPart : `${pathPart}/`}`;
    } else {
      canonicalUrl = `${cleanSiteUrl}/`;
    }
  } else if (
    !canonicalUrl.startsWith("http://") &&
    !canonicalUrl.startsWith("https://")
  ) {
    const norm = canonicalUrl.startsWith("/")
      ? canonicalUrl
      : `/${canonicalUrl}`;
    canonicalUrl = `${cleanSiteUrl}${norm}`;
  }

  let pathname: string;
  try {
    pathname = new URL(canonicalUrl, cleanSiteUrl).pathname;
  } catch {
    pathname = "/";
  }

  const tplKey = templateKeyFor(
    entry?.collection || data.collection,
    pathname,
    false,
  );
  const pageNum = getPagedNumber(pathname);

  if (!seo.canonicalUrl) {
    if (pageNum > 1) {
      canonicalUrl = `${cleanSiteUrl}${buildPagedPath(pathname, pageNum)}`;
      pathname = new URL(canonicalUrl, cleanSiteUrl).pathname;
    } else if (/\/page\/1\/?$/.test(pathname)) {
      canonicalUrl = `${cleanSiteUrl}${stripPageParam(pathname)}`;
      pathname = new URL(canonicalUrl, cleanSiteUrl).pathname;
    }
  }

  const rawTitle = seo.metaTitle || data.title || entry?.title || siteName;
  let fullTitle = rawTitle;
  const varCtx = {
    title: data.title || entry?.title,
    excerpt: data.excerpt || entry?.excerpt,
    date: entry?.createdAt || data.createdAt,
    category: data.category || entry?.category,
    page: pageNum > 1 ? pageNum : undefined,
    seoTitle: seo.metaTitle,
    focusKeyword: focusKeywords[0],
  };

  const titleTpl = pickTemplate(
    options.titleTemplates,
    tplKey,
    options.defaultTitleTemplate,
  );
  if (!seo.metaTitle && titleTpl && (data.title || entry?.title)) {
    fullTitle = resolveSeoVariables(titleTpl, varCtx, options);
  } else if (rawTitle.includes("%")) {
    fullTitle = resolveSeoVariables(rawTitle, varCtx, options);
  } else if (!rawTitle.includes(siteName)) {
    const sep = options.defaultSeparator || " | ";
    fullTitle = `${rawTitle}${sep}${siteName}`;
  }

  let description = seo.metaDescription || seo.ogDescription || "";
  if (!description) {
    const descTpl = pickTemplate(
      options.descriptionTemplates,
      tplKey,
      undefined,
    );
    if (descTpl) description = resolveSeoVariables(descTpl, varCtx, options);
  }
  if (!description) {
    description =
      data.excerpt || entry?.excerpt || options.defaultDescription || "";
  }

  let finalImage =
    seo.ogImage ||
    data.featured_image ||
    entry?.featured_image ||
    data.image ||
    entry?.image;
  if (!finalImage) {
    const bodyText =
      typeof data.content === "string"
        ? data.content
        : typeof entry?.content === "string"
          ? entry.content
          : "";
    const imgMatch = bodyText
      ? /<img[^>]+src=["']([^"']+)["']/i.exec(bodyText.slice(0, 20000))
      : null;
    if (imgMatch?.[1] && !imgMatch[1].startsWith("data:")) {
      const src = imgMatch[1].trim();
      finalImage = src.startsWith("http")
        ? src
        : `${cleanSiteUrl}${src.startsWith("/") ? "" : "/"}${src}`;
    }
  }
  if (!finalImage) finalImage = options.defaultOgImage;
  if (!finalImage && options.enableDynamicOgFallback) {
    const cleanSocialTitleForOg =
      seo.ogTitle ||
      cleanOgTitle(fullTitle, siteName, options.defaultSeparator);
    const catParam = encodeURIComponent(
      String(seo.primaryCategory || data.category || "Insights"),
    );
    finalImage = `${cleanSiteUrl}/_emdash/api/seo/v1/og-card.svg?title=${encodeURIComponent(cleanSocialTitleForOg)}&category=${catParam}`;
  }
  const publishedTime =
    entry?.publishedTime ||
    data.publishedTime ||
    entry?.createdAt ||
    data.createdAt;
  const modifiedTime =
    entry?.modifiedTime ||
    data.modifiedTime ||
    entry?.updatedAt ||
    data.updatedAt;
  const author = entry?.author || data.author;

  const resolvedOgType =
    seo.ogType ||
    (entry?.collection === "blog" ||
    data.collection === "blog" ||
    entry?.collection === "posts" ||
    data.collection === "posts" ||
    entry?.type === "article" ||
    data.type === "article"
      ? "article"
      : "website");
  const ogType = resolvedOgType === "service" ? "website" : resolvedOgType;

  const cleanSocialTitle =
    seo.ogTitle || cleanOgTitle(fullTitle, siteName, options.defaultSeparator);
  const ogDescription = seo.ogDescription || description;

  const twitterCard =
    seo.twitterCard || (finalImage ? "summary_large_image" : "summary");
  const twitterTitle = seo.twitterTitle || cleanSocialTitle;
  const twitterDescription = seo.twitterDescription || ogDescription;
  const twitterImage = seo.twitterImage || finalImage;

  const locale = entry?.locale || data.locale || "en_GB";
  const normalizedLocale = normalizeOgLocale(locale);

  const rawContent =
    typeof data.content === "string"
      ? data.content
      : typeof entry?.content === "string"
        ? entry.content
        : "";

  const taxonomy = extractTaxonomyTerms(data);
  const category =
    seo.primaryCategory ||
    entry?.category ||
    data.category ||
    taxonomy.articleSection;

  return {
    data,
    seo,
    siteName,
    cleanSiteUrl,
    rawTitle,
    fullTitle,
    description,
    canonicalUrl,
    pathname,
    pageNum,
    tplKey,
    finalImage,
    publishedTime,
    modifiedTime,
    author,
    resolvedOgType,
    ogType,
    cleanSocialTitle,
    ogDescription,
    twitterCard,
    twitterTitle,
    twitterDescription,
    twitterImage,
    locale,
    normalizedLocale,
    rawContent,
    taxonomy,
    category,
  };
}
