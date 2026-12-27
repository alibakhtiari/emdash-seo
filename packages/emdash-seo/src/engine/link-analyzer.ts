import type { LinkGraphEntry } from "../types.js";

export interface ExtractedLink {
  targetUrl: string;
  anchorText: string;
  isExternal: boolean;
}

/**
 * Extracts links and anchor text from HTML/content strings
 */
export function extractLinksFromContent(
  content: string,
  siteOrigin: string,
): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  const linkRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(content)) !== null) {
    const rawHref = match[1].trim();
    const anchorHtml = match[2].trim();
    const anchorText = anchorHtml
      .replace(/<[^>]*>?/gm, "")
      .replace(/\s+/g, " ")
      .trim();

    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:")
    ) {
      continue;
    }

    let isExternal = false;
    if (rawHref.startsWith("http://") || rawHref.startsWith("https://")) {
      try {
        const u = new URL(rawHref);
        const origin = new URL(siteOrigin).origin;
        isExternal = u.origin !== origin;
      } catch {
        isExternal = true;
      }
    }

    links.push({
      targetUrl: rawHref,
      anchorText,
      isExternal,
    });
  }

  return links;
}

export interface SuggestLinkTarget {
  id: string;
  collection: string;
  title: string;
  slug: string;
  focusKeywords: string[];
}

export interface LinkOpportunity {
  targetId: string;
  targetTitle: string;
  targetSlug: string;
  matchedKeyword: string;
  snippet: string;
}

/**
 * Identifies high-relevance internal linking opportunities by matching draft text
 * against target entries' focus keywords and titles.
 */
export function findInternalLinkOpportunities(
  content: string,
  currentEntryId: string,
  candidates: SuggestLinkTarget[],
): LinkOpportunity[] {
  const opportunities: LinkOpportunity[] = [];
  const cleanContent = content.replace(/<[^>]*>?/gm, " ");

  const linked = new Set<string>();
  const collectHref = (raw: string): void => {
    let href = raw.trim().split("#")[0].split("?")[0].trim();
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    )
      return;
    try {
      if (href.includes("://")) href = new URL(href).pathname;
    } catch {
      return;
    }
    if (!href.startsWith("/")) return;
    linked.add(href.replace(/^\/+|\/+$/g, "").toLowerCase());
  };
  const htmlHrefRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>/gi;
  let hrefMatch: RegExpExecArray | null;
  while ((hrefMatch = htmlHrefRegex.exec(content)) !== null)
    collectHref(hrefMatch[1]);
  const mdLinkRegex = /\[[^\]]*\]\(([^)]+)\)/g;
  while ((hrefMatch = mdLinkRegex.exec(content)) !== null)
    collectHref(hrefMatch[1]);

  for (const candidate of candidates) {
    if (candidate.id === currentEntryId) continue;
    if (linked.has(candidate.slug.replace(/^\/+|\/+$/g, "").toLowerCase()))
      continue;

    const searchTerms = [
      candidate.title,
      ...(candidate.focusKeywords || []),
    ].filter(Boolean);

    for (const term of searchTerms) {
      const trimmed = term.trim();
      if (trimmed.length < 3) continue;

      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`([^.!?\\n]*?\\b${escaped}\\b[^.!?\\n]*)`, "i");
      const match = cleanContent.match(regex);

      if (match && match[1]) {
        opportunities.push({
          targetId: candidate.id,
          targetTitle: candidate.title,
          targetSlug: candidate.slug,
          matchedKeyword: trimmed,
          snippet: match[1].trim(),
        });
        break;
      }
    }
  }

  return opportunities;
}

/**
 * Detects orphan pages (published entries with zero inbound links)
 */
export function detectOrphanPages(
  allEntries: { id: string; slug: string; title: string }[],
  linkGraph: LinkGraphEntry[],
): { id: string; slug: string; title: string }[] {
  const inboundCount = new Map<string, number>();

  for (const link of linkGraph) {
    if (link.targetId) {
      inboundCount.set(
        link.targetId,
        (inboundCount.get(link.targetId) || 0) + 1,
      );
    }
  }

  return allEntries.filter((entry) => (inboundCount.get(entry.id) || 0) === 0);
}

export interface LinkQualityAuditResult {
  totalLinks: number;
  internalLinks: number;
  externalLinks: number;
  genericAnchors: Array<{ href: string; anchorText: string }>;
  affiliateMissingSponsoredRel: string[];
  blankTargetMissingNoopener: string[];
}

const GENERIC_LINK_ANCHORS = new Set([
  "click here",
  "read more",
  "learn more",
  "here",
  "this link",
  "more info",
  "link",
]);

const AFFILIATE_URL_HINTS =
  /(?:[?&](?:ref|aff|affiliate|tag|partner)=|amzn\.to\/|shareasale\.com|impact\.com)/i;

/**
 * Best-of-WordPress Link Quality Auditor:
 * Flags generic non-descriptive anchors, affiliate URLs missing rel="sponsored",
 * and target="_blank" external links missing rel="noopener".
 */
export function auditLinkAnchorQuality(
  content: string,
  siteOrigin: string,
): LinkQualityAuditResult {
  const genericAnchors: Array<{ href: string; anchorText: string }> = [];
  const affiliateMissingSponsoredRel: string[] = [];
  const blankTargetMissingNoopener: string[] = [];
  let internalLinks = 0;
  let externalLinks = 0;

  const tagRegex = /<a\s+([^>]*?)>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(content || "")) !== null) {
    const attrs = m[1] || "";
    const hrefMatch = /href=["']([^"']+)["']/i.exec(attrs);
    if (!hrefMatch?.[1]) continue;
    const href = hrefMatch[1].trim();
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    )
      continue;

    const anchorText = (m[2] || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (anchorText && GENERIC_LINK_ANCHORS.has(anchorText.toLowerCase())) {
      genericAnchors.push({ href, anchorText });
    }

    let isExternal = false;
    if (/^https?:\/\//i.test(href)) {
      try {
        isExternal = new URL(href).origin !== new URL(siteOrigin).origin;
      } catch {
        isExternal = true;
      }
    }
    if (isExternal) externalLinks++;
    else internalLinks++;

    const relMatch = /rel=["']([^"']*)["']/i.exec(attrs);
    const relTokens = new Set(
      (relMatch?.[1] || "").toLowerCase().split(/\s+/).filter(Boolean),
    );
    const hasBlankTarget = /target=["']_blank["']/i.test(attrs);

    if (
      isExternal &&
      AFFILIATE_URL_HINTS.test(href) &&
      !relTokens.has("sponsored") &&
      !relTokens.has("nofollow")
    ) {
      affiliateMissingSponsoredRel.push(href);
    }
    if (isExternal && hasBlankTarget && !relTokens.has("noopener")) {
      blankTargetMissingNoopener.push(href);
    }
  }

  return {
    totalLinks: internalLinks + externalLinks,
    internalLinks,
    externalLinks,
    genericAnchors,
    affiliateMissingSponsoredRel,
    blankTargetMissingNoopener,
  };
}
