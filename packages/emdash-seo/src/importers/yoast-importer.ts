import type { EntrySeoMetadata } from "../types.js";

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function isTruthyFlag(value: unknown): boolean {
  return value === "1" || value === 1 || value === true;
}

export function parseYoastMeta(
  rawMeta: Record<string, unknown>,
): EntrySeoMetadata {
  const metaTitle = asOptionalString(rawMeta["_yoast_wpseo_title"]);
  const metaDescription = asOptionalString(rawMeta["_yoast_wpseo_metadesc"]);
  const focusKeyword = asOptionalString(rawMeta["_yoast_wpseo_focuskw"]) || "";
  const canonicalUrl = asOptionalString(rawMeta["_yoast_wpseo_canonical"]);

  const noIndex =
    isTruthyFlag(rawMeta["_yoast_wpseo_meta-robots-noindex"]) ||
    isTruthyFlag(rawMeta["_yoast_wpseo_meta_robots_noindex"]);

  const noFollow =
    isTruthyFlag(rawMeta["_yoast_wpseo_meta-robots-nofollow"]) ||
    isTruthyFlag(rawMeta["_yoast_wpseo_meta_robots_nofollow"]);

  const ogTitle =
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph_title"]);
  const ogDescription =
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph_description"]);
  const ogImage =
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-image"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph_image"]);

  const twitterTitle =
    asOptionalString(rawMeta["_yoast_wpseo_twitter-title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter_title"]);
  const twitterDescription =
    asOptionalString(rawMeta["_yoast_wpseo_twitter-description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter_description"]);
  const twitterImage =
    asOptionalString(rawMeta["_yoast_wpseo_twitter-image"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter_image"]);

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
    cornerstone:
      isTruthyFlag(rawMeta["_yoast_wpseo_is_cornerstone"]) || undefined,
  };
}
