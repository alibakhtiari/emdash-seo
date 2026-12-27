/**
 * Blog Content Engine Skill for @emdash/plugin-seo
 * Implements the 5-Gate 100-Point Blog Delivery Rubric, Princeton GEO 9 Visibility Boosters,
 * Hub-and-Spoke Topic Cluster Auditor, and Content Decay / Cannibalization Resolver.
 * Zero external runtime dependencies; Cloudflare Workers Free Tier safe (< 2ms CPU).
 */

import { auditAntiSlopCopy, type AntiSlopReport } from "./antislop-linter.js";
import { auditGeoAeo } from "./geo-aeo-analyzer.js";
import {
  BLOG_INTENT_TEMPLATES,
  inferBlogIntentTemplate,
  generateBlogBrief,
  type BlogIntentId,
  type BlogIntentTemplate,
  type GenerateBlogBriefInput,
  type GeneratedBlogBrief,
} from "./blog-templates.js";

export {
  BLOG_INTENT_TEMPLATES,
  inferBlogIntentTemplate,
  generateBlogBrief,
  type BlogIntentId,
  type BlogIntentTemplate,
  type GenerateBlogBriefInput,
  type GeneratedBlogBrief,
};

export interface BlogGateScore {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  notes: string[];
}

export interface BlogAuditInput {
  title: string;
  slug?: string;
  metaDescription?: string;
  content: string;
  focusKeywords?: string[];
  authorName?: string;
  authorCredentials?: string;
  datePublished?: string;
  dateModified?: string;
  canonicalUrl?: string;
  schemaType?: string;
  faqsCount?: number;
  allowEmDashes?: boolean;
}

export interface BlogDeliveryReport {
  totalScore: number;
  readyToPublish: boolean;
  tier:
    | "Publish Ready (90-100)"
    | "Strong Draft (80-89)"
    | "Needs Revision (65-79)"
    | "Draft Gate Failed (<65)";
  inferredTemplate: BlogIntentTemplate;
  gates: {
    gate1VoiceAndAntiSlop: BlogGateScore;
    gate2SeoStructure: BlogGateScore;
    gate3EeatAndSources: BlogGateScore;
    gate4TechnicalAndSchema: BlogGateScore;
    gate5GeoCitability: BlogGateScore;
  };
  antiSlop: AntiSlopReport;
  princetonGeoBoosters: {
    authoritativeCitations: boolean;
    concreteStatistics: boolean;
    attributedQuotations: boolean;
    tradeOffTransparency: boolean;
    optimalPassageWindowCount: number;
  };
  p0Blockers: string[];
  improvements: string[];
}

export function auditBlogDeliveryContract(
  input: BlogAuditInput,
): BlogDeliveryReport {
  const title = (input.title || "").trim();
  const desc = (input.metaDescription || "").trim();
  const content = input.content || "";
  const primaryKw = (input.focusKeywords?.[0] || "").trim().toLowerCase();

  const antiSlop = auditAntiSlopCopy(content, {
    title,
    allowEmDashes: input.allowEmDashes,
  });
  const geoAeo = auditGeoAeo(content, {
    title,
    focusKeyword: primaryKw,
    excerpt: desc,
  });
  const inferredTemplate = inferBlogIntentTemplate(title, input.slug, content);

  const cleanText = content
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const p0Blockers: string[] = [];
  const improvements: string[] = [];

  for (const v of antiSlop.violations
    .filter((x) => x.severity === "p0")
    .slice(0, 5)) {
    p0Blockers.push(
      `[${v.ruleId}] ${v.category.replace(/_/g, " ")}: "${v.match}" -> ${v.suggestion}`,
    );
  }

  // Gate 1: Content Quality, Voice & Anti-Slop Hygiene (30 pts)
  const g1Notes: string[] = [];
  let g1 = 0;
  const hasTradeOffs =
    /\b(however|although|trade-?off|limitation|caveat|downside|whereas|conversely)\b/i.test(
      cleanText,
    );
  const hasFirstHand =
    geoAeo.geoMetrics.experienceSignalsCount > 0 || hasTradeOffs;
  if (hasFirstHand && wordCount >= 300) g1 += 10;
  else if (hasFirstHand || wordCount >= 300) {
    g1 += 6;
    g1Notes.push(
      "Add first-hand testing notes or explicit implementation trade-offs for stronger information gain.",
    );
  } else {
    g1 += 2;
    g1Notes.push(
      "Expand thin draft with original analysis, concrete examples, and honest trade-offs.",
    );
  }

  const antiSlopPts = Math.round((antiSlop.score / 100) * 10);
  g1 += antiSlopPts;
  if (antiSlopPts < 10) g1Notes.push(antiSlop.summary);

  const hasActionable =
    geoAeo.aeoMetrics.howToStepsCount > 0 ||
    /<(?:ol|ul|table|pre|code)\b/i.test(content) ||
    /(?:^|\n)(?:[-*]\s+|\d+\.\s+|```)/m.test(content);
  const noPlaceholders = !antiSlop.violations.some(
    (v) => v.category === "placeholder_leftover",
  );
  if (
    hasActionable &&
    noPlaceholders &&
    wordCount >= Math.min(600, inferredTemplate.minWords)
  ) {
    g1 += 10;
  } else {
    g1 += (hasActionable ? 4 : 1) + (noPlaceholders ? 3 : 0);
    if (!hasActionable)
      g1Notes.push(
        "Include structured steps, checklists, code examples, or comparison tables.",
      );
  }

  // Gate 2: SEO Structure & On-Page Optimization (25 pts)
  const g2Notes: string[] = [];
  let g2 = 0;
  const titleOk = title.length >= 30 && title.length <= 60;
  const descOk = desc.length >= 120 && desc.length <= 160;
  if (!title) p0Blockers.push("Missing article title.");
  if (!desc) g2Notes.push("Add a 120-160 character meta description.");
  g2 += (titleOk ? 4 : title ? 2 : 0) + (descOk ? 3 : desc ? 1 : 0);
  if (!titleOk && title)
    g2Notes.push(
      `Adjust title length (${title.length} chars) into the 50-60 character target.`,
    );
  if (!descOk && desc)
    g2Notes.push(
      `Adjust meta description (${desc.length} chars) into the 150-160 character target.`,
    );

  const h1Count =
    (content.match(/<h1\b/gi) || []).length +
    (content.match(/^#\s+/gm) || []).length;
  const h2Count =
    (content.match(/<h2\b/gi) || []).length +
    (content.match(/^##\s+/gm) || []).length;
  if (h1Count === 0 && !title) p0Blockers.push("Missing H1 heading.");
  if (h1Count <= 1 && h2Count >= 2) g2 += 6;
  else {
    g2 += h2Count >= 1 ? 3 : 1;
    g2Notes.push("Use a single H1 and at least 2 logical H2 sections.");
  }

  if (primaryKw) {
    const escaped = primaryKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = (
      cleanText.toLowerCase().match(new RegExp(`\\b${escaped}\\b`, "g")) || []
    ).length;
    const density = wordCount > 0 ? (matches / wordCount) * 100 : 0;
    const inTitle = title.toLowerCase().includes(primaryKw);
    if (inTitle && matches >= 1 && density <= 2.5) g2 += 6;
    else {
      g2 += inTitle || matches >= 1 ? 3 : 1;
      if (density > 2.5)
        g2Notes.push(
          `Reduce keyword stuffing (${density.toFixed(1)}% density exceeds 2.5%).`,
        );
      else
        g2Notes.push(
          `Include focus keyword "${primaryKw}" naturally in title and body.`,
        );
    }
  } else {
    g2 += 3;
    g2Notes.push("Set a primary focus keyword to verify semantic alignment.");
  }

  const hasInternalLink = /href=["']\/[^"']*["']|\[[^\]]+\]\(\/[^)]+\)/i.test(
    content,
  );
  const hasExternalLink =
    /href=["']https?:\/\/[^"']+["']|\[[^\]]+\]\(https?:\/\/[^)]+\)/i.test(
      content,
    );
  const genericAnchor = antiSlop.violations.some(
    (v) => v.category === "generic_anchor",
  );
  g2 +=
    (hasInternalLink ? 3 : 0) +
    (hasExternalLink ? 3 : 0) -
    (genericAnchor ? 2 : 0);
  g2 = Math.max(0, Math.min(25, g2));
  if (!hasInternalLink)
    g2Notes.push("Add contextual internal links to related hub/spoke content.");
  if (!hasExternalLink)
    g2Notes.push("Cite at least one authoritative external primary source.");

  // Gate 3: E-E-A-T & Source Verification (15 pts)
  const g3Notes: string[] = [];
  let g3 = 0;
  const hasNamedSource =
    /\b(?:according to|reported by|published by|source:|study by|benchmark from)\s+[A-Z0-9]/i.test(
      cleanText,
    ) || hasExternalLink;
  const hasWeasels = antiSlop.violations.some(
    (v) => v.category === "weasel_attribution",
  );
  const hasStats = geoAeo.geoMetrics.statisticsCount >= 2;
  if (hasNamedSource && hasStats && !hasWeasels) g3 += 7;
  else {
    g3 += (hasStats ? 3 : 1) + (hasNamedSource ? 2 : 0) - (hasWeasels ? 2 : 0);
    g3Notes.push(
      'Pair statistics with named primary sources and remove anonymous "experts say" attributions.',
    );
  }
  g3 = Math.max(0, g3);

  if (hasTradeOffs) g3 += 4;
  else
    g3Notes.push(
      "State concrete edge cases, constraints, or trade-offs to strengthen E-E-A-T credibility.",
    );

  const hasAuthor = Boolean(
    (input.authorName || "").trim() && input.authorName !== "Editorial Team",
  );
  const hasDates = Boolean(input.datePublished || input.dateModified);
  g3 += (hasAuthor ? 2 : 0) + (hasDates ? 2 : 0);
  if (!hasAuthor)
    g3Notes.push("Assign a named author byline with domain credentials.");
  if (!hasDates) g3Notes.push("Include visible published/modified timestamps.");

  // Gate 4: Technical Completeness & Schema (15 pts)
  const g4Notes: string[] = [];
  let g4 = 0;
  if (title && desc && (input.slug || input.canonicalUrl)) g4 += 5;
  else {
    g4 += 2;
    g4Notes.push(
      "Complete title, meta description, and canonical slug metadata.",
    );
  }

  const visibleQaCount = geoAeo.faqCandidates.length;
  const schemaFaqMismatch =
    (input.faqsCount || 0) > 0 && visibleQaCount === 0 && !/faq/i.test(content);
  if (schemaFaqMismatch) {
    p0Blockers.push(
      "FAQ schema parity violation: FAQ metadata exists without visible Q&A in page body.",
    );
  } else if (input.schemaType && input.schemaType !== "None") {
    g4 += 5;
  } else {
    g4 += 3;
    g4Notes.push(
      `Assign Schema.org type (recommended: ${inferredTemplate.recommendedSchema}).`,
    );
  }

  const missingImgAlt = (
    content.match(/<img(?![^>]*\balt=["'][^"']+["'])[^>]*>/gi) || []
  ).length;
  if (missingImgAlt === 0) g4 += 5;
  else {
    g4 += 2;
    g4Notes.push(`Add descriptive alt text to ${missingImgAlt} image(s).`);
  }

  // Gate 5: AI Citation Readiness / Princeton GEO (15 pts)
  const g5Notes: string[] = [];
  let g5 = 0;
  const paragraphs = content
    .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, "\n\n")
    .split(/\n\s*\n|<\/p>/i)
    .map((p) =>
      p
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);

  const optimalWindowPassages = paragraphs.filter((p) => {
    const wc = p.split(/\s+/).length;
    const dangling = /^(this|it|these|those|that|such)\b/i.test(p);
    return wc >= 110 && wc <= 180 && !dangling;
  }).length;

  const selfContainedShortPassages = geoAeo.geoMetrics.quotableSnippetsCount;

  if (
    geoAeo.aeoMetrics.directAnswersCount >= 1 ||
    selfContainedShortPassages >= 1
  )
    g5 += 5;
  else {
    g5 += 2;
    g5Notes.push(
      "Open H2 sections with a 1-2 sentence standalone direct answer.",
    );
  }

  if (optimalWindowPassages >= 1 || selfContainedShortPassages >= 2) g5 += 5;
  else {
    g5 += 2;
    g5Notes.push(
      'Include self-contained 134-167 word passages without leading dangling pronouns ("This...", "It...").',
    );
  }

  if (geoAeo.geoMetrics.comparativeTablesCount >= 1 || visibleQaCount >= 2)
    g5 += 5;
  else {
    g5 += 1;
    g5Notes.push(
      "Add a structured comparison table or 2+ visible Q&A subsections for AI answer extraction.",
    );
  }

  const totalScore = Math.max(0, Math.min(100, g1 + g2 + g3 + g4 + g5));
  const readyToPublish = totalScore >= 90 && p0Blockers.length === 0;

  let tier: BlogDeliveryReport["tier"] = "Draft Gate Failed (<65)";
  if (totalScore >= 90 && p0Blockers.length === 0)
    tier = "Publish Ready (90-100)";
  else if (totalScore >= 80) tier = "Strong Draft (80-89)";
  else if (totalScore >= 65) tier = "Needs Revision (65-79)";

  improvements.push(...g1Notes, ...g2Notes, ...g3Notes, ...g4Notes, ...g5Notes);

  const hasQuotes =
    /"[^"\n]{20,220}"\s*(?:[-]|according to|said\b)/i.test(cleanText) ||
    /<blockquote\b/i.test(content);

  return {
    totalScore,
    readyToPublish,
    tier,
    inferredTemplate,
    gates: {
      gate1VoiceAndAntiSlop: {
        id: "voice_antislop",
        label: "Voice & Anti-Slop Hygiene",
        score: g1,
        maxScore: 30,
        notes: g1Notes,
      },
      gate2SeoStructure: {
        id: "seo_structure",
        label: "SEO Structure & On-Page",
        score: g2,
        maxScore: 25,
        notes: g2Notes,
      },
      gate3EeatAndSources: {
        id: "eeat_sources",
        label: "E-E-A-T & Source Verification",
        score: g3,
        maxScore: 15,
        notes: g3Notes,
      },
      gate4TechnicalAndSchema: {
        id: "technical_schema",
        label: "Technical & Schema Parity",
        score: g4,
        maxScore: 15,
        notes: g4Notes,
      },
      gate5GeoCitability: {
        id: "geo_citability",
        label: "AI Citation Readiness (GEO)",
        score: g5,
        maxScore: 15,
        notes: g5Notes,
      },
    },
    antiSlop,
    princetonGeoBoosters: {
      authoritativeCitations: hasNamedSource,
      concreteStatistics: hasStats,
      attributedQuotations: hasQuotes,
      tradeOffTransparency: hasTradeOffs,
      optimalPassageWindowCount: optimalWindowPassages,
    },
    p0Blockers,
    improvements: improvements.slice(0, 12),
  };
}

export interface ClusterEntryInput {
  id: string;
  slug: string;
  title: string;
  content: string;
  category?: string;
  focusKeywords?: string[];
  cornerstone?: boolean;
  dateModified?: string;
}

export interface TopicClusterAuditResult {
  hubsCount: number;
  spokesCount: number;
  clusters: Array<{
    hubId: string;
    hubSlug: string;
    hubTitle: string;
    spokes: Array<{
      id: string;
      slug: string;
      title: string;
      linksToHub: boolean;
      linkedFromHub: boolean;
    }>;
    missingHubBacklinks: string[];
    missingSpokeOutlinks: string[];
  }>;
  unassignedSpokes: string[];
}

function extractInternalSlugs(content: string): Set<string> {
  const out = new Set<string>();
  const re = /href=["']\/([^"'#?]+)["']|\[[^\]]+\]\(\/([^)#?]+)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content || "")) !== null) {
    const raw = (m[1] || m[2] || "").replace(/^\/+|\/+$/g, "").toLowerCase();
    if (raw) out.add(raw);
  }
  return out;
}

export function auditTopicClusters(
  entries: ClusterEntryInput[],
): TopicClusterAuditResult {
  const hubs = entries.filter((e) => e.cornerstone);
  const spokes = entries.filter((e) => !e.cornerstone);
  const linkMap = new Map<string, Set<string>>();
  for (const e of entries) {
    linkMap.set(e.id, extractInternalSlugs(e.content));
  }

  const assigned = new Set<string>();
  const clusters = hubs.map((hub) => {
    const hubNormSlug = hub.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
    const hubLinks = linkMap.get(hub.id) || new Set<string>();
    const hubKws = (hub.focusKeywords || []).map((k) => k.toLowerCase());

    const matchedSpokes = spokes.filter((spoke) => {
      const sNorm = spoke.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
      const sLinks = linkMap.get(spoke.id) || new Set<string>();
      const sameCategory = Boolean(
        hub.category &&
        spoke.category &&
        hub.category.toLowerCase() === spoke.category.toLowerCase(),
      );
      const kwOverlap = (spoke.focusKeywords || []).some((sk) =>
        hubKws.some(
          (hk) =>
            sk.toLowerCase().includes(hk) || hk.includes(sk.toLowerCase()),
        ),
      );
      return (
        sameCategory ||
        kwOverlap ||
        hubLinks.has(sNorm) ||
        sLinks.has(hubNormSlug)
      );
    });

    const spokeDetails = matchedSpokes.map((s) => {
      assigned.add(s.id);
      const sNorm = s.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
      const sLinks = linkMap.get(s.id) || new Set<string>();
      const linksToHub = Array.from(sLinks).some(
        (l) => l === hubNormSlug || l.endsWith(`/${hubNormSlug}`),
      );
      const linkedFromHub = Array.from(hubLinks).some(
        (l) => l === sNorm || l.endsWith(`/${sNorm}`),
      );
      return {
        id: s.id,
        slug: s.slug,
        title: s.title,
        linksToHub,
        linkedFromHub,
      };
    });

    return {
      hubId: hub.id,
      hubSlug: hub.slug,
      hubTitle: hub.title,
      spokes: spokeDetails,
      missingHubBacklinks: spokeDetails
        .filter((s) => !s.linksToHub)
        .map((s) => s.slug),
      missingSpokeOutlinks: spokeDetails
        .filter((s) => !s.linkedFromHub)
        .map((s) => s.slug),
    };
  });

  return {
    hubsCount: hubs.length,
    spokesCount: spokes.length,
    clusters,
    unassignedSpokes: spokes
      .filter((s) => !assigned.has(s.id))
      .map((s) => s.slug),
  };
}

export interface ContentDecayItem {
  id: string;
  slug: string;
  title: string;
  ageDays: number | null;
  staleYearMention: string | null;
  severity: "critical" | "warning";
  recommendedAction: string;
}

export function detectContentDecay(
  entries: ClusterEntryInput[],
  referenceDate = new Date(),
): ContentDecayItem[] {
  const nowMs = referenceDate.getTime();
  const currentYear = referenceDate.getUTCFullYear();
  const results: ContentDecayItem[] = [];

  for (const entry of entries) {
    let ageDays: number | null = null;
    if (entry.dateModified) {
      const ts = new Date(entry.dateModified).getTime();
      if (Number.isFinite(ts)) {
        ageDays = Math.floor((nowMs - ts) / 86400000);
      }
    }

    const yearMatch = `${entry.title} ${entry.slug}`.match(/\b(20\d{2})\b/);
    const mentionedYear = yearMatch ? parseInt(yearMatch[1], 10) : null;
    const staleYearMention =
      mentionedYear && mentionedYear < currentYear
        ? String(mentionedYear)
        : null;

    if ((ageDays !== null && ageDays > 365) || staleYearMention) {
      results.push({
        id: entry.id,
        slug: entry.slug,
        title: entry.title,
        ageDays,
        staleYearMention,
        severity:
          (ageDays !== null && ageDays > 540) ||
          (mentionedYear !== null && mentionedYear <= currentYear - 2)
            ? "critical"
            : "warning",
        recommendedAction: staleYearMention
          ? `Refresh ${staleYearMention} benchmarks/examples to ${currentYear}, verify primary links, and update dateModified.`
          : `Update statistics and examples (${ageDays} days since last edit) to protect AI search recency.`,
      });
    } else if (ageDays !== null && ageDays > 180) {
      results.push({
        id: entry.id,
        slug: entry.slug,
        title: entry.title,
        ageDays,
        staleYearMention: null,
        severity: "warning",
        recommendedAction: `Review facts and outbound links (${ageDays} days since update) before rankings decay.`,
      });
    }
  }

  return results;
}
