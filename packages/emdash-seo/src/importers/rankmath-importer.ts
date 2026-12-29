import type { EntrySeoMetadata, FaqItem } from "../types.js";

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export function parseRankMathMeta(
  rawMeta: Record<string, unknown>,
  postContent = "",
): EntrySeoMetadata {
  const metaTitle =
    asOptionalString(rawMeta["rank_math_title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_title"]) ||
    "";
  const metaDescription =
    asOptionalString(rawMeta["rank_math_description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_metadesc"]) ||
    "";

  // Focus keywords (comma-separated or single string or array)
  let focusKeywords: string[] = [];
  const rawKw =
    rawMeta["rank_math_focus_keyword"] || rawMeta["_yoast_wpseo_focuskw"] || "";
  if (Array.isArray(rawKw)) {
    focusKeywords = rawKw.map((k) => String(k).trim()).filter(Boolean);
  } else if (typeof rawKw === "string" && rawKw.trim()) {
    focusKeywords = rawKw
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
  }

  // Robots directives
  const rawRobots = rawMeta["rank_math_robots"] || [];
  const robotsArray: string[] = Array.isArray(rawRobots)
    ? rawRobots.map((r) => String(r).trim())
    : typeof rawRobots === "string"
      ? rawRobots.split(",").map((s) => s.trim())
      : [];

  const noIndex =
    robotsArray.includes("noindex") ||
    rawMeta["_yoast_wpseo_meta-robots-noindex"] === "1";
  const noFollow =
    robotsArray.includes("nofollow") ||
    rawMeta["_yoast_wpseo_meta-robots-nofollow"] === "1";
  const noArchive = robotsArray.includes("noarchive");
  const noSnippet = robotsArray.includes("nosnippet");

  let maxImagePreview: EntrySeoMetadata["maxImagePreview"] = "large";
  if (robotsArray.includes("max-image-preview:none")) maxImagePreview = "none";
  else if (robotsArray.includes("max-image-preview:standard"))
    maxImagePreview = "standard";

  // Canonical URL
  const canonicalUrl =
    asOptionalString(rawMeta["rank_math_canonical_url"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_canonical"]) ||
    undefined;

  // OpenGraph & Social
  const ogTitle =
    asOptionalString(rawMeta["rank_math_facebook_title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-title"]) ||
    undefined;
  const ogDescription =
    asOptionalString(rawMeta["rank_math_facebook_description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-description"]) ||
    undefined;
  const ogImage =
    asOptionalString(rawMeta["rank_math_facebook_image"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_opengraph-image"]) ||
    undefined;

  // Twitter
  const twitterTitle =
    asOptionalString(rawMeta["rank_math_twitter_title"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter-title"]) ||
    undefined;
  const twitterDescription =
    asOptionalString(rawMeta["rank_math_twitter_description"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter-description"]) ||
    undefined;
  const twitterImage =
    asOptionalString(rawMeta["rank_math_twitter_image"]) ||
    asOptionalString(rawMeta["_yoast_wpseo_twitter-image"]) ||
    undefined;

  // Schema Type
  let schemaType: EntrySeoMetadata["schemaType"] = "CleaningService";
  if (
    rawMeta["rank_math_schema_Article"] ||
    rawMeta["rank_math_schema_BlogPosting"]
  ) {
    schemaType = "Article";
  } else if (rawMeta["rank_math_schema_Service"]) {
    schemaType = "Service";
  } else if (rawMeta["rank_math_schema_LocalBusiness"]) {
    schemaType = "LocalBusiness";
  }

  // Extract FAQ items from HTML (<div id="rank-math-faq">...</div>)
  const faqs = extractFaqsFromContent(postContent);

  return {
    metaTitle: metaTitle || undefined,
    metaDescription: metaDescription || undefined,
    canonicalUrl,
    focusKeywords,
    noIndex,
    noFollow,
    noArchive,
    noSnippet,
    maxImagePreview,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard: "summary_large_image",
    twitterTitle,
    twitterDescription,
    twitterImage,
    schemaType,
    faqs: faqs.length > 0 ? faqs : undefined,
    cornerstone:
      rawMeta["rank_math_cornerstone_content"] === "on" ||
      rawMeta["rank_math_cornerstone_content"] === "1" ||
      undefined,
  };
}

/**
 * Converts Rank Math title/description variables to plugin tokens:
 * %sep%→%separator%, %sitename%→%siteName%, %title%/%excerpt%/%category% kept.
 */
export function convertRankMathVariables(template: string): string {
  return String(template || "")
    .replace(/%sep%/g, "%separator%")
    .replace(/%sitename%/g, "%siteName%")
    .replace(/%sitedesc%/g, "%excerpt%")
    .replace(/%id%/g, "")
    .replace(/%page%/g, "%page%");
}

const RANKMATH_TEMPLATE_MAP: Array<
  [string, "titleTemplates" | "descriptionTemplates", string]
> = [
  ["pt_post_title", "titleTemplates", "post"],
  ["pt_post_description", "descriptionTemplates", "post"],
  ["pt_page_title", "titleTemplates", "page"],
  ["pt_page_description", "descriptionTemplates", "page"],
  ["pt_product_title", "titleTemplates", "product"],
  ["pt_product_description", "descriptionTemplates", "product"],
  ["author_archive_title", "titleTemplates", "authorArchive"],
  ["author_archive_description", "descriptionTemplates", "authorArchive"],
  ["date_archive_title", "titleTemplates", "dateArchive"],
  ["date_archive_description", "descriptionTemplates", "dateArchive"],
  ["search_title", "titleTemplates", "search"],
  ["404_title", "titleTemplates", "404"],
  ["tax_category_title", "titleTemplates", "category"],
  ["tax_category_description", "descriptionTemplates", "category"],
  ["tax_post_tag_title", "titleTemplates", "tag"],
  ["tax_post_tag_description", "descriptionTemplates", "tag"],
];

/**
 * Maps Rank Math `rank-math-options-titles` (via emdash-export-helper.php
 * `rank_math_settings.titles`) onto plugin title/description templates.
 * Unknown/empty keys are skipped; result merges over caller defaults.
 */
export function parseRankMathTitlesOptions(titles: Record<string, unknown>): {
  titleTemplates: Record<string, string>;
  descriptionTemplates: Record<string, string>;
} {
  const titleTemplates: Record<string, string> = {};
  const descriptionTemplates: Record<string, string> = {};
  if (!titles || typeof titles !== "object")
    return { titleTemplates, descriptionTemplates };
  for (const [rmKey, group, key] of RANKMATH_TEMPLATE_MAP) {
    const raw = titles[rmKey];
    if (typeof raw === "string" && raw.trim()) {
      const converted = convertRankMathVariables(raw.trim());
      if (group === "titleTemplates") titleTemplates[key] = converted;
      else descriptionTemplates[key] = converted;
    }
  }
  return { titleTemplates, descriptionTemplates };
}

/**
 * Maps Rank Math `rank-math-options-general` and `rank-math-options-titles`
 * onto SeoPluginOptions (separator, archiveNoindex, verification codes, breadcrumbs).
 */
export function parseRankMathGeneralOptions(
  general: Record<string, unknown> = {},
  titles: Record<string, unknown> = {},
): {
  defaultSeparator?: string;
  archiveNoindex: Record<string, boolean>;
  verification: Record<string, string>;
} {
  const hasNoIndex = (val: unknown): boolean => {
    if (Array.isArray(val)) return val.includes("noindex");
    if (typeof val === "string") return val.includes("noindex");
    return false;
  };
  const archiveNoindex: Record<string, boolean> = {};
  if (titles.author_archive_robots !== undefined)
    archiveNoindex.author = hasNoIndex(titles.author_archive_robots);
  if (titles.date_archive_robots !== undefined)
    archiveNoindex.date = hasNoIndex(titles.date_archive_robots);
  if (titles.tax_category_robots !== undefined)
    archiveNoindex.category = hasNoIndex(titles.tax_category_robots);
  if (titles.tax_post_tag_robots !== undefined)
    archiveNoindex.tag = hasNoIndex(titles.tax_post_tag_robots);
  if (titles.noindex_search !== undefined)
    archiveNoindex.search =
      titles.noindex_search === "on" || titles.noindex_search === true;

  const verification: Record<string, string> = {};
  if (general.google_verify)
    verification.google = String(general.google_verify).trim();
  if (general.bing_verify)
    verification.bing = String(general.bing_verify).trim();
  if (general.yandex_verify)
    verification.yandex = String(general.yandex_verify).trim();
  if (general.pinterest_verify)
    verification.pinterest = String(general.pinterest_verify).trim();

  const rawSep =
    typeof titles.title_separator === "string"
      ? titles.title_separator.trim()
      : "";
  return {
    ...(rawSep ? { defaultSeparator: ` ${rawSep} ` } : {}),
    archiveNoindex,
    verification,
  };
}

/**
 * Extracts FAQ questions and answers from Rank Math FAQ blocks and Kadence accordions
 */
export function extractFaqsFromContent(content: string): FaqItem[] {
  const faqs: FaqItem[] = [];
  if (!content) return faqs;

  // 1. Gutenberg comment JSON attributes (<!-- wp:rank-math/faq-block {"questions":[...]} -->)
  const blockJsonRegex =
    /<!--\s*wp:rank-math\/faq-block\s+(\{[\s\S]*?\})\s*-->/gi;
  let jsonMatch: RegExpExecArray | null;
  while ((jsonMatch = blockJsonRegex.exec(content)) !== null) {
    try {
      const data = JSON.parse(jsonMatch[1]);
      if (Array.isArray(data.questions)) {
        for (const q of data.questions) {
          const question = (q.title || "").replace(/<[^>]*>?/gm, "").trim();
          const answer = (q.content || "")
            .replace(/<[^>]*>?/gm, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (
            question &&
            answer &&
            !faqs.some((f) => f.question === question)
          ) {
            faqs.push({ question, answer });
          }
        }
      }
    } catch {
      // Ignore JSON parse errors
    }
  }

  // 2. Rank Math FAQ HTML tags (<div class="rank-math-faq-item">...)
  const qRegex =
    /<h3[^>]*class=["'][^"']*rank-math-question[^"']*["'][^>]*>([\s\S]*?)<\/h3>\s*<div[^>]*class=["'][^"']*rank-math-answer[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
  let match: RegExpExecArray | null;
  while ((match = qRegex.exec(content)) !== null) {
    const question = match[1]
      .replace(/<[^>]*>?/gm, "")
      .replace(/\s+/g, " ")
      .trim();
    const answer = match[2]
      .replace(/<[^>]*>?/gm, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (question && answer && !faqs.some((f) => f.question === question)) {
      faqs.push({ question, answer });
    }
  }

  // 3. Kadence Accordion / FAQ blocks
  const kadenceRegex =
    /<div[^>]*class=["'][^"']*kt-accordion-inner-wrap[^"']*["'][^>]*>[\s\S]*?<span[^>]*class=["'][^"']*kt-blocks-accordion-title[^"']*["'][^>]*>([\s\S]*?)<\/span>[\s\S]*?<div[^>]*class=["'][^"']*kt-accordion-panel-inner[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
  let kadMatch: RegExpExecArray | null;
  while ((kadMatch = kadenceRegex.exec(content)) !== null) {
    const question = kadMatch[1]
      .replace(/<[^>]*>?/gm, "")
      .replace(/\s+/g, " ")
      .trim();
    const answer = kadMatch[2]
      .replace(/<[^>]*>?/gm, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (question && answer && !faqs.some((f) => f.question === question)) {
      faqs.push({ question, answer });
    }
  }

  return faqs;
}

/**
 * Detects whether content contains a Rank Math Table of Contents block
 */
export function detectRankMathToc(content: string): boolean {
  if (!content) return false;
  return (
    content.includes("wp:rank-math/toc-block") ||
    content.includes("rank-math-toc") ||
    content.includes("wp-block-rank-math-toc-block")
  );
}

/**
 * Removes raw static Rank Math TOC block HTML from post content
 * so Astro's dynamic, accessible <TableOfContents /> component can render it.
 */
export function stripRankMathTocBlock(content: string): string {
  if (!content) return content;
  return content
    .replace(
      /<!--\s*wp:rank-math\/toc-block[\s\S]*?-->([\s\S]*?<!--\s*\/wp:rank-math\/toc-block\s*-->)?/gi,
      "",
    )
    .replace(
      /<div[^>]*id=["']rank-math-toc["'][^>]*>[\s\S]*?<\/div>\s*(<\/div>)?/gi,
      "",
    )
    .trim();
}
