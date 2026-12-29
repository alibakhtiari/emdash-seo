/**
 * Metadata hygiene and Open Graph normalization utilities.
 * Handles Facebook locale validation, suffix-free og:title, snippet directives, and 404 hygiene.
 */

const FIX_LOCALES: Record<string, string> = {
  ca: "ca_ES",
  en: "en_GB",
  el: "el_GR",
  et: "et_EE",
  ja: "ja_JP",
  sq: "sq_AL",
  uk: "uk_UA",
  vi: "vi_VN",
  zh: "zh_CN",
  fa: "fa_IR",
  ar: "ar_AR",
  da: "da_DK",
  de: "de_DE",
  es: "es_ES",
  fi: "fi_FI",
  fr: "fr_FR",
  he: "he_IL",
  hi: "hi_IN",
  it: "it_IT",
  ko: "ko_KR",
  nl: "nl_NL",
  no: "nb_NO",
  pl: "pl_PL",
  pt: "pt_PT",
  ru: "ru_RU",
  sv: "sv_SE",
  tr: "tr_TR",
};

const VALID_LOCALES = new Set([
  "af_ZA",
  "ar_AR",
  "bg_BG",
  "bn_IN",
  "bs_BA",
  "ca_ES",
  "cs_CZ",
  "cy_GB",
  "da_DK",
  "de_DE",
  "el_GR",
  "en_GB",
  "en_PI",
  "en_UD",
  "en_US",
  "es_ES",
  "es_LA",
  "es_MX",
  "et_EE",
  "eu_ES",
  "fa_IR",
  "fi_FI",
  "fo_FO",
  "fr_CA",
  "fr_FR",
  "fy_NL",
  "ga_IE",
  "gl_ES",
  "he_IL",
  "hi_IN",
  "hr_HR",
  "hu_HU",
  "hy_AM",
  "id_ID",
  "is_IS",
  "it_IT",
  "ja_JP",
  "ka_GE",
  "km_KH",
  "ko_KR",
  "ku_TR",
  "la_VA",
  "lt_LT",
  "lv_LV",
  "mk_MK",
  "ml_IN",
  "ms_MY",
  "nb_NO",
  "nl_BE",
  "nl_NL",
  "nn_NO",
  "pa_IN",
  "pl_PL",
  "pt_BR",
  "pt_PT",
  "ro_RO",
  "ru_RU",
  "sk_SK",
  "sl_SI",
  "sq_AL",
  "sr_RS",
  "sv_SE",
  "sw_KE",
  "ta_IN",
  "te_IN",
  "th_TH",
  "tr_TR",
  "uk_UA",
  "ur_PK",
  "vi_VN",
  "zh_CN",
  "zh_HK",
  "zh_TW",
]);

/**
 * Convert arbitrary language or locale strings to standard Facebook Open Graph locale format.
 * E.g. "en" -> "en_US", "en-gb" -> "en_GB", "fr-ca" -> "fr_CA".
 */
export function normalizeOgLocale(locale?: string): string {
  if (!locale) return "en_GB";

  const clean = locale.trim().toLowerCase();
  if (FIX_LOCALES[clean]) return FIX_LOCALES[clean];

  // Convert hyphens to underscores
  let normalized = clean.replace("-", "_");
  if (normalized.length === 2) {
    normalized = normalized.toLowerCase() + "_" + normalized.toUpperCase();
  }

  // Exact match in valid locales
  for (const valid of VALID_LOCALES) {
    if (valid.toLowerCase() === normalized.toLowerCase()) {
      return valid;
    }
  }

  // Check language prefix (e.g. "en-us" -> "en_US")
  const lang = clean.slice(0, 2);
  if (FIX_LOCALES[lang]) return FIX_LOCALES[lang];

  return "en_GB";
}

/**
 * Remove duplicate site name suffix from og:title as per OpenGraph specification.
 * og:title should only contain the page title; og:site_name contains the brand.
 */
export function cleanOgTitle(
  title: string,
  siteName?: string,
  separator?: string,
): string {
  if (!title) return siteName || "";
  if (!siteName) return title;

  let cleaned = title.trim();

  // Strip separator + siteName (e.g. "My Page | ACME" or "My Page — ACME")
  const separators = separator
    ? [separator, " | ", " — ", " - ", " · "]
    : [" | ", " — ", " - ", " · "];
  for (const sep of separators) {
    const suffix = `${sep}${siteName}`.toLowerCase();
    if (cleaned.toLowerCase().endsWith(suffix)) {
      cleaned = cleaned.slice(0, cleaned.length - suffix.length).trim();
      break;
    }
  }

  // Also check if ends with bare siteName
  if (
    cleaned.toLowerCase().endsWith(siteName.toLowerCase()) &&
    cleaned.length > siteName.length
  ) {
    cleaned = cleaned.slice(0, cleaned.length - siteName.length).trim();
    cleaned = cleaned.replace(/[\s|—\-·]+$/, "").trim();
  }

  return cleaned || siteName;
}

export interface RobotsOptions {
  noIndex?: boolean;
  noFollow?: boolean;
  noArchive?: boolean;
  noSnippet?: boolean;
  maxSnippet?: number | string;
  noImageIndex?: boolean;
  noTranslate?: boolean;
  maxImagePreview?: "none" | "standard" | "large";
  maxVideoPreview?: number | string;
  indexIfEmbedded?: boolean;
  unavailableAfter?: string;
  path?: string;
  archiveNoindex?: {
    author?: boolean;
    date?: boolean;
    category?: boolean;
    tag?: boolean;
    search?: boolean;
    paginated?: boolean;
  };
}

/**
 * Generate standard compliant robots directive.
 * - Suppressed (returns null) on 404 pages (best practice)
 * - Automatically applies noindex on search pages
 * - Honors per-archive noindex toggles via archiveNoindex
 * - Includes max-snippet, max-video-preview, indexifembedded, unavailable_after, noimageindex, notranslate
 */
export function generateRobotsDirective(options: RobotsOptions): string | null {
  const {
    noIndex = false,
    noFollow = false,
    noArchive = false,
    noSnippet = false,
    maxSnippet,
    noImageIndex = false,
    noTranslate = false,
    maxImagePreview = "large",
    maxVideoPreview,
    indexIfEmbedded = false,
    unavailableAfter,
    path = "",
    archiveNoindex,
  } = options;

  // 404 pages should omit robots directives
  if (path === "/404" || path.endsWith("/404") || path.endsWith("/404/")) {
    return null;
  }

  const isSearch =
    path === "/search" ||
    path.startsWith("/search/") ||
    path.startsWith("/search?");
  const isAuthor = path.startsWith("/author/") || path.includes("/author/");
  const isDate = /\/\d{4}\//.test(path) || path.includes("/date/");
  const isCategory =
    path.startsWith("/category/") || path.startsWith("/categories/");
  const isTag = path.startsWith("/tag/") || path.startsWith("/tags/");
  const isPaginated = /\/page\/\d+/.test(path) || /[?&]paged=\d+/.test(path);

  const archiveHit =
    (isAuthor && archiveNoindex?.author) ||
    (isDate && archiveNoindex?.date) ||
    (isCategory && archiveNoindex?.category) ||
    (isTag && archiveNoindex?.tag) ||
    (isPaginated && archiveNoindex?.paginated);

  const searchNoindex = archiveNoindex?.search === false ? false : isSearch;
  const shouldNoIndex = noIndex || searchNoindex || Boolean(archiveHit);

  const directives: string[] = [];

  if (shouldNoIndex) {
    directives.push("noindex");
    directives.push(noFollow ? "nofollow" : "follow");
    if (indexIfEmbedded) directives.push("indexifembedded");
  } else {
    directives.push("index");
    directives.push(noFollow ? "nofollow" : "follow");
  }

  if (noArchive) directives.push("noarchive");
  const videoPreviewVal =
    maxVideoPreview !== undefined ? String(maxVideoPreview) : "-1";
  if (noSnippet) {
    directives.push("nosnippet");
  } else if (maxSnippet !== undefined) {
    directives.push(`max-snippet:${maxSnippet}`);
    directives.push(`max-image-preview:${maxImagePreview}`);
    directives.push(`max-video-preview:${videoPreviewVal}`);
  } else {
    directives.push("max-snippet:-1");
    directives.push(`max-image-preview:${maxImagePreview}`);
    directives.push(`max-video-preview:${videoPreviewVal}`);
  }
  if (noImageIndex) directives.push("noimageindex");
  if (noTranslate) directives.push("notranslate");
  if (unavailableAfter && unavailableAfter.trim()) {
    directives.push(`unavailable_after:${unavailableAfter.trim()}`);
  }

  return directives.join(", ");
}

export interface ExtractedTaxonomy {
  keywords: string[];
  articleSection?: string;
}

/**
 * Auto-extract taxonomy terms (categories and tags) from EmDash native content entry.
 */
export function extractTaxonomyTerms(entryData: unknown): ExtractedTaxonomy {
  const result: ExtractedTaxonomy = { keywords: [] };
  if (!entryData || typeof entryData !== "object") return result;

  const data = entryData as {
    terms?: Record<string, Array<{ name?: string }>>;
    category?: string | { name?: string };
  };
  const termsMap = data.terms;
  if (!termsMap || typeof termsMap !== "object") {
    if (data.category) {
      result.articleSection =
        typeof data.category === "string" ? data.category : data.category.name;
    }
    return result;
  }

  // Find category key for articleSection
  const categoryKey = Object.keys(termsMap).find((k) => /^categor/i.test(k));

  // Keywords come from tags only; category terms are excluded to keep
  // articleSection distinct from keywords.
  const tagKeys = Object.keys(termsMap).filter((k) =>
    /^(post_?tag|tags?)/i.test(k),
  );
  const keywordTerms =
    tagKeys.length > 0
      ? tagKeys.flatMap((k) => termsMap[k])
      : Object.entries(termsMap)
          .filter(([k]) => k !== categoryKey)
          .flatMap(([, v]) => v);
  result.keywords = keywordTerms
    .map((t) => t?.name)
    .filter(
      (name): name is string => typeof name === "string" && name.length > 0,
    );

  if (categoryKey && termsMap[categoryKey]?.[0]?.name) {
    result.articleSection = termsMap[categoryKey][0].name;
  } else if (data.category) {
    result.articleSection =
      typeof data.category === "string" ? data.category : data.category.name;
  }

  return result;
}

/**
 * Pick a per-type SEO template with defaultTemplate fallback.
 * Archive subtypes (authorArchive/dateArchive/paginated) fall back to the
 * generic `archive` key before the global default.
 */
export function pickTemplate(
  templates: Partial<Record<string, string>> | undefined,
  key: string,
  fallback?: string,
): string | undefined {
  const direct = templates?.[key];
  if (typeof direct === "string" && direct.length > 0) return direct;
  if (key === "authorArchive" || key === "dateArchive" || key === "paginated") {
    const generic = templates?.["archive"];
    if (typeof generic === "string" && generic.length > 0) return generic;
  }
  return fallback;
}

/**
 * Derive a SeoTemplateKey from collection slug and/or URL path.
 */
export function templateKeyFor(
  collection?: string,
  path = "",
  is404 = false,
): string {
  if (
    is404 ||
    path === "/404" ||
    path.endsWith("/404") ||
    path.endsWith("/404/")
  )
    return "404";
  if (/\/page\/\d+/.test(path) || /[?&](paged|page)=\d+/.test(path))
    return "paginated";
  if (
    path === "/search" ||
    path.startsWith("/search/") ||
    path.startsWith("/search?") ||
    path.includes("/search?")
  )
    return "search";
  if (path.startsWith("/categor")) return "category";
  if (path.startsWith("/tag")) return "tag";
  if (path.includes("/author/")) return "authorArchive";
  if (/\/\d{4}\//.test(path) || path.includes("/date/")) return "dateArchive";
  const c = (collection || "").toLowerCase();
  if (
    c === "posts" ||
    c === "post" ||
    c === "blog" ||
    c === "articles" ||
    c === "article"
  )
    return "post";
  if (c === "pages" || c === "page") return "page";
  if (c === "products" || c === "product") return "product";
  if (c === "categories" || c === "category") return "category";
  if (c === "tags" || c === "tag") return "tag";
  return c || "post";
}

/** Parse archive page number from /page/N or ?paged=N (?page=N); defaults to 1. */
export function getPagedNumber(path: string): number {
  const seg = path.match(/\/page\/(\d+)/);
  if (seg) {
    const n = parseInt(seg[1], 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }
  const q = path.match(/[?&](?:paged|page)=(\d+)/);
  if (q) {
    const n = parseInt(q[1], 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }
  return 1;
}

/** Strip /page/N (and query/fragment) from a path, normalizing trailing slash. */
export function stripPageParam(path: string): string {
  const bare = path.split(/[?#]/)[0].replace(/\/page\/\d+\/?$/, "");
  if (!bare || bare === "") return "/";
  return bare.endsWith("/") ? bare : `${bare}/`;
}

/** Build a paginated archive path from a base path (page 1 returns the base). */
export function buildPagedPath(basePath: string, page: number): string {
  const root = stripPageParam(basePath);
  if (page <= 1) return root;
  return `${root.replace(/\/+$/, "")}/page/${Math.floor(page)}/`;
}
