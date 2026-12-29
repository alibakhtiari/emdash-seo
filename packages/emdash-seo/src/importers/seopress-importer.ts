import type { EntrySeoMetadata } from "../types.js";

function isOffFlag(v: unknown): boolean {
  return v === "1" || v === 1 || v === true || v === "on" || v === "yes";
}

function splitKeywords(raw: unknown): string[] {
  if (Array.isArray(raw))
    return raw.map((k) => String(k).trim()).filter(Boolean);
  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
  }
  return [];
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export function parseSeopressMeta(
  rawMeta: Record<string, unknown>,
): EntrySeoMetadata {
  const metaTitle =
    asOptionalString(rawMeta["_seopress_titles_title"]) ||
    asOptionalString(rawMeta["_seopress_title"]) ||
    "";
  const metaDescription =
    asOptionalString(rawMeta["_seopress_titles_desc"]) ||
    asOptionalString(rawMeta["_seopress_description"]) ||
    "";
  const focusKeywords = splitKeywords(
    rawMeta["_seopress_analysis_target_kw"] || rawMeta["_seopress_target_kw"],
  );
  const canonicalUrl =
    asOptionalString(rawMeta["_seopress_titles_canonical"]) ||
    asOptionalString(rawMeta["_seopress_canonical"]) ||
    undefined;

  const noIndex =
    isOffFlag(rawMeta["_seopress_robots_index"]) ||
    isOffFlag(rawMeta["_seopress_noindex"]);
  const noFollow =
    isOffFlag(rawMeta["_seopress_robots_follow"]) ||
    isOffFlag(rawMeta["_seopress_nofollow"]);

  const ogTitle = asOptionalString(rawMeta["_seopress_social_og_title"]);
  const ogDescription = asOptionalString(rawMeta["_seopress_social_og_desc"]);
  const ogImage = asOptionalString(rawMeta["_seopress_social_og_img"]);

  const twitterTitle = asOptionalString(
    rawMeta["_seopress_social_twitter_title"],
  );
  const twitterDescription = asOptionalString(
    rawMeta["_seopress_social_twitter_desc"],
  );
  const twitterImage = asOptionalString(
    rawMeta["_seopress_social_twitter_img"],
  );

  return {
    metaTitle: metaTitle || undefined,
    metaDescription: metaDescription || undefined,
    canonicalUrl,
    focusKeywords,
    noIndex,
    noFollow,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard: "summary_large_image",
    twitterTitle,
    twitterDescription,
    twitterImage,
  };
}
