/**
 * 2026 GEO / AEO Citation-Readiness Auditor.
 * Scores structural signals proven to drive citations in Google AI Overviews,
 * ChatGPT Search, Perplexity, and Claude Search:
 * - Inverted-pyramid direct answer in the opening 120 words
 * - Extractable comparison tables & structured lists
 * - Primary-source outbound citations (gov/edu/docs/standards)
 * - Temporal freshness markers (current/recent year or "Updated")
 * - Concrete numeric fact density per 200 words
 */

export interface GeoCitationReadinessReport {
  score: number;
  grade: "Citation-Ready" | "Needs Tuning" | "Low Citability";
  signals: {
    hasOpeningDirectAnswer: boolean;
    tableCount: number;
    listCount: number;
    primarySourceLinks: number;
    hasFreshnessSignal: boolean;
    factsPer200Words: number;
  };
  recommendations: string[];
}

const PRIMARY_SOURCE_RE =
  /https?:\/\/[^\s"'<>]+(?:\.(?:gov|edu|org)\b|docs\.|developer\.|w3\.org|ietf\.org|schema\.org|rfc-editor\.org|arxiv\.org|doi\.org)/gi;

const FACT_TOKEN_RE =
  /\b\d+(?:\.\d+)?(?:\s*(?:%|ms|s|kb|mb|gb|tb|px|usd|eur|gbp|x|times|days|months|years))\b|\$\d[\d,]*(?:\.\d+)?/gi;

const DEFINITION_VERB_RE =
  /\b(is|are|refers to|means|defined as|provides|enables|delivers|reduces|improves)\b/i;

export function auditGeoCitationReadiness(
  content: string,
  opts: { currentYear?: number; dateModified?: string } = {},
): GeoCitationReadinessReport {
  const year = opts.currentYear ?? new Date().getFullYear();
  const plain = content
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain.split(/\s+/).filter(Boolean);
  const wordCount = Math.max(1, words.length);

  // 1. Inverted-pyramid opening direct answer (first 120 words)
  const opening = words.slice(0, 120).join(" ");
  const hasOpeningDirectAnswer =
    opening.length >= 120 && DEFINITION_VERB_RE.test(opening);

  // 2. Structured tables (HTML <table> or Markdown pipe tables) & lists
  const htmlTables = (content.match(/<table\b/gi) || []).length;
  const mdTables = (content.match(/^\|.+\|\s*\n\|[-:\s|]+\|/gm) || []).length;
  const tableCount = htmlTables + mdTables;

  const htmlLists = (content.match(/<[uo]l\b/gi) || []).length;
  const mdListBlocks = (content.match(/(?:^|\n)(?:[-*+]|\d+\.)\s+.+/g) || [])
    .length;
  const listCount = htmlLists + (mdListBlocks >= 2 ? 1 : 0);

  // 3. Primary-source outbound citations
  const sourceMatches = content.match(PRIMARY_SOURCE_RE) || [];
  const primarySourceLinks = new Set(sourceMatches.map((u) => u.toLowerCase()))
    .size;

  // 4. Temporal freshness signal
  const yearRe = new RegExp(`\\b(${year}|${year - 1})\\b`);
  const hasFreshnessSignal =
    yearRe.test(plain) ||
    /\b(last updated|updated on|as of)\b/i.test(plain) ||
    Boolean(opts.dateModified && opts.dateModified.includes(String(year)));

  // 5. Concrete numeric fact density per 200 words
  const factMatches = plain.match(FACT_TOKEN_RE) || [];
  const factsPer200Words =
    Math.round((factMatches.length / (wordCount / 200)) * 10) / 10;

  let score = 0;
  const recommendations: string[] = [];

  if (hasOpeningDirectAnswer) score += 25;
  else
    recommendations.push(
      "Add a 40-60 word direct definition/answer block within the first 120 words.",
    );

  if (tableCount > 0) score += 20;
  else
    recommendations.push(
      "Include at least one comparison or summary table for high AI extraction.",
    );

  if (listCount > 0) score += 15;
  else
    recommendations.push(
      "Use structured bulleted or numbered lists for steps and key takeaways.",
    );

  if (primarySourceLinks >= 2) score += 15;
  else if (primarySourceLinks === 1) {
    score += 8;
    recommendations.push(
      "Cite at least 2 primary/authoritative sources (.gov, .edu, official docs, or standards).",
    );
  } else {
    recommendations.push(
      "Add outbound citations to primary documentation, standards, or research.",
    );
  }

  if (hasFreshnessSignal) score += 10;
  else
    recommendations.push(
      `Add an explicit freshness marker or ${year} date reference.`,
    );

  if (factsPer200Words >= 1.5) score += 15;
  else if (factsPer200Words >= 0.5) {
    score += 8;
    recommendations.push(
      "Increase concrete data density (target >= 1.5 verified metrics/specs per 200 words).",
    );
  } else {
    recommendations.push(
      "Back claims with concrete metrics, benchmarks, percentages, or specs.",
    );
  }

  const grade =
    score >= 75
      ? "Citation-Ready"
      : score >= 50
        ? "Needs Tuning"
        : "Low Citability";

  return {
    score,
    grade,
    signals: {
      hasOpeningDirectAnswer,
      tableCount,
      listCount,
      primarySourceLinks,
      hasFreshnessSignal,
      factsPer200Words,
    },
    recommendations,
  };
}
