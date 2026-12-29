/**
 * EmDash Native page:metadata Hook Handler.
 * Intercepts page rendering to automatically generate and inject complete SEO metadata into <head>.
 */

import type {
  SeoPluginOptions,
  PageMetadataEvent,
  PageMetadataContribution,
  SeoPluginContext,
  EntrySeoMetadata,
  AuthorProfile,
} from "../types.js";
import { DEFAULT_OPTIONS, resolveSeoVariables } from "../config.js";
import {
  cleanOgTitle,
  normalizeOgLocale,
  generateRobotsDirective,
  extractTaxonomyTerms,
  pickTemplate,
  templateKeyFor,
  getPagedNumber,
  stripPageParam,
  buildPagedPath,
} from "./metadata-utils.js";
import { buildConnectedSchemaGraph } from "./schema-builder.js";
import { generateAutoBreadcrumbs } from "./breadcrumbs.js";
import { buildAlternateLinks, type HreflangEntry } from "./hreflang.js";
import { buildSocialContributions } from "./metadata-social.js";

export async function handlePageMetadata(
  event: PageMetadataEvent,
  ctx: SeoPluginContext | null | undefined,
  options: SeoPluginOptions,
): Promise<PageMetadataContribution[]> {
  const page = event.page;
  if (!page) return [];

  const path =
    page.path || (page.url ? new URL(page.url, options.siteUrl).pathname : "/");
  const is404 =
    path === "/404" || path.endsWith("/404") || path.endsWith("/404/");
  const siteUrl = options.siteUrl.replace(/\/+$/, "");
  const siteName = page.siteName || options.siteName;
  const locale = page.locale || "en_GB";
  const separator =
    options.defaultSeparator || DEFAULT_OPTIONS.defaultSeparator || " | ";

  const contributions: PageMetadataContribution[] = [];

  const pageContent = page.content;
  let fetchedContent: {
    data?: Record<string, unknown>;
    seo?: Record<string, unknown>;
  } | null = null;
  if (
    !pageContent?.data &&
    pageContent?.collection &&
    pageContent?.id &&
    typeof ctx?.content?.get === "function"
  ) {
    try {
      fetchedContent = (await ctx.content.get(
        pageContent.collection,
        pageContent.id,
      )) as unknown as typeof fetchedContent;
    } catch {
      fetchedContent = null;
    }
  }
  const contentData = (pageContent?.data ??
    fetchedContent?.data ??
    {}) as Record<string, unknown>;
  const dataSeo = (contentData.seo ?? {}) as Partial<EntrySeoMetadata> &
    Record<string, unknown>;
  const nativeSeo = (page.seo ?? {}) as Record<string, unknown>;
  const contentSeo = (fetchedContent?.seo ??
    page.content?.seo ??
    {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const contentTitle = str(contentSeo.title);
  const contentDescription = str(contentSeo.description);
  const contentImage = str(contentSeo.image);
  const contentCanonical = str(contentSeo.canonical);
  const nativeRobots = str(nativeSeo.robots).trim();
  const preview = page.preview === true;
  const rawTitle =
    page.seo?.metaTitle ||
    str(nativeSeo.ogTitle) ||
    contentTitle ||
    str(nativeSeo.title) ||
    dataSeo?.metaTitle ||
    dataSeo?.ogTitle ||
    page.title ||
    siteName;
  const pageNum = getPagedNumber(path);
  const tplKey = templateKeyFor(page.content?.collection, path, is404);
  const titleTpl = pickTemplate(
    options.titleTemplates,
    tplKey,
    options.defaultTitleTemplate,
  );
  const templateCtx = {
    title: rawTitle,
    excerpt: page.description || "",
    seoTitle:
      page.seo?.metaTitle ||
      str(nativeSeo.ogTitle) ||
      contentTitle ||
      page.seo?.ogTitle,
    focusKeyword: dataSeo?.focusKeywords?.[0],
    category: contentData.category as string | undefined,
    page: pageNum > 1 ? pageNum : undefined,
  };
  const templateOpts = { siteName, defaultSeparator: separator };
  let fullTitle: string;
  if (is404) {
    const t404 = pickTemplate(options.titleTemplates, "404", undefined);
    fullTitle = t404
      ? resolveSeoVariables(t404, templateCtx, templateOpts)
      : `Page not found${separator}${siteName}`;
  } else if (rawTitle.includes("%")) {
    fullTitle = resolveSeoVariables(rawTitle, templateCtx, templateOpts);
  } else if (rawTitle.includes(siteName)) {
    fullTitle = rawTitle;
  } else if (titleTpl) {
    fullTitle = resolveSeoVariables(
      titleTpl,
      { ...templateCtx, title: rawTitle },
      templateOpts,
    );
  } else {
    fullTitle = rawTitle;
  }
  const ogTitle = is404
    ? "Page not found"
    : page.seo?.ogTitle ||
      contentTitle ||
      dataSeo?.ogTitle ||
      cleanOgTitle(fullTitle, siteName, separator);

  let description =
    page.seo?.metaDescription ||
    str(nativeSeo.description) ||
    page.seo?.ogDescription ||
    contentDescription ||
    dataSeo.metaDescription ||
    dataSeo.ogDescription ||
    "";
  if (!description) {
    const descTpl = pickTemplate(
      options.descriptionTemplates,
      tplKey,
      undefined,
    );
    if (descTpl)
      description = resolveSeoVariables(descTpl, templateCtx, templateOpts);
  }
  if (!description) description = page.description || "";
  if (description && !is404) {
    contributions.push({
      kind: "meta",
      name: "description",
      content: description,
    });
  }

  if (options.verification?.google && !is404) {
    contributions.push({
      kind: "meta",
      name: "google-site-verification",
      content: options.verification.google,
    });
  }
  if (options.verification?.bing && !is404) {
    contributions.push({
      kind: "meta",
      name: "msvalidate.01",
      content: options.verification.bing,
    });
  }
  if (options.verification?.yandex && !is404) {
    contributions.push({
      kind: "meta",
      name: "yandex-verification",
      content: options.verification.yandex,
    });
  }
  if (options.verification?.pinterest && !is404) {
    contributions.push({
      kind: "meta",
      name: "p:domain_verify",
      content: options.verification.pinterest,
    });
  }

  const rawNoIndex = page.seo?.noIndex ?? contentSeo.noIndex ?? dataSeo.noIndex;
  const robotsNoIndex = /\bnoindex\b/i.test(nativeRobots);
  const isNoIndex = preview || Boolean(rawNoIndex) || robotsNoIndex;
  let robots: string | null;
  if (preview) {
    robots = "noindex, nofollow";
  } else if (nativeRobots) {
    robots = nativeRobots;
  } else {
    robots = generateRobotsDirective({
      noIndex: Boolean(rawNoIndex),
      noFollow: page.seo?.noFollow ?? dataSeo.noFollow,
      noArchive: page.seo?.noArchive ?? dataSeo.noArchive,
      noSnippet: page.seo?.noSnippet ?? dataSeo.noSnippet,
      maxSnippet: page.seo?.maxSnippet ?? dataSeo.maxSnippet,
      noImageIndex: page.seo?.noImageIndex ?? dataSeo.noImageIndex,
      noTranslate: page.seo?.noTranslate ?? dataSeo.noTranslate,
      maxImagePreview:
        page.seo?.maxImagePreview ?? dataSeo.maxImagePreview ?? "large",
      maxVideoPreview: dataSeo.maxVideoPreview,
      indexIfEmbedded: dataSeo.indexIfEmbedded,
      unavailableAfter: dataSeo.unavailableAfter,
      path,
      archiveNoindex: options.archiveNoindex,
    });
  }
  if (robots) {
    contributions.push({ kind: "meta", name: "robots", content: robots });
  }

  let canonical: string | null = null;
  const useTrailingSlash = ctx?.site?.trailingSlash !== "never";
  const normalizeSlash = (p: string) => {
    if (p === "/") return "/";
    return useTrailingSlash
      ? p.endsWith("/")
        ? p
        : `${p}/`
      : p.replace(/\/+$/, "");
  };
  if (!is404 && !isNoIndex) {
    const resolveCanonical = (value: string) => {
      try {
        return new URL(value, siteUrl).href;
      } catch {
        return value;
      }
    };
    if (page.canonical) {
      canonical = resolveCanonical(page.canonical);
    } else if (str(nativeSeo.canonical)) {
      canonical = resolveCanonical(str(nativeSeo.canonical));
    } else if (contentCanonical) {
      canonical = resolveCanonical(contentCanonical);
    } else if (pageNum > 1) {
      canonical = `${siteUrl}${normalizeSlash(buildPagedPath(path, pageNum))}`;
    } else if (/\/page\/1\/?$/.test(path)) {
      canonical = `${siteUrl}${normalizeSlash(stripPageParam(path))}`;
    } else {
      canonical = `${siteUrl}${normalizeSlash(path)}`;
    }
    contributions.push({ kind: "link", rel: "canonical", href: canonical });
  }

  if (ctx && !is404) {
    try {
      const {
        isI18nEnabled,
        getTranslations,
        getCollectionInfo,
        getI18nConfig,
      } = await import("emdash");
      if (isI18nEnabled?.() && page.content?.id && page.content?.collection) {
        const transResult = await getTranslations(
          page.content.collection,
          page.content.id,
        );
        const cfg = getI18nConfig?.();
        const colInfo = await getCollectionInfo?.(page.content.collection);

        if (
          transResult &&
          transResult.translations &&
          transResult.translations.length >= 2 &&
          colInfo?.urlPattern
        ) {
          const entries: HreflangEntry[] = [];
          for (const t of transResult.translations) {
            if (t.status === "published" && t.slug) {
              const itemPath = colInfo.urlPattern.replace("{slug}", t.slug);
              const langPrefix =
                t.locale === cfg?.defaultLocale && !cfg?.prefixDefaultLocale
                  ? ""
                  : `/${t.locale}`;
              entries.push({
                locale: t.locale,
                url: `${siteUrl}${langPrefix}${itemPath}`,
              });
            }
          }

          const alternates = buildAlternateLinks(
            entries,
            cfg?.defaultLocale || "en",
          );
          for (const a of alternates) {
            contributions.push({
              kind: "link",
              rel: "alternate",
              hreflang: a.hreflang,
              href: a.href,
              key: `hreflang:${a.hreflang}`,
            });
            if (a.hreflang !== "x-default") {
              contributions.push({
                kind: "property",
                property: "og:locale:alternate",
                content: normalizeOgLocale(a.hreflang),
              });
            }
          }
        }
      }
    } catch {
      // Ignore if i18n modules are not active
    }
  }

  const taxonomy = extractTaxonomyTerms(page.content?.data);
  const category =
    taxonomy.articleSection || (contentData.category as string | undefined);
  const keywords = taxonomy.keywords?.length
    ? taxonomy.keywords
    : dataSeo?.focusKeywords || [];
  const toAuthor = (v: unknown): AuthorProfile | undefined =>
    typeof v === "string" ? { name: v } : (v as AuthorProfile | undefined);
  const author =
    toAuthor(page.seo?.author) ||
    toAuthor(dataSeo.author) ||
    (page.articleMeta?.author ? { name: page.articleMeta.author } : undefined);
  const reviewedBy =
    toAuthor(page.seo?.reviewedBy) || toAuthor(dataSeo.reviewedBy);
  const speakableSelectors =
    page.seo?.speakableSelectors || dataSeo.speakableSelectors;
  const howToSteps = page.seo?.howToSteps || dataSeo.howToSteps;
  const faqs =
    page.seo?.faqs ||
    dataSeo.faqs ||
    (contentData.faqs as EntrySeoMetadata["faqs"]) ||
    [];
  const toc =
    page.seo?.toc ||
    (contentData.toc as Array<{ id: string; text: string; level: 2 | 3 }>) ||
    [];
  const breadcrumbs =
    page.seo?.breadcrumbs ||
    page.breadcrumbs ||
    (contentData.breadcrumbs as Array<{
      name: string;
      url?: string;
      item?: string;
    }>) ||
    generateAutoBreadcrumbs(path, siteUrl, ogTitle || fullTitle, category);

  const resolvedImage =
    str(nativeSeo.ogImage) ||
    contentImage ||
    page.image ||
    dataSeo.ogImage ||
    options.defaultOgImage ||
    (options.enableDynamicOgFallback && !is404
      ? `${siteUrl}/_emdash/api/seo/v1/og-card.svg?title=${encodeURIComponent(ogTitle || fullTitle)}&category=${encodeURIComponent(String(category || "Insights"))}`
      : undefined);

  contributions.push(
    ...buildSocialContributions({
      siteName,
      locale,
      is404,
      fullTitle,
      ogTitle,
      description,
      canonical,
      resolvedImage,
      pageKind: page.kind,
      rawOgType: page.seo?.ogType || dataSeo?.ogType,
      category,
      keywords,
      author,
      articleMeta: page.articleMeta,
      options,
    }),
  );

  if (!is404 && canonical) {
    const schema = buildConnectedSchemaGraph({
      siteUrl,
      siteName,
      canonicalUrl: canonical,
      title: fullTitle,
      description,
      imageUrl: resolvedImage,
      datePublished: page.articleMeta?.publishedTime,
      dateModified: page.articleMeta?.modifiedTime,
      authorName: author?.name || page.articleMeta?.author || "Editorial Team",
      author,
      reviewedBy,
      speakableSelectors,
      howToSteps,
      breadcrumbs,
      pathname: path,
      category,
      toc,
      seo: {
        focusKeywords: [],
        noFollow: false,
        ...dataSeo,
        ...(contentTitle
          ? { metaTitle: contentTitle, ogTitle: contentTitle }
          : {}),
        ...(contentDescription
          ? { metaDescription: contentDescription, ogDescription: contentDescription }
          : {}),
        ...(contentImage ? { ogImage: contentImage } : {}),
        ...(contentCanonical ? { canonicalUrl: contentCanonical } : {}),
        ...(page.seo as Partial<EntrySeoMetadata> | undefined),
        noIndex: isNoIndex,
      },
      business: options.business,
      faqs,
      publishingPrinciples: options.publishingPrinciples,
      copyrightYear: options.copyrightYear,
      licenseUrl: options.licenseUrl,
      blogUrl: options.blogUrl,
      blogName: options.blogName,
      navigationItems: options.navigationItems,
      keywords,
      detectedEntities: dataSeo.detectedEntities,
      wordCount: dataSeo.wordCount,
      readingTimeMinutes: dataSeo.readingTimeMinutes,
      citations: dataSeo.citations,
      articleSection: taxonomy.articleSection || category,
      customGraphNodes:
        (contentData.customGraphNodes as Record<string, unknown>[]) || [],
    });

    contributions.push({ kind: "jsonld", id: "primary", graph: schema });
  }

  if (options.nlwebEndpoint && !is404) {
    contributions.push({
      kind: "link",
      rel: "nlweb",
      href: options.nlwebEndpoint,
    });
  }
  if (options.enableLlmsTxt !== false && !is404) {
    contributions.push({
      kind: "link",
      rel: "alternate",
      href: `${siteUrl}/llms.txt`,
    });
  }

  return contributions;
}
