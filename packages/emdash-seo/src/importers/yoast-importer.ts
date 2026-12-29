import type { EntrySeoMetadata } from "../types.js";

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export function parseYoastMeta(
  rawMeta: Record<string, unknown>,
): EntrySeoMetadata {
  const metaTitle = asOptionalString(rawMeta["_yoast_wpseo_title"]);
  const metaDescription = asOptionalString(rawMeta["_yoast_wpseo_metadesc"]);
  const focusKeyword = asOptionalString(rawMeta["_yoast_wpseo_focuskw"]) || "";
  const canonicalUrl = asOptionalString(rawMeta["_yoast_wpseo_canonical"]);

  const noIndex =
    rawMeta["_yoast_wpseo_meta-robots-noindex"] === "1" ||
    rawMeta["_yoast_wpseo_meta-robots-noindex"] === 1 ||
    rawMeta["_yoast_wpseo_meta_robots_noindex"] === "1" ||
    rawMeta["_yoast_wpseo_meta_robots_noindex"] === 1;

  const noFollow =
    rawMeta["_yoast_wpseo_meta-robots-nofollow"] === "1" ||
    rawMeta["_yoast_wpseo_meta-robots-nofollow"] === 1 ||
    rawMeta["_yoast_wpseo_meta_robots_nofollow"] === "1" ||
    rawMeta["_yoast_wpseo_meta_robots_nofollow"] === 1;

  const ogTitle =
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph_title"]) ||
    undefined;
  const ogDescription =
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph_description"]) ||
    undefined;
  const ogImage =
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-image"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph_image"]) ||
    undefined;

  const twitterTitle =
    asOptionalString(rawMeta["_yoast_wpseo_twitter-title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter_title"]) ||
    undefined;
  const twitterDescription =
    asOptionalString(rawMeta["_yoast_wpseo_twitter-description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter_description"]) ||
    undefined;
  const twitterImage =
    asOptionalString(rawMeta["_yoast_wpseo_twitter-image"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter_image"]) ||
    undefined;

  return {
    metaTitle,
    metaDescription,
    canonicalUrl,
    focusKeywords: focusKeyword ? [focusKeyword.trim()] : [],
    noIndex,
    noFollow,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard: "summary_large_image",
    twitterTitle,
    twitterDescription,
    twitterImage,
    schemaType: "CleaningService",
    cornerstone:
      rawMeta["_yoast_wpseo_is_cornerstone"] === "1" ||
      rawMeta["_yoast_wpseo_is_cornerstone"] === 1 ||
      undefined,
  };
}
