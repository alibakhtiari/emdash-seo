/**
 * 12 Intent-Matched Blog Templates & SERP/CITE Brief Generator
 * Extracted from blog-skill-engine.ts to honor the 500-line per-file architecture cap.
 */

export type BlogIntentId =
  | "how-to"
  | "tutorial"
  | "comparison"
  | "listicle"
  | "case-study"
  | "pillar-page"
  | "product-review"
  | "thought-leadership"
  | "data-research"
  | "news-analysis"
  | "expert-roundup"
  | "faq-knowledge-base";

export interface BlogIntentTemplate {
  id: BlogIntentId;
  label: string;
  recommendedSchema: string;
  minWords: number;
  targetWords: number;
  sections: string[];
  requiredElements: string[];
}

export const BLOG_INTENT_TEMPLATES: ReadonlyArray<BlogIntentTemplate> = [
  {
    id: "how-to",
    label: "How-To Guide",
    recommendedSchema: "HowTo",
    minWords: 900,
    targetWords: 1400,
    sections: [
      "Answer-First Summary",
      "Prerequisites & Tools",
      "Step-by-Step Procedure",
      "Common Pitfalls & Trade-offs",
      "FAQ",
    ],
    requiredElements: [
      "134-167w BLUF summary",
      "3+ numbered steps",
      "1+ troubleshooting table or checklist",
      "FAQ block",
    ],
  },
  {
    id: "tutorial",
    label: "Technical Tutorial",
    recommendedSchema: "TechArticle",
    minWords: 1200,
    targetWords: 1800,
    sections: [
      "Architecture Overview",
      "Environment Setup",
      "Implementation Steps",
      "Verification & Benchmarks",
      "Troubleshooting",
    ],
    requiredElements: [
      "Runnable code/config blocks",
      "Verification command/expected output",
      "Version constraints",
    ],
  },
  {
    id: "comparison",
    label: "Comparison (X vs Y)",
    recommendedSchema: "Article",
    minWords: 1100,
    targetWords: 1700,
    sections: [
      "Quick Verdict Summary",
      "Side-by-Side Specification Table",
      "When to Choose Option A",
      "When to Choose Option B",
      "Pricing & Total Cost Breakdown",
      "FAQ",
    ],
    requiredElements: [
      "HTML comparison <table>",
      "Explicit scenario winners",
      "Verified pricing figures",
    ],
  },
  {
    id: "listicle",
    label: "Curated Roundup / Listicle",
    recommendedSchema: "Article",
    minWords: 1400,
    targetWords: 2200,
    sections: [
      "Selection Methodology",
      "Summary Comparison Table",
      "Structured Per-Item Evaluations",
      "How to Choose for Your Use Case",
      "FAQ",
    ],
    requiredElements: [
      "Testing/selection criteria",
      "Summary <table>",
      "Pros/limitations per contender",
    ],
  },
  {
    id: "case-study",
    label: "Case Study",
    recommendedSchema: "Article",
    minWords: 900,
    targetWords: 1500,
    sections: [
      "Executive Metrics Snapshot",
      "Baseline Challenge & Constraints",
      "Implementation Timeline",
      "Measured Quantitative Outcomes",
      "Key Lessons & Trade-offs",
    ],
    requiredElements: [
      "Before/after metrics table",
      "Timeframe & sample context",
      "Named architecture/stack",
    ],
  },
  {
    id: "pillar-page",
    label: "Pillar Page (Topic Hub)",
    recommendedSchema: "Article",
    minWords: 1800,
    targetWords: 2800,
    sections: [
      "Definitive Concept Definition",
      "Core Architecture / Framework",
      "Deep-Dive Cluster Sections (Linking to Spokes)",
      "Implementation Checklist",
      "FAQ",
    ],
    requiredElements: [
      "134-167w definition block",
      "Outbound links to 5-8 spoke articles",
      "Table of contents",
      "Comparison table",
    ],
  },
  {
    id: "product-review",
    label: "Hands-On Product Review",
    recommendedSchema: "Review",
    minWords: 1000,
    targetWords: 1600,
    sections: [
      "Verdict & Rating Summary",
      "Hands-On Test Methodology",
      "Standout Capabilities",
      "Real Limitations & Trade-offs",
      "Who Should Buy vs Skip",
    ],
    requiredElements: [
      "First-person test evidence",
      "Balanced limitations section",
      "Spec & pricing table",
    ],
  },
  {
    id: "thought-leadership",
    label: "Strategic Thesis / Thought Leadership",
    recommendedSchema: "BlogPosting",
    minWords: 1000,
    targetWords: 1600,
    sections: [
      "Conventional Assumption vs Thesis",
      "Primary Market Evidence",
      "Architectural or Operational Implications",
      "Practical Execution Playbook",
    ],
    requiredElements: [
      "Clear falsifiable thesis",
      "Primary-source statistics",
      "Concrete trade-offs",
    ],
  },
  {
    id: "data-research",
    label: "Original Data Study / Benchmark",
    recommendedSchema: "Dataset",
    minWords: 1200,
    targetWords: 2000,
    sections: [
      "Key Findings Summary",
      "Methodology & Sample Size",
      "Quantitative Breakdown Tables",
      "Practitioner Takeaways",
      "Dataset & Citation Notes",
    ],
    requiredElements: [
      "Explicit sample size & date window",
      "2+ data tables",
      "Citable methodology block",
    ],
  },
  {
    id: "news-analysis",
    label: "News & Release Analysis",
    recommendedSchema: "NewsArticle",
    minWords: 600,
    targetWords: 1100,
    sections: [
      "What Changed (Verified Facts)",
      "Why It Matters Now",
      "Who Is Impacted",
      "Immediate Action Items",
    ],
    requiredElements: [
      "Exact release dates & primary links",
      "Impact breakdown",
      "Actionable migration steps",
    ],
  },
  {
    id: "expert-roundup",
    label: "Practitioner Synthesis",
    recommendedSchema: "Article",
    minWords: 1200,
    targetWords: 1900,
    sections: [
      "Consensus vs Disagreement Summary",
      "Categorized Practitioner Insights",
      "Comparative Approach Matrix",
      "Actionable Checklist",
    ],
    requiredElements: [
      "Named practitioners with credentials",
      "Direct attributed quotes",
      "Synthesis table",
    ],
  },
  {
    id: "faq-knowledge-base",
    label: "FAQ Knowledge Base",
    recommendedSchema: "FAQPage",
    minWords: 800,
    targetWords: 1400,
    sections: [
      "Core Overview",
      "Foundational Questions",
      "Technical & Pricing Questions",
      "Troubleshooting Questions",
    ],
    requiredElements: [
      "Question H2/H3 headings",
      "Self-contained 40-160w answers",
      "Matched FAQPage JSON-LD",
    ],
  },
];

export function inferBlogIntentTemplate(
  title: string,
  slug = "",
  content = "",
): BlogIntentTemplate {
  const hay = `${title} ${slug}`.toLowerCase();
  const find = (id: BlogIntentId) =>
    BLOG_INTENT_TEMPLATES.find((t) => t.id === id) || BLOG_INTENT_TEMPLATES[0];

  if (
    /\bvs\.?\b|\bversus\b|\bcompare\b|\bcomparison\b|\balternative/i.test(hay)
  )
    return find("comparison");
  if (/\btutorial\b|\bwalkthrough\b|\bbuild a\b|\bimplement/i.test(hay))
    return find("tutorial");
  if (/^how\s+to\b|\bstep[- ]by[- ]step\b/i.test(hay)) return find("how-to");
  if (/\bcase study\b|\bhow we\b|\bmigration story\b/i.test(hay))
    return find("case-study");
  if (/\breview\b|\bhands[- ]on\b|\btested\b/i.test(hay))
    return find("product-review");
  if (/\bbenchmark\b|\bstudy\b|\breport\b|\bsurvey\b|\bstatistics\b/i.test(hay))
    return find("data-research");
  if (/\bfaq\b|\bfrequently asked\b|\bquestions\b/i.test(hay))
    return find("faq-knowledge-base");
  if (/\breleased\b|\bannouncing\b|\bupdate\b|\bbreaking\b|\bnews\b/i.test(hay))
    return find("news-analysis");
  if (
    /\bcomplete guide\b|\bdefinitive guide\b|\bpillar\b|\bhandbook\b/i.test(hay)
  )
    return find("pillar-page");
  if (/^\d+\s+|\bbest\s+|\btop\s+\d+/i.test(hay)) return find("listicle");
  if (/\bexperts?\b|\broundup\b/i.test(hay)) return find("expert-roundup");
  if ((content || "").split(/\s+/).length >= 1800) return find("pillar-page");
  return find("how-to");
}

export interface GenerateBlogBriefInput {
  topic: string;
  focusKeyword?: string;
  intent?: BlogIntentId;
  audience?: string;
  pillarUrl?: string;
}

export interface GeneratedBlogBrief {
  topic: string;
  focusKeyword: string;
  template: BlogIntentTemplate;
  suggestedTitle: string;
  suggestedSlug: string;
  suggestedMetaDescription: string;
  citeChecklist: string[];
  outlineMarkdown: string;
}

export function generateBlogBrief(
  input: GenerateBlogBriefInput,
): GeneratedBlogBrief {
  const topic = input.topic.trim() || "Untitled Topic";
  const focusKeyword = (input.focusKeyword || topic).trim();
  const template = input.intent
    ? BLOG_INTENT_TEMPLATES.find((t) => t.id === input.intent) ||
      inferBlogIntentTemplate(topic)
    : inferBlogIntentTemplate(topic);
  const year = new Date().getUTCFullYear();
  const slug = focusKeyword
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 68);

  const rawTitle =
    topic.length >= 35 && topic.length <= 60
      ? topic
      : `${topic}: Practical ${year} Guide`;
  const suggestedTitle = rawTitle.slice(0, 60);
  const audienceClause = input.audience ? ` for ${input.audience}` : "";
  const suggestedMetaDescription =
    `Learn ${focusKeyword.toLowerCase()}${audienceClause} with verified benchmarks, step-by-step architecture, trade-offs, and practical examples.`.slice(
      0,
      156,
    );

  const h2Blocks = template.sections
    .map(
      (sec) =>
        `## ${sec}\n\n[Write a 1-2 sentence standalone direct answer opening this section with explicit nouns, targeting 134-167 words for AI passage citation.]\n`,
    )
    .join("\n");

  const hubNote = input.pillarUrl
    ? `\n<!-- Link back to Pillar Hub (${input.pillarUrl}) within the first 2 paragraphs -->\n`
    : "";

  const outlineMarkdown = `# ${topic}\n${hubNote}\n${h2Blocks}`;

  return {
    topic,
    focusKeyword,
    template,
    suggestedTitle,
    suggestedSlug: slug || "guide",
    suggestedMetaDescription,
    citeChecklist: [
      "Clear declarative opener: open every H2 with a 1-2 sentence direct answer before background.",
      "Information density: include at least 1 primary-source statistic, timeframe, or benchmark every 250 words.",
      "Tabular breakdown: present multi-option comparisons or specs in a semantic HTML/Markdown table.",
      'Explicit source attribution: link statistics and claims to named primary sources (zero "experts say").',
      'Anti-slop hygiene: zero em-dashes, zero AI signposting ("Let\'s dive in"), and honest trade-offs.',
    ],
    outlineMarkdown,
  };
}
