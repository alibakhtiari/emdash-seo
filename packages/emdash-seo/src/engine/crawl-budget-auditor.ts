import type { RedirectRule, SeoPluginOptions } from "../types.js";
import { resolveRedirectChain } from "../routes/redirects.js";

export interface CrawlBudgetIssue {
  severity: "critical" | "warning" | "info";
  code:
    | "redirect_chain"
    | "redirect_loop"
    | "ai_policy_conflict"
    | "sitemap_noindex_leak"
    | "duplicate_redirect_source";
  message: string;
  affected?: string;
}

export interface CrawlBudgetAuditReport {
  score: number;
  grade: "Healthy" | "Needs Attention" | "At Risk";
  checkedRedirects: number;
  issues: CrawlBudgetIssue[];
}

/**
 * Sitewide Crawl-Budget & AI-Directive Consistency Auditor.
 * Detects redirect chains (>1 hop), duplicate redirect sources, conflicting
 * robots.txt AI crawler policies vs llms.txt, and noIndex URLs present in sitemaps.
 */
export function auditCrawlBudget(params: {
  rules: RedirectRule[];
  options: SeoPluginOptions;
  sitemapUrls?: string[];
  noIndexUrls?: string[];
}): CrawlBudgetAuditReport {
  const { rules, options, sitemapUrls = [], noIndexUrls = [] } = params;
  const issues: CrawlBudgetIssue[] = [];
  let penalties = 0;

  // 1. Duplicate redirect sources & multi-hop redirect chains
  const seenSources = new Set<string>();
  const activeRules = rules.filter((r) => !r.status || r.status === "active");

  for (const rule of activeRules.slice(0, 500)) {
    const src = (rule.pattern || rule.from || "").trim().toLowerCase();
    if (!src) continue;
    if (seenSources.has(src)) {
      penalties += 8;
      issues.push({
        severity: "warning",
        code: "duplicate_redirect_source",
        message: `Duplicate active redirect rule for "${src}".`,
        affected: src,
      });
      continue;
    }
    seenSources.add(src);

    if ((rule.comparison || rule.matchType || "exact") === "exact") {
      const chain = resolveRedirectChain(src, activeRules);
      if (chain && chain.hops > 1) {
        penalties += 12;
        issues.push({
          severity: "warning",
          code: "redirect_chain",
          message: `Redirect chain (${chain.hops} hops): "${src}" -> "${chain.destination}". Flatten to 1 hop to preserve crawl budget and link equity.`,
          affected: src,
        });
      }
    }
  }

  // 2. Conflicting AI crawler policy (block-all while advertising llms.txt)
  if (
    options.aiCrawlerPolicy === "block-all" &&
    (options.enableLlmsTxt ?? true)
  ) {
    penalties += 10;
    issues.push({
      severity: "info",
      code: "ai_policy_conflict",
      message:
        'aiCrawlerPolicy is "block-all" while llms.txt is enabled. Use "search-only" if you want AI search citations while blocking training crawlers.',
    });
  }

  // 3. NoIndex URLs leaking into sitemap.xml
  if (sitemapUrls.length > 0 && noIndexUrls.length > 0) {
    const noIndexSet = new Set(
      noIndexUrls.map((u) => u.replace(/\/+$/, "").toLowerCase()),
    );
    for (const loc of sitemapUrls) {
      if (noIndexSet.has(loc.replace(/\/+$/, "").toLowerCase())) {
        penalties += 20;
        issues.push({
          severity: "critical",
          code: "sitemap_noindex_leak",
          message: `NoIndex URL "${loc}" is present in sitemap.xml (conflicting crawl signal).`,
          affected: loc,
        });
      }
    }
  }

  const score = Math.max(0, Math.min(100, 100 - penalties));
  const grade =
    score >= 85 ? "Healthy" : score >= 60 ? "Needs Attention" : "At Risk";

  return {
    score,
    grade,
    checkedRedirects: activeRules.length,
    issues,
  };
}
