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

export function parseAioseoMeta(
  rawMeta: Record<string, unknown>,
): EntrySeoMetadata {
  const metaTitle = asOptionalString(rawMeta["_aioseo_title"]);
  const metaDescription = asOptionalString(rawMeta["_aioseo_description"]);
  const focusKeywords = splitKeywords(rawMeta["_aioseo_keywords"]);
  const canonicalUrl =
    asOptionalString(rawMeta["_aioseo_canonical_url"]) || undefined;

  const noIndex =
    isOffFlag(rawMeta["_aioseo_robots_noindex"]) ||
    isOffFlag(rawMeta["_aioseo_noindex"]);
  const noFollow =
    isOffFlag(rawMeta["_aioseo_robots_nofollow"]) ||
    isOffFlag(rawMeta["_aioseo_nofollow"]);

  const ogTitle = asOptionalString(rawMeta["_aioseo_og_title"]);
  const ogDescription = asOptionalString(rawMeta["_aioseo_og_description"]);
  const ogImage =
    asOptionalString(rawMeta["_aioseo_og_image_url"]) ||
    asOptionalString(rawMeta["_aioseo_og_image"]);

  const twitterTitle = asOptionalString(rawMeta["_aioseo_twitter_title"]);
  const twitterDescription = asOptionalString(
    rawMeta["_aioseo_twitter_description"],
  );
  const twitterImage =
    asOptionalString(rawMeta["_aioseo_twitter_image_url"]) ||
    asOptionalString(rawMeta["_aioseo_twitter_image"]);

  return {
    metaTitle,
    metaDescription,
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
