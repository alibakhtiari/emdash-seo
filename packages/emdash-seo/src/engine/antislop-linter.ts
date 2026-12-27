/**
 * Deterministic Anti-Slop Copywriting & Editorial Hygiene Linter
 * Embeds rules R-02, R-05, R-15, R-16, R-17, R-36, and R-38 for EmDash CMS.
 * Pure TypeScript, zero external dependencies, < 0.5ms edge execution time.
 */

export type AntiSlopCategory =
  | "em_dash"
  | "ai_vocabulary"
  | "significance_inflation"
  | "signposting"
  | "weasel_attribution"
  | "negative_parallelism"
  | "false_range"
  | "chatbot_closer"
  | "placeholder_leftover"
  | "heading_emoji"
  | "generic_anchor";

export interface AntiSlopViolation {
  ruleId: string;
  category: AntiSlopCategory;
  severity: "p0" | "warning" | "info";
  match: string;
  suggestion: string;
  index: number;
}

export interface AntiSlopOptions {
  title?: string;
  allowEmDashes?: boolean;
}

export interface AntiSlopReport {
  score: number;
  clean: boolean;
  p0Count: number;
  warningCount: number;
  infoCount: number;
  violations: AntiSlopViolation[];
  summary: string;
}

const AI_VOCABULARY_TERMS: ReadonlyArray<[string, string]> = [
  ["delve", 'Use "examine", "inspect", or state the finding directly.'],
  ["tapestry", "Name the specific components instead of using a metaphor."],
  ["testament", "State the measurable evidence directly."],
  ["unlock", "Specify the concrete capability enabled."],
  ["elevate", "Describe the specific improvement (faster, clearer, cheaper)."],
  ["empower", "State what the user can directly do with the feature."],
  ["showcase", 'Use "show", "demonstrate", or list the examples.'],
  ["game-changer", "Cite the concrete metric or workflow difference."],
  ["next-level", "Replace with specific technical capabilities."],
  ["seamless", "Explain how the integration works without friction."],
  [
    "cutting-edge",
    "Name the exact architecture, protocol, or release version.",
  ],
  ["revolutionary", "State what changed compared to previous approaches."],
  ["supercharge", "Quantify the speedup or workflow improvement."],
  ["unleash", 'Use a plain functional verb like "enable" or "run".'],
  ["synergistic", "Explain how the two parts interact in practice."],
  ["paradigm", 'Use "model", "pattern", or "approach".'],
  ["holistic", "List the specific dimensions covered."],
];

const SIGNIFICANCE_INFLATION_PHRASES: ReadonlyArray<string> = [
  "marking a pivotal moment",
  "ushering in a new era",
  "a testament to",
  "stands as a beacon",
  "redefining the future of",
  "at the forefront of innovation",
];

const SIGNPOSTING_PHRASES: ReadonlyArray<string> = [
  "let's dive in",
  "lets dive in",
  "here's what you need to know",
  "in this article we will explore",
  "in this article we'll explore",
  "without further ado",
  "let us be honest",
  "let's be honest",
  "here's the thing",
  "real talk:",
  "at its core,",
  "what really matters is",
  "the heart of the matter",
  "it is important to note that",
  "in order to",
  "due to the fact that",
];

const WEASEL_ATTRIBUTIONS: ReadonlyArray<string> = [
  "experts say",
  "industry observers note",
  "leading analysts believe",
  "many experts agree",
  "researchers suggest that",
  "some studies show",
];

const CHATBOT_CLOSERS: ReadonlyArray<string> = [
  "i hope this helps",
  "let me know if you have any questions",
  "would you like me to expand on this",
  "the future looks bright",
  "exciting times lie ahead",
  "feel free to reach out if",
];

const GENERIC_ANCHOR_TEXTS = new Set([
  "click here",
  "read more",
  "learn more",
  "here",
  "this link",
  "this post",
  "this article",
  "more info",
  "website",
  "link",
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripTagsPreservingOffsets(input: string): string {
  return input.replace(/<[^>]*>/g, (tag) => " ".repeat(tag.length));
}

export function auditAntiSlopCopy(
  content: string,
  options: AntiSlopOptions = {},
): AntiSlopReport {
  const raw =
    `${options.title ? `${options.title}\n` : ""}${content || ""}`.slice(
      0,
      80000,
    );
  if (!raw.trim()) {
    return {
      score: 100,
      clean: true,
      p0Count: 0,
      warningCount: 0,
      infoCount: 0,
      violations: [],
      summary: "No content to lint.",
    };
  }

  const violations: AntiSlopViolation[] = [];
  const plain = stripTagsPreservingOffsets(raw);
  const lower = plain.toLowerCase();

  const pushViolation = (v: AntiSlopViolation) => {
    if (violations.length < 60) violations.push(v);
  };

  // 1. R-17 / R-38: Leftover draft placeholders (P0 blocker)
  const placeholderRegex =
    /\[(?:IMAGE|CHART|INTERNAL-LINK|PLACEHOLDER|TBD|TODO|XX+|INSERT\s+[^\]]+)\]/gi;
  let match: RegExpExecArray | null;
  while ((match = placeholderRegex.exec(raw)) !== null) {
    pushViolation({
      ruleId: "R-17",
      category: "placeholder_leftover",
      severity: "p0",
      match: match[0],
      suggestion:
        "Replace placeholder token with verified content, real media, or remove before publishing.",
      index: match.index,
    });
  }

  // 2. R-02: Unauthorized em-dashes or double-hyphen connectors
  if (!options.allowEmDashes) {
    const dashRegex = /\u2014|\s\u2013\s|(?<!<!)--(?!>)/g;
    let dashHits = 0;
    while (dashHits < 8 && (match = dashRegex.exec(plain)) !== null) {
      dashHits++;
      pushViolation({
        ruleId: "R-02",
        category: "em_dash",
        severity: "p0",
        match: match[0].trim() || match[0],
        suggestion:
          "Replace em-dash or double-hyphen with a period, comma, colon, or parentheses.",
        index: match.index,
      });
    }
  }

  // 3. R-16 / R-36: Empty AI vocabulary
  for (const [term, suggestion] of AI_VOCABULARY_TERMS) {
    const re = new RegExp(`\\b${escapeRegex(term)}(?:s|d|es|ing)?\\b`, "gi");
    let count = 0;
    while (count < 2 && (match = re.exec(plain)) !== null) {
      count++;
      pushViolation({
        ruleId: "R-16",
        category: "ai_vocabulary",
        severity: "warning",
        match: match[0],
        suggestion,
        index: match.index,
      });
    }
  }

  // 4. R-36: Significance inflation
  for (const phrase of SIGNIFICANCE_INFLATION_PHRASES) {
    const idx = lower.indexOf(phrase);
    if (idx !== -1) {
      pushViolation({
        ruleId: "R-36",
        category: "significance_inflation",
        severity: "warning",
        match: plain.slice(idx, idx + phrase.length),
        suggestion:
          "Cut ceremonial significance inflation and state the concrete outcome.",
        index: idx,
      });
    }
  }

  // 5. R-36: Signposting & fake-candid openers
  for (const phrase of SIGNPOSTING_PHRASES) {
    const re = new RegExp(`(^|[^a-z])${escapeRegex(phrase)}(?=[^a-z]|$)`, "i");
    const found = re.exec(plain);
    if (found) {
      const offset = found.index + (found[1]?.length || 0);
      pushViolation({
        ruleId: "R-36",
        category: "signposting",
        severity:
          phrase === "in order to" || phrase === "due to the fact that"
            ? "info"
            : "warning",
        match: plain.slice(offset, offset + phrase.length),
        suggestion:
          phrase === "in order to"
            ? 'Replace "in order to" with "to".'
            : phrase === "due to the fact that"
              ? 'Replace "due to the fact that" with "because".'
              : "Remove meta-signposting or theatrical windup and start directly with the claim.",
        index: offset,
      });
    }
  }

  // 6. R-36 / C-5: Weasel attributions
  for (const phrase of WEASEL_ATTRIBUTIONS) {
    const idx = lower.indexOf(phrase);
    if (idx !== -1) {
      pushViolation({
        ruleId: "R-36",
        category: "weasel_attribution",
        severity: "warning",
        match: plain.slice(idx, idx + phrase.length),
        suggestion:
          "Name the specific primary source and year, or remove the anonymous authority claim.",
        index: idx,
      });
    }
  }

  // 7. R-36: Negative parallelism ("It's not just X, it's Y")
  const negParallelRegex =
    /\b(?:it(?:'s|\s+is)\s+not\s+(?:just|merely|only)\s+[^.!?\n]{2,50},\s*it(?:'s|\s+is)|not\s+only\s+[^.!?\n]{2,50},\s*but\s+also)\b/gi;
  while ((match = negParallelRegex.exec(plain)) !== null) {
    pushViolation({
      ruleId: "R-36",
      category: "negative_parallelism",
      severity: "warning",
      match: match[0].slice(0, 70),
      suggestion:
        "Rewrite negative parallelism contrast into a direct affirmative statement.",
      index: match.index,
    });
  }

  // 8. R-36: False ranges ("from X to Y, and everything in between")
  const falseRangeRegex =
    /\bfrom\s+[^.!?\n]{2,40}\s+to\s+[^.!?\n]{2,40},?\s+and\s+everything\s+in\s+between\b/gi;
  while ((match = falseRangeRegex.exec(plain)) !== null) {
    pushViolation({
      ruleId: "R-36",
      category: "false_range",
      severity: "warning",
      match: match[0],
      suggestion:
        'List the actual concrete capabilities instead of "and everything in between".',
      index: match.index,
    });
  }

  // 9. R-36: Chatbot closers & generic upbeat endings
  for (const closer of CHATBOT_CLOSERS) {
    const idx = lower.indexOf(closer);
    if (idx !== -1) {
      pushViolation({
        ruleId: "R-36",
        category: "chatbot_closer",
        severity: "p0",
        match: plain.slice(idx, idx + closer.length),
        suggestion:
          "Delete conversational chatbot closer and end on a concrete takeaway.",
        index: idx,
      });
    }
  }

  // 10. R-36: Decorative heading emojis
  const headingRegex = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>|^#{1,6}\s+(.+)$/gim;
  const emojiTest = /\p{Extended_Pictographic}/u;
  while ((match = headingRegex.exec(raw)) !== null) {
    const text = (match[1] || match[2] || "").replace(/<[^>]*>/g, "").trim();
    if (emojiTest.test(text)) {
      pushViolation({
        ruleId: "R-36",
        category: "heading_emoji",
        severity: "warning",
        match: text.slice(0, 50),
        suggestion:
          "Strip decorative emojis from headings; let clear wording carry the hierarchy.",
        index: match.index,
      });
    }
  }

  // 11. R-15: Generic non-descriptive link anchors
  const linkAnchorRegex = /<a\s+[^>]*>([\s\S]*?)<\/a>|\[([^\]]+)\]\([^)]+\)/gi;
  while ((match = linkAnchorRegex.exec(raw)) !== null) {
    const anchor = (match[1] || match[2] || "")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (anchor && GENERIC_ANCHOR_TEXTS.has(anchor.toLowerCase())) {
      pushViolation({
        ruleId: "R-15",
        category: "generic_anchor",
        severity: "warning",
        match: anchor,
        suggestion: `Replace generic anchor "${anchor}" with descriptive topic or destination wording.`,
        index: match.index,
      });
    }
  }

  const p0Count = violations.filter((v) => v.severity === "p0").length;
  const warningCount = violations.filter(
    (v) => v.severity === "warning",
  ).length;
  const infoCount = violations.filter((v) => v.severity === "info").length;

  const penalty = p0Count * 18 + warningCount * 6 + infoCount * 2;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  const summary =
    violations.length === 0
      ? "Clean human-register copy with zero AI-slop clusters or P0 blockers."
      : `Detected ${violations.length} copy issue(s): ${p0Count} P0 blocker(s), ${warningCount} warning(s), ${infoCount} minor hint(s).`;

  return {
    score,
    clean: p0Count === 0 && warningCount === 0,
    p0Count,
    warningCount,
    infoCount,
    violations,
    summary,
  };
}
