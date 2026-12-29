/**
 * The SEO Framework (TSF / autodescription) WordPress Metadata Importer
 * Completes 5-engine WordPress SEO migration support alongside Rank Math, Yoast, AIOSEO, and SEOPress.
 */

import type { EntrySeoMetadata } from "../types.js";

export function parseTsfMeta(
  rawMeta: Record<string, unknown>,
): EntrySeoMetadata {
  const metaTitle = rawMeta["_genesis_title"] || "";
  const metaDescription = rawMeta["_genesis_description"] || "";
  const canonicalUrl = rawMeta["_genesis_canonical_uri"] || undefined;

  const isTruthyFlag = (v: unknown): boolean =>
    v === "1" || v === 1 || v === true || v === "yes";

  const noIndex = isTruthyFlag(rawMeta["_genesis_noindex"]);
  const noFollow = isTruthyFlag(rawMeta["_genesis_nofollow"]);
  const noArchive = isTruthyFlag(rawMeta["_genesis_noarchive"]);

  const ogTitle = rawMeta["_open_graph_title"] || undefined;
  const ogDescription = rawMeta["_open_graph_description"] || undefined;
  const ogImage = rawMeta["_social_image_url"] || undefined;

  const twitterTitle = rawMeta["_twitter_title"] || undefined;
  const twitterDescription = rawMeta["_twitter_description"] || undefined;

  const primaryKwRaw =
    rawMeta["_tsf_extension_focus_kw"] || rawMeta["tsf_focus_kw"] || "";
  const focusKeywords =
    typeof primaryKwRaw === "string" && primaryKwRaw.trim()
      ? primaryKwRaw
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean)
      : [];

  return {
    metaTitle: metaTitle ? String(metaTitle).trim() : undefined,
    metaDescription: metaDescription
      ? String(metaDescription).trim()
      : undefined,
    canonicalUrl: canonicalUrl ? String(canonicalUrl).trim() : undefined,
    focusKeywords,
    noIndex,
    noFollow,
    ...(noArchive ? { noArchive: true } : {}),
    ogTitle: ogTitle ? String(ogTitle).trim() : undefined,
    ogDescription: ogDescription ? String(ogDescription).trim() : undefined,
    ogImage: ogImage ? String(ogImage).trim() : undefined,
    twitterCard: "summary_large_image",
    twitterTitle: twitterTitle ? String(twitterTitle).trim() : undefined,
    twitterDescription: twitterDescription
      ? String(twitterDescription).trim()
      : undefined,
    twitterImage: ogImage ? String(ogImage).trim() : undefined,
  };
}
