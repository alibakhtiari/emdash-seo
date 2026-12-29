import {
  audit7SignalCitability,
  type SevenSignalCitabilityReport,
} from "./seo-geo-skill.js";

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
