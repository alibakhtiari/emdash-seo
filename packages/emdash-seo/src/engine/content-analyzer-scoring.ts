import type { AnalysisReport, ContentCheck } from "../types.js";
import { TOPIC_ENTITY_CLUSTERS } from "./semantic-analyzer.js";

const SEVERITY_WEIGHTS: Record<ContentCheck["severity"], number> = {
  error: 3,
  warning: 2,
  info: 1,
};

export function computeSeverityScore(checks: ContentCheck[]): {
  score: number;
  grade: AnalysisReport["grade"];
} {
  const totalWeight = checks.reduce(
    (acc, c) => acc + SEVERITY_WEIGHTS[c.severity],
    0,
  );
  const passedWeight = checks
    .filter((c) => c.passed)
    .reduce((acc, c) => acc + SEVERITY_WEIGHTS[c.severity], 0);
  const score =
    totalWeight > 0 ? Math.round((passedWeight / totalWeight) * 100) : 0;

  let grade: AnalysisReport["grade"] = "Needs Improvement";
  if (score >= 80) grade = "Good";
  else if (score >= 60) grade = "OK";

  return { score, grade };
}

export function resolveExpectedEntities(params: {
  explicit?: string[];
  topicClusters?: Record<string, string[]>;
  title: string;
  primaryKw: string;
  focusKeywords: string[];
}): string[] {
  const { explicit, topicClusters, title, primaryKw, focusKeywords } = params;
  if (explicit && explicit.length > 0) return explicit;

  const clusters = topicClusters ?? TOPIC_ENTITY_CLUSTERS;
  const combinedContext =
    `${title} ${primaryKw} ${focusKeywords.join(" ")}`.toLowerCase();

  if (combinedContext.includes("clean") || combinedContext.includes("carpet")) {
    return clusters.cleaning ?? clusters.general;
  }
  if (
    combinedContext.includes("code") ||
    combinedContext.includes("api") ||
    combinedContext.includes("performance") ||
    combinedContext.includes("architecture") ||
    combinedContext.includes("technical")
  ) {
    return clusters.technical;
  }
  if (
    combinedContext.includes("service") ||
    combinedContext.includes("repair") ||
    combinedContext.includes("plumber") ||
    combinedContext.includes("electrician") ||
    combinedContext.includes("business")
  ) {
    return clusters.local_business;
  }
  if (clusters.general) {
    return clusters.general;
  }
  return focusKeywords.filter((k) => Boolean(k?.trim()));
}

export interface ContentStructureSummary {
  h1Matches: string[];
  h2Matches: string[];
  h3Matches: string[];
  imgMatches: string[];
  imgWithoutAlt: number;
  internalLinks: number;
  externalLinks: number;
  externalDomains: Set<string>;
}

/**
 * Extract headings, images, and internal/external links from both HTML and Markdown
 * using strict URL hostname comparison (prevents substring spoofing).
 */
export function extractContentStructure(
  content: string,
  siteUrl?: string,
): ContentStructureSummary {
  const h1Matches = [
    ...(content.match(/<h1[^>]*>([\s\S]*?)<\/h1>/gi) || []),
    ...(content.match(/^#\s+.+$/gm) || []),
  ];
  const h2Matches = [
    ...(content.match(/<h2[^>]*>([\s\S]*?)<\/h2>/gi) || []),
    ...(content.match(/^##\s+.+$/gm) || []),
  ];
  const h3Matches = [
    ...(content.match(/<h3[^>]*>([\s\S]*?)<\/h3>/gi) || []),
    ...(content.match(/^###\s+.+$/gm) || []),
  ];

  const htmlImgs = content.match(/<img[^>]*>/gi) || [];
  const mdImgs = content.match(/!\[([^\]]*)\]\([^)]+\)/g) || [];
  const imgMatches = [...htmlImgs, ...mdImgs];
  const imgWithoutAlt =
    htmlImgs.filter(
      (img: string) => !img.includes("alt=") || /alt=["']\s*["']/i.test(img),
    ).length + mdImgs.filter((m) => /^!\[\s*\]\(/.test(m)).length;

  const htmlLinks =
    content.match(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>/gi) || [];
  const mdHrefs: string[] = [];
  const mdLinkRe = /(?<!!)\[[^\]]+\]\(([^)\s]+)\)/g;
  let mdMatch: RegExpExecArray | null;
  while ((mdMatch = mdLinkRe.exec(content)) !== null) {
    mdHrefs.push(mdMatch[1]);
  }

  let siteHostname = "";
  if (siteUrl) {
    try {
      siteHostname = new URL(siteUrl).hostname.toLowerCase();
    } catch {
      siteHostname = "";
    }
  }

  let internalLinks = 0;
  let externalLinks = 0;
  const externalDomains = new Set<string>();
  const allHrefs = [
    ...htmlLinks.map((link) => {
      const m = link.match(/href=["']([^"']+)["']/i);
      return m ? m[1] : "";
    }),
    ...mdHrefs,
  ];

  for (const href of allHrefs) {
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    ) {
      continue;
    }
    if (href.startsWith("/") || !href.includes("://")) {
      internalLinks++;
    } else {
      try {
        const host = new URL(href).hostname.toLowerCase();
        if (siteHostname && host === siteHostname) {
          internalLinks++;
        } else {
          externalLinks++;
          if (host && externalDomains.size < 20) externalDomains.add(host);
        }
      } catch {
        externalLinks++;
      }
    }
  }

  return {
    h1Matches,
    h2Matches,
    h3Matches,
    imgMatches,
    imgWithoutAlt,
    internalLinks,
    externalLinks,
    externalDomains,
  };
}
