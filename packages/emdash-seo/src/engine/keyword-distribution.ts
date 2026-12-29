/**
 * Rank Math PRO Multi-Keyword Distribution & Over-Optimization (Stuffing) Analyzer.
 * Evaluates primary + up to 4 secondary focus keywords across title, slug, opening 10%,
 * H2/H3 headings, and body density (optimal 0.5%-2.5%, warns above 3.0% stuffing).
 */

export interface KeywordAuditItem {
  keyword: string;
  isPrimary: boolean;
  occurrences: number;
  densityPercent: number;
  status: "missing" | "under_optimized" | "optimal" | "stuffed";
  inTitle: boolean;
  inSlug: boolean;
  inIntro: boolean;
  inSubheadings: boolean;
}

export interface KeywordDistributionReport {
  score: number;
  wordCount: number;
  keywords: KeywordAuditItem[];
  recommendations: string[];
}

function countOccurrences(haystack: string, needle: string): number {
  if (!haystack || !needle) return 0;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = haystack.match(new RegExp(`\\b${escaped}\\b`, "gi"));
  return matches ? matches.length : 0;
}

export function evaluateKeywordDistribution(params: {
  title: string;
  slug?: string;
  content: string;
  focusKeywords: string[];
}): KeywordDistributionReport {
  const { title, slug = "", content, focusKeywords } = params;
  const cleanKeywords = Array.from(
    new Set(
      focusKeywords
        .map((k) => String(k || "").trim())
        .filter((k) => k.length >= 2),
    ),
  ).slice(0, 5);

  const plain = content
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain.split(/\s+/).filter(Boolean);
  const wordCount = Math.max(1, words.length);
  const introText = words
    .slice(0, Math.max(30, Math.ceil(wordCount * 0.1)))
    .join(" ")
    .toLowerCase();

  const headingMatches = [
    ...(content.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi) || []).map((h) =>
      h.replace(/<[^>]+>/g, " "),
    ),
    ...(content.match(/^#{2,3}\s+.+$/gm) || []),
  ];
  const headingsLower = headingMatches.join(" ").toLowerCase();
  const titleLower = title.toLowerCase();
  const slugNorm = slug.toLowerCase().replace(/[-_/]+/g, " ");

  const items: KeywordAuditItem[] = [];
  const recommendations: string[] = [];

  cleanKeywords.forEach((kw, idx) => {
    const isPrimary = idx === 0;
    const kwLower = kw.toLowerCase();
    const kwWordLen = Math.max(1, kwLower.split(/\s+/).length);
    const occurrences = countOccurrences(plain, kwLower);
    const densityPercent =
      Math.round(((occurrences * kwWordLen) / wordCount) * 1000) / 10;

    const status: KeywordAuditItem["status"] =
      occurrences === 0
        ? "missing"
        : densityPercent > 3.0
          ? "stuffed"
          : densityPercent < 0.4
            ? "under_optimized"
            : "optimal";

    const inTitle = titleLower.includes(kwLower);
    const inSlug = slugNorm.includes(kwLower);
    const inIntro = introText.includes(kwLower);
    const inSubheadings = headingsLower.includes(kwLower);

    items.push({
      keyword: kw,
      isPrimary,
      occurrences,
      densityPercent,
      status,
      inTitle,
      inSlug,
      inIntro,
      inSubheadings,
    });

    if (status === "stuffed") {
      recommendations.push(
        `Reduce density of "${kw}" (${densityPercent}% exceeds 3.0% keyword-stuffing threshold).`,
      );
    } else if (isPrimary) {
      if (!inTitle)
        recommendations.push(`Include primary keyword "${kw}" in the title.`);
      if (!inIntro)
        recommendations.push(
          `Mention primary keyword "${kw}" within the opening 10% of the article.`,
        );
      if (!inSubheadings)
        recommendations.push(
          `Use primary keyword "${kw}" in at least one H2 or H3 subheading.`,
        );
    } else if (occurrences === 0) {
      recommendations.push(
        `Weave secondary keyword "${kw}" naturally into the body or an H2/H3.`,
      );
    }
  });

  if (items.length === 0) {
    return {
      score: 0,
      wordCount,
      keywords: [],
      recommendations: ["Set at least one primary focus keyword."],
    };
  }

  let earned = 0;
  let total = 0;
  for (const item of items) {
    const weight = item.isPrimary ? 4 : 1;
    total += weight * 100;
    let itemScore = 0;
    if (item.status === "optimal") itemScore += 40;
    else if (item.status === "under_optimized") itemScore += 20;
    if (item.inTitle || !item.isPrimary) itemScore += 20;
    if (item.inIntro || !item.isPrimary) itemScore += 20;
    if (item.inSubheadings) itemScore += 15;
    if (item.inSlug || !item.isPrimary) itemScore += 5;
    earned += itemScore * weight;
  }

  return {
    score: Math.round(earned / (total / 100)),
    wordCount,
    keywords: items,
    recommendations,
  };
}
