/**
 * SEO, GEO & Agentic Readiness Audit Skill Engine
 * Embeds 7-Signal AI Citability (134-167 word passage window & dangling pronoun guard),
 * Multi-Platform AI Readiness (ChatGPT Search, Perplexity, Google AI Overviews, Claude, Copilot),
 * CITE Question-Gap Opportunity Scorer, and the 6-Pillar Composite SEO/GEO Weighted Rubric.
 * Pure TypeScript, zero runtime dependencies, Cloudflare Workers Free Tier safe (< 2ms CPU).
 */

import { auditGeoAeo, cleanHtmlStructure } from "./geo-aeo-analyzer.js";

export interface CitabilityPassageAudit {
  text: string;
  wordCount: number;
  inOptimalCitationWindow: boolean;
  startsWithDanglingPronoun: boolean;
  danglingLead?: string;
  score: number;
}

export interface SevenSignalCitabilityReport {
  totalScore: number;
  signals: {
    selfContainment: { score: number; max: 25; danglingPassagesCount: number };
    answerFirst: { score: number; max: 20; directHeadingsRatio: number };
    structuralClarity: {
      score: number;
      max: 15;
      skippedHeadingLevels: boolean;
      hasTables: boolean;
      hasLists: boolean;
    };
    evidenceDensity: { score: number; max: 15; statsPer250Words: number };
    attributionEeat: {
      score: number;
      max: 10;
      hasAuthor: boolean;
      hasDates: boolean;
      hasCanonical: boolean;
    };
    extractabilityParity: { score: number; max: 10; staticHtmlReady: boolean };
    uniquenessOriginality: {
      score: number;
      max: 5;
      experienceSignalsCount: number;
    };
  };
  optimalWindowPassages: CitabilityPassageAudit[];
  danglingPronounPassages: CitabilityPassageAudit[];
  recommendations: string[];
}

export interface CitabilityAuditOptions {
  title?: string;
  focusKeyword?: string;
  authorName?: string;
  datePublished?: string;
  dateModified?: string;
  canonicalUrl?: string;
}

const DANGLING_PRONOUN_RE =
  /^(this|it|these|those|that|such|they)\s+(?:is|are|was|were|allows|means|enables|helps|makes|provides|ensures|approach|method|strategy|system|feature|benefit|result|process)\b/i;

export function audit7SignalCitability(
  content: string,
  options: CitabilityAuditOptions = {},
): SevenSignalCitabilityReport {
  const raw = content || "";
  const structured = raw.includes("<") ? cleanHtmlStructure(raw) : raw;
  const geo = auditGeoAeo(raw, {
    title: options.title,
    focusKeyword: options.focusKeyword,
  });

  // Extract heading hierarchy to check skipped levels (e.g. H1 -> H3 or H2 -> H4)
  const headingLevels: number[] = [];
  const htmlHeadings = raw.matchAll(/<h([1-6])[^>]*>/gi);
  for (const m of htmlHeadings) headingLevels.push(Number(m[1]));
  const mdHeadings = raw.matchAll(/^(#{1,6})\s+/gm);
  for (const m of mdHeadings) headingLevels.push(m[1].length);

  let skippedHeadingLevels = false;
  for (let i = 1; i < headingLevels.length; i++) {
    if (headingLevels[i] - headingLevels[i - 1] > 1) {
      skippedHeadingLevels = true;
      break;
    }
  }
  const h1Count = headingLevels.filter((l) => l === 1).length;

  // Evaluate paragraphs for 134-167w RAG chunk window and dangling pronouns
  const paragraphs = structured
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("- "));

  const passageAudits: CitabilityPassageAudit[] = [];
  let totalWords = 0;

  for (const p of paragraphs) {
    const words = p.split(/\s+/).filter(Boolean);
    const wc = words.length;
    totalWords += wc;
    if (wc < 20) continue;

    const danglingMatch = p.match(DANGLING_PRONOUN_RE);
    const startsWithDangling = Boolean(danglingMatch);
    const inOptimal = wc >= 134 && wc <= 167;
    const nearOptimal = wc >= 110 && wc <= 185;

    let pScore = 40;
    if (inOptimal) pScore += 30;
    else if (nearOptimal) pScore += 20;
    else if (wc >= 35 && wc <= 85) pScore += 15;

    if (startsWithDangling) pScore -= 25;
    if (/\b\d+(?:\.\d+)?%|\b(?:19|20)\d{2}\b/.test(p)) pScore += 15;
    if (/\b(is|are|refers to|means|defined as|requires)\b/i.test(p))
      pScore += 15;

    passageAudits.push({
      text: p,
      wordCount: wc,
      inOptimalCitationWindow: inOptimal,
      startsWithDanglingPronoun: startsWithDangling,
      danglingLead: danglingMatch ? danglingMatch[0] : undefined,
      score: Math.max(0, Math.min(100, pScore)),
    });
  }

  const danglingPassages = passageAudits.filter(
    (p) => p.startsWithDanglingPronoun,
  );
  const optimalPassages = passageAudits
    .filter(
      (p) =>
        (p.inOptimalCitationWindow ||
          (p.wordCount >= 110 && p.wordCount <= 185)) &&
        !p.startsWithDanglingPronoun,
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const recommendations: string[] = [];

  // 1. Self-Containment (25 pts)
  let selfContainment = passageAudits.length > 0 ? 25 : 8;
  if (danglingPassages.length > 0) {
    selfContainment = Math.max(5, 25 - danglingPassages.length * 6);
    recommendations.push(
      `Replace dangling leading pronouns (${danglingPassages
        .slice(0, 2)
        .map((d) => `"${d.danglingLead}..."`)
        .join(", ")}) with explicit noun phrases so RAG chunks stand alone.`,
    );
  }
  if (optimalPassages.length === 0 && totalWords >= 250) {
    selfContainment = Math.max(8, selfContainment - 5);
    recommendations.push(
      "Shape core explanatory blocks into 134-167 word self-contained passages for AI retrieval windows.",
    );
  }

  // 2. Answer-First Structure (20 pts)
  const lines = structured
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  let h2h3Total = 0;
  let answerFirstHits = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^#{2,3}\s+/.test(lines[i])) {
      h2h3Total++;
      const next = lines[i + 1] || "";
      const nextWc = next.split(/\s+/).filter(Boolean).length;
      if (
        next &&
        !next.startsWith("#") &&
        nextWc >= 12 &&
        nextWc <= 80 &&
        !DANGLING_PRONOUN_RE.test(next)
      ) {
        answerFirstHits++;
      }
    }
  }
  const directRatio =
    h2h3Total > 0
      ? Number((answerFirstHits / h2h3Total).toFixed(2))
      : geo.geoMetrics.quotableSnippetsCount > 0
        ? 1
        : 0;
  const answerFirst = Math.round(directRatio * 20);
  if (answerFirst < 14) {
    recommendations.push(
      "Open H2/H3 sections immediately with a 1-2 sentence declarative answer (Bottom Line Up Front).",
    );
  }

  // 3. Structural Clarity (15 pts)
  const hasTables = geo.geoMetrics.comparativeTablesCount > 0;
  const hasLists =
    /<(?:ul|ol)\b/i.test(raw) ||
    /(?:^|\n)(?:[-*]\s+|\d+\.\s+)/m.test(structured);
  let structuralClarity = 0;
  if (h1Count <= 1) structuralClarity += 5;
  else
    recommendations.push(`Keep exactly one H1 per page (detected ${h1Count}).`);
  if (!skippedHeadingLevels && headingLevels.length >= 2)
    structuralClarity += 5;
  else if (skippedHeadingLevels)
    recommendations.push(
      "Fix skipped heading levels (e.g. H1 directly to H3) to maintain clean outline hierarchy.",
    );
  if (hasTables) structuralClarity += 3;
  if (hasLists) structuralClarity += 2;

  // 4. Evidence & Fact Density (15 pts)
  const statsCount = geo.geoMetrics.statisticsCount;
  const expectedChunks = Math.max(1, totalWords / 250);
  const statsPer250 = Number((statsCount / expectedChunks).toFixed(2));
  const evidenceDensity = Math.min(
    15,
    Math.round(Math.min(1, statsPer250) * 15),
  );
  if (evidenceDensity < 10) {
    recommendations.push(
      "Increase evidence density to at least 1 concrete statistic, benchmark, or timeframe every 250 words.",
    );
  }

  // 5. Attribution & E-E-A-T (10 pts)
  const hasAuthor = Boolean(
    options.authorName &&
    options.authorName.trim() &&
    options.authorName !== "Editorial Team",
  );
  const hasDates = Boolean(options.datePublished || options.dateModified);
  const hasCanonical = Boolean(options.canonicalUrl);
  const attributionEeat =
    (hasAuthor ? 4 : 0) + (hasDates ? 3 : 0) + (hasCanonical ? 3 : 0);
  if (attributionEeat < 10) {
    recommendations.push(
      "Ensure named author byline, published/modified dates, and canonical URL are all populated.",
    );
  }

  // 6. Extractability & Render Parity (10 pts)
  const clientOnlyShell =
    /<div\s+id=["'](?:root|app|__next)["']\s*><\/div>/i.test(raw) &&
    totalWords < 30;
  const extractabilityParity =
    !clientOnlyShell && totalWords >= 30 ? 10 : clientOnlyShell ? 0 : 5;
  if (clientOnlyShell) {
    recommendations.push(
      "Critical: Core copy appears gated behind an empty client-side JS root container.",
    );
  }

  // 7. Uniqueness & Originality (5 pts)
  const expCount = geo.geoMetrics.experienceSignalsCount;
  const uniquenessOriginality = expCount >= 2 ? 5 : expCount === 1 ? 3 : 1;

  const totalScore =
    selfContainment +
    answerFirst +
    structuralClarity +
    evidenceDensity +
    attributionEeat +
    extractabilityParity +
    uniquenessOriginality;

  return {
    totalScore: Math.max(0, Math.min(100, totalScore)),
    signals: {
      selfContainment: {
        score: selfContainment,
        max: 25,
        danglingPassagesCount: danglingPassages.length,
      },
      answerFirst: {
        score: answerFirst,
        max: 20,
        directHeadingsRatio: directRatio,
      },
      structuralClarity: {
        score: structuralClarity,
        max: 15,
        skippedHeadingLevels,
        hasTables,
        hasLists,
      },
      evidenceDensity: {
        score: evidenceDensity,
        max: 15,
        statsPer250Words: statsPer250,
      },
      attributionEeat: {
        score: attributionEeat,
        max: 10,
        hasAuthor,
        hasDates,
        hasCanonical,
      },
      extractabilityParity: {
        score: extractabilityParity,
        max: 10,
        staticHtmlReady: !clientOnlyShell,
      },
      uniquenessOriginality: {
        score: uniquenessOriginality,
        max: 5,
        experienceSignalsCount: expCount,
      },
    },
    optimalWindowPassages: optimalPassages,
    danglingPronounPassages: danglingPassages.slice(0, 5),
    recommendations,
  };
}

export interface PlatformReadinessScore {
  platform:
    | "ChatGPT Search"
    | "Perplexity"
    | "Google AI Overviews"
    | "Claude Search"
    | "Microsoft Copilot";
  score: number;
  ready: boolean;
  missingSignals: string[];
}

export interface CompositeSeoGeoInput {
  content: string;
  title?: string;
  metaDescription?: string;
  focusKeyword?: string;
  seoScore?: number;
  eciScore?: number;
  authorName?: string;
  hasAuthorCredentials?: boolean;
  datePublished?: string;
  dateModified?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  aiCrawlerPolicy?: "allow-all" | "search-only" | "block-all";
  enableLlmsTxt?: boolean;
  enableIndexNow?: boolean;
  hasSchemaGraph?: boolean;
  organizationSameAsCount?: number;
}

export interface CompositeSeoGeoReport {
  compositeScore: number;
  tier:
    | "Exceptional (90-100)"
    | "Strong (80-89)"
    | "Fair (65-79)"
    | "Needs Work (<65)";
  breakdown: {
    aiCitability: number;
    contentAndEeat: number;
    entityAndBrandAuthority: number;
    technicalAndCrawlers: number;
    structuredDataAndLlms: number;
    platformOptimization: number;
  };
  citability: SevenSignalCitabilityReport;
  platforms: PlatformReadinessScore[];
  p0Blockers: string[];
  prioritizedFixes: Array<{
    title: string;
    impact: "High" | "Medium" | "Low";
    points: number;
  }>;
}

export function computeCompositeSeoGeoScore(
  input: CompositeSeoGeoInput,
): CompositeSeoGeoReport {
  const citability = audit7SignalCitability(input.content, {
    title: input.title,
    focusKeyword: input.focusKeyword,
    authorName: input.authorName,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    canonicalUrl: input.canonicalUrl,
  });

  const p0Blockers: string[] = [];
  if (input.noIndex)
    p0Blockers.push(
      "Page carries noindex directive, preventing traditional and AI search indexing.",
    );
  if (input.aiCrawlerPolicy === "block-all") {
    p0Blockers.push(
      "AI crawler policy is set to block-all, blocking OAI-SearchBot, PerplexityBot, and Claude-SearchBot.",
    );
  }
  if (!citability.signals.extractabilityParity.staticHtmlReady) {
    p0Blockers.push("Content fails static HTML parity check.");
  }

  const searchCrawlersOpen = input.aiCrawlerPolicy !== "block-all";
  const llmsOpen = input.enableLlmsTxt !== false;
  const hasSameAs = (input.organizationSameAsCount ?? 0) >= 2;
  const freshDays = input.dateModified
    ? (Date.now() - new Date(input.dateModified).getTime()) / 86400000
    : 90;
  const isRecent = Number.isFinite(freshDays) && freshDays <= 180;

  // Platform-specific readiness
  const chatgptMissing: string[] = [];
  let chatgpt = 35;
  if (searchCrawlersOpen) chatgpt += 25;
  else chatgptMissing.push("Allow OAI-SearchBot in robots.txt");
  if (input.enableIndexNow) chatgpt += 15;
  else chatgptMissing.push("Enable IndexNow for fast Bing/ChatGPT indexing");
  if (isRecent) chatgpt += 15;
  else chatgptMissing.push("Refresh content recency (< 180 days)");
  if (citability.totalScore >= 65) chatgpt += 10;
  else chatgptMissing.push("Improve self-contained passage citability");

  const perplexityMissing: string[] = [];
  let perplexity = 30;
  if (searchCrawlersOpen) perplexity += 20;
  else perplexityMissing.push("Allow PerplexityBot in robots.txt");
  if (llmsOpen) perplexity += 20;
  else perplexityMissing.push("Enable /llms.txt and /llms-full.txt");
  if (citability.signals.answerFirst.score >= 12) perplexity += 15;
  else perplexityMissing.push("Add Q&A H2/H3 headers with direct answers");
  if (citability.signals.evidenceDensity.score >= 10) perplexity += 15;
  else perplexityMissing.push("Increase cited statistics density");

  const googleAioMissing: string[] = [];
  let googleAio = 30;
  const baseSeo = input.seoScore ?? 75;
  if (baseSeo >= 75) googleAio += 25;
  else googleAioMissing.push("Raise traditional on-page SEO score above 75");
  if (input.hasSchemaGraph !== false) googleAio += 20;
  else googleAioMissing.push("Emit connected Schema.org JSON-LD @graph");
  if (citability.signals.attributionEeat.hasAuthor) googleAio += 15;
  else googleAioMissing.push("Add named E-E-A-T author credentials");
  if (citability.signals.selfContainment.danglingPassagesCount === 0)
    googleAio += 10;
  else googleAioMissing.push("Eliminate dangling pronouns at section starts");

  const claudeMissing: string[] = [];
  let claude = 35;
  if (searchCrawlersOpen) claude += 20;
  else claudeMissing.push("Allow Claude-SearchBot in robots.txt");
  if (citability.signals.structuralClarity.hasTables) claude += 20;
  else claudeMissing.push("Add structured reference/comparison tables");
  if (citability.signals.evidenceDensity.score >= 10) claude += 25;
  else claudeMissing.push("Add verifiable numerical benchmarks");

  const copilotMissing: string[] = [];
  let copilot = 35;
  if (input.enableIndexNow) copilot += 25;
  else copilotMissing.push("Enable IndexNow real-time submission");
  if (hasSameAs) copilot += 20;
  else
    copilotMissing.push(
      "Configure Organization sameAs authority links (LinkedIn, GitHub, Wikipedia)",
    );
  if (input.canonicalUrl) copilot += 20;
  else copilotMissing.push("Set explicit canonical URL");

  const platforms: PlatformReadinessScore[] = [
    {
      platform: "ChatGPT Search",
      score: Math.min(100, chatgpt),
      ready: chatgpt >= 75,
      missingSignals: chatgptMissing,
    },
    {
      platform: "Perplexity",
      score: Math.min(100, perplexity),
      ready: perplexity >= 75,
      missingSignals: perplexityMissing,
    },
    {
      platform: "Google AI Overviews",
      score: Math.min(100, googleAio),
      ready: googleAio >= 75,
      missingSignals: googleAioMissing,
    },
    {
      platform: "Claude Search",
      score: Math.min(100, claude),
      ready: claude >= 75,
      missingSignals: claudeMissing,
    },
    {
      platform: "Microsoft Copilot",
      score: Math.min(100, copilot),
      ready: copilot >= 75,
      missingSignals: copilotMissing,
    },
  ];

  // 6 Weighted Pillars (25% / 20% / 20% / 15% / 10% / 10%)
  const aiCitability = citability.totalScore;
  const contentAndEeat = Math.min(
    100,
    Math.round(
      baseSeo * 0.65 + (citability.signals.attributionEeat.score / 10) * 35,
    ),
  );
  const entityAndBrandAuthority = Math.min(
    100,
    Math.round((input.eciScore ?? 70) * 0.65 + (hasSameAs ? 35 : 15)),
  );
  const technicalAndCrawlers = input.noIndex
    ? 15
    : Math.min(
        100,
        (searchCrawlersOpen ? 60 : 20) +
          (input.canonicalUrl ? 20 : 10) +
          (citability.signals.extractabilityParity.staticHtmlReady ? 20 : 0),
      );
  const structuredDataAndLlms = Math.min(
    100,
    (input.hasSchemaGraph !== false ? 55 : 15) + (llmsOpen ? 45 : 0),
  );
  const platformOptimization = Math.round(
    platforms.reduce((acc, p) => acc + p.score, 0) / platforms.length,
  );

  const compositeScore = Math.round(
    aiCitability * 0.25 +
      contentAndEeat * 0.2 +
      entityAndBrandAuthority * 0.2 +
      technicalAndCrawlers * 0.15 +
      structuredDataAndLlms * 0.1 +
      platformOptimization * 0.1,
  );

  let tier: CompositeSeoGeoReport["tier"] = "Needs Work (<65)";
  if (compositeScore >= 90 && p0Blockers.length === 0)
    tier = "Exceptional (90-100)";
  else if (compositeScore >= 80) tier = "Strong (80-89)";
  else if (compositeScore >= 65) tier = "Fair (65-79)";

  const prioritizedFixes: CompositeSeoGeoReport["prioritizedFixes"] = [];
  for (const b of p0Blockers) {
    prioritizedFixes.push({ title: b, impact: "High", points: 15 });
  }
  for (const r of citability.recommendations.slice(0, 4)) {
    prioritizedFixes.push({ title: r, impact: "Medium", points: 6 });
  }
  if (!input.enableIndexNow) {
    prioritizedFixes.push({
      title:
        "Enable IndexNow instant ping for ChatGPT Search and Microsoft Copilot.",
      impact: "Medium",
      points: 5,
    });
  }

  return {
    compositeScore,
    tier,
    breakdown: {
      aiCitability,
      contentAndEeat,
      entityAndBrandAuthority,
      technicalAndCrawlers,
      structuredDataAndLlms,
      platformOptimization,
    },
    citability,
    platforms,
    p0Blockers,
    prioritizedFixes: prioritizedFixes.slice(0, 8),
  };
}

export interface QuestionOpportunityInput {
  question: string;
  specificity: 1 | 2 | 3 | 4 | 5;
  answerGap: 1 | 2 | 3 | 4 | 5;
  brandFit: 1 | 2 | 3 | 4 | 5;
}

export interface ScoredQuestionOpportunity {
  question: string;
  opportunityScore: number;
  priority: "P1 Immediate" | "P2 High" | "P3 Backlog";
  citeSectionTemplate: string;
}

export function scoreQuestionOpportunity(
  input: QuestionOpportunityInput,
): ScoredQuestionOpportunity {
  const s = Math.max(1, Math.min(5, input.specificity));
  const g = Math.max(1, Math.min(5, input.answerGap));
  const b = Math.max(1, Math.min(5, input.brandFit));
  const opportunityScore = s * g * b;
  const priority =
    opportunityScore >= 60
      ? "P1 Immediate"
      : opportunityScore >= 27
        ? "P2 High"
        : "P3 Backlog";
  const q = input.question.trim().endsWith("?")
    ? input.question.trim()
    : `${input.question.trim()}?`;

  const citeSectionTemplate = [
    `## ${q}`,
    "",
    "[Clear declarative opener: state the direct answer in 1-2 sentences using explicit nouns.]",
    "",
    "[Information density: add verified metrics, thresholds, or benchmark dates (target 134-167 words total).]",
    "",
    "| Option / Scenario | Key Metric | Recommended Use Case |",
    "| :--- | :--- | :--- |",
    "| Baseline | [Verified value] | [Specific condition] |",
    "",
    "Source: [Named Primary Documentation or Study](https://example.com)",
  ].join("\n");

  return {
    question: q,
    opportunityScore,
    priority,
    citeSectionTemplate,
  };
}
