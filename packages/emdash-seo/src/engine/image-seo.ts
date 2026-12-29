/**
 * Rank Math PRO Image SEO & Core Web Vitals (LCP / CLS) Optimizer.
 * - Generates clean, human-readable alt text from image filenames (stripping hashes/dimensions)
 * - Audits <img> tags for missing alt, missing width/height (CLS), missing decoding="async",
 *   and hero LCP fetchpriority="high" vs below-the-fold loading="lazy".
 */

export interface ImageSeoIssue {
  src: string;
  severity: "error" | "warning" | "info";
  code:
    | "missing_alt"
    | "missing_dimensions"
    | "hero_lazy_lcp"
    | "missing_lazy"
    | "missing_decoding";
  message: string;
  suggestedAlt?: string;
}

export interface ImageSeoAuditReport {
  totalImages: number;
  score: number;
  issues: ImageSeoIssue[];
}

/**
 * Convert an image URL or filename into a clean, human-readable alt text.
 * Strips CDN query params, file extensions, resolution suffixes (`-1200x630`, `@2x`),
 * and content hashes (`-8f3a9c12`).
 */
export function filenameToAlt(
  src: string,
  fallbackTitle?: string,
  focusKeyword?: string,
): string {
  const cleanPath = src.split("?")[0].split("#")[0];
  const file = cleanPath.split("/").pop() || "";
  const stem = file
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/@[23]x$/i, "")
    .replace(/[-_]\d{2,4}x\d{2,4}$/i, "")
    .replace(/[-_][a-f0-9]{6,16}$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Reject generic camera/placeholder names like IMG_1234 or DSC0092
  const isGeneric =
    !stem ||
    /^(img|dsc|pxl|screenshot|photo|image|untitled|banner)\s*\d*$/i.test(stem);

  if (isGeneric) {
    if (focusKeyword && fallbackTitle) {
      return `${fallbackTitle} - ${focusKeyword}`.slice(0, 125);
    }
    return (fallbackTitle || focusKeyword || "Illustration").slice(0, 125);
  }

  const titled = stem.replace(/\b\w/g, (c) => c.toUpperCase());
  if (
    focusKeyword &&
    !titled.toLowerCase().includes(focusKeyword.toLowerCase()) &&
    titled.length + focusKeyword.length + 3 <= 125
  ) {
    return `${titled} (${focusKeyword})`;
  }
  return titled.slice(0, 125);
}

/**
 * Audit HTML <img> tags for Image SEO + Core Web Vitals (LCP & CLS) best practices.
 */
export function auditImageSeoAndCwv(
  html: string,
  opts: { title?: string; focusKeyword?: string } = {},
): ImageSeoAuditReport {
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  if (imgs.length === 0) {
    return { totalImages: 0, score: 100, issues: [] };
  }

  const issues: ImageSeoIssue[] = [];
  let penalties = 0;

  imgs.forEach((tag, idx) => {
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    const src = srcMatch ? srcMatch[1].trim() : "";
    const altMatch = tag.match(/\balt=["']([^"']*)["']/i);
    const alt = altMatch ? altMatch[1].trim() : "";
    const hasWidth = /\bwidth=["']?\d+/i.test(tag);
    const hasHeight = /\bheight=["']?\d+/i.test(tag);
    const isLazy = /\bloading=["']lazy["']/i.test(tag);
    const hasDecoding = /\bdecoding=["']async["']/i.test(tag);

    if (!alt) {
      penalties += 15;
      issues.push({
        src,
        severity: "error",
        code: "missing_alt",
        message: "Image is missing descriptive alt text.",
        suggestedAlt: filenameToAlt(src, opts.title, opts.focusKeyword),
      });
    }

    if (!hasWidth || !hasHeight) {
      penalties += 10;
      issues.push({
        src,
        severity: "warning",
        code: "missing_dimensions",
        message:
          "Image lacks explicit width and height attributes (risks Cumulative Layout Shift).",
      });
    }

    if (idx === 0 && isLazy) {
      penalties += 10;
      issues.push({
        src,
        severity: "warning",
        code: "hero_lazy_lcp",
        message:
          'First/hero image uses loading="lazy", which delays Largest Contentful Paint (LCP). Use fetchpriority="high" instead.',
      });
    } else if (idx > 0 && !isLazy) {
      penalties += 4;
      issues.push({
        src,
        severity: "info",
        code: "missing_lazy",
        message:
          'Below-the-fold image should include loading="lazy" to save bandwidth.',
      });
    }

    if (!hasDecoding) {
      penalties += 2;
      issues.push({
        src,
        severity: "info",
        code: "missing_decoding",
        message: 'Consider adding decoding="async" for non-blocking image decode.',
      });
    }
  });

  const score = Math.max(0, Math.min(100, Math.round(100 - penalties)));
  return { totalImages: imgs.length, score, issues };
}
