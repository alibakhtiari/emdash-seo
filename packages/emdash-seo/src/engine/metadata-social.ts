import type { SeoPluginOptions, PageMetadataContribution } from "../types.js";
import { normalizeOgLocale } from "./metadata-utils.js";

export interface BuildSocialContributionsInput {
  siteName: string;
  locale: string;
  is404: boolean;
  fullTitle: string;
  ogTitle: string;
  description: string;
  canonical: string | null;
  resolvedImage?: string;
  pageKind?: string;
  rawOgType?: string;
  category?: string;
  keywords: string[];
  author?: unknown;
  articleMeta?: {
    publishedTime?: string;
    modifiedTime?: string;
    author?: string;
  };
  options: SeoPluginOptions;
}

export function buildSocialContributions(
  input: BuildSocialContributionsInput,
): PageMetadataContribution[] {
  const {
    siteName,
    locale,
    is404,
    fullTitle,
    ogTitle,
    description,
    canonical,
    resolvedImage,
    pageKind,
    rawOgType,
    category,
    keywords,
    author,
    articleMeta,
    options,
  } = input;

  const out: PageMetadataContribution[] = [
    { kind: "property", property: "og:site_name", content: siteName },
    {
      kind: "property",
      property: "og:locale",
      content: normalizeOgLocale(locale),
    },
  ];

  if (is404) return out;

  const resolvedOgType =
    rawOgType || (pageKind === "content" ? "article" : "website");
  const ogTypeOut = resolvedOgType === "service" ? "website" : resolvedOgType;
  out.push({ kind: "property", property: "og:type", content: ogTypeOut });

  if (options.fbAppId) {
    out.push({
      kind: "property",
      property: "fb:app_id",
      content: options.fbAppId,
    });
  }
  if (ogTitle) {
    out.push({ kind: "property", property: "og:title", content: ogTitle });
  }
  if (description) {
    out.push({
      kind: "property",
      property: "og:description",
      content: description,
    });
  }
  if (canonical) {
    out.push({ kind: "property", property: "og:url", content: canonical });
  }

  const safeImage =
    resolvedImage &&
    (resolvedImage.startsWith("https://") ||
      resolvedImage.startsWith("http://") ||
      resolvedImage.startsWith("/"))
      ? resolvedImage
      : undefined;
  if (safeImage) {
    out.push(
      { kind: "property", property: "og:image", content: safeImage },
      { kind: "property", property: "og:image:width", content: "1200" },
      { kind: "property", property: "og:image:height", content: "630" },
      {
        kind: "property",
        property: "og:image:alt",
        content: ogTitle || fullTitle,
      },
    );
    if (safeImage.startsWith("https://")) {
      out.push({
        kind: "property",
        property: "og:image:secure_url",
        content: safeImage,
      });
    }
  }

  if (
    (pageKind === "content" || resolvedOgType === "article") &&
    (articleMeta || author)
  ) {
    if (articleMeta?.publishedTime) {
      out.push({
        kind: "property",
        property: "article:published_time",
        content: articleMeta.publishedTime,
      });
    }
    if (articleMeta?.modifiedTime) {
      out.push({
        kind: "property",
        property: "article:modified_time",
        content: articleMeta.modifiedTime,
      });
    }
    if (typeof articleMeta?.author === "string") {
      out.push({
        kind: "property",
        property: "article:author",
        content: articleMeta.author,
      });
    }
    if (category) {
      out.push({
        kind: "property",
        property: "article:section",
        content: category,
      });
    }
    for (const kw of keywords.slice(0, 10)) {
      out.push({ kind: "property", property: "article:tag", content: kw });
    }
  }

  out.push({
    kind: "meta",
    name: "twitter:card",
    content: safeImage ? "summary_large_image" : "summary",
  });
  if (ogTitle) {
    out.push({ kind: "meta", name: "twitter:title", content: ogTitle });
  }
  if (description) {
    out.push({
      kind: "meta",
      name: "twitter:description",
      content: description,
    });
  }
  if (safeImage) {
    out.push(
      { kind: "meta", name: "twitter:image", content: safeImage },
      {
        kind: "meta",
        name: "twitter:image:alt",
        content: ogTitle || fullTitle,
      },
    );
  }
  if (options.twitterSite) {
    out.push({
      kind: "meta",
      name: "twitter:site",
      content: options.twitterSite,
    });
  }
  if (options.twitterCreator) {
    out.push({
      kind: "meta",
      name: "twitter:creator",
      content: options.twitterCreator,
    });
  }

  return out;
}
