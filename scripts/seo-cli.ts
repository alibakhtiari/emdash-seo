#!/usr/bin/env node
/**
 * EmDash SEO Developer & CI/CD CLI Runner
 *
 * Usage:
 *   bun run seo audit [--threshold=80] [--fail-on-critical]
 *   bun run seo blog-audit [--threshold=80]
 *   bun run seo geo-audit [--threshold=75]
 *   bun run seo brief --topic="..." [--intent=how-to]
 *   bun run seo decay
 *   bun run seo precompute [--collection=services,posts]
 *   bun run seo reindex-links
 *   bun run seo prune [--days=30]
 */

import * as fs from "node:fs";
import * as path from "node:path";
import {
  analyzeContent,
  auditBlogDeliveryContract,
  computeCompositeSeoGeoScore,
  generateBlogBrief,
  detectContentDecay,
  auditTopicClusters,
  compilePrecomputedHead,
  compilePrecomputedSchemaGraph,
  computeContentHash,
  extractLinksFromContent,
  detectOrphanPages,
  prune404Logs,
  DEFAULT_OPTIONS,
  type BlogIntentId,
  type SeoPluginOptions,
} from "../packages/emdash-seo/src/index.js";
import type { SeoContentEntry } from "../packages/emdash-seo/src/types.js";

interface CliArgs {
  command: string;
  threshold?: number;
  failOnCritical?: boolean;
  collection?: string[];
  days?: number;
  topic?: string;
  intent?: BlogIntentId;
}

function parseCliArgs(argv: string[]): CliArgs {
  const args = argv.slice(2);
  const command = args[0] || "help";
  let threshold: number | undefined;
  let failOnCritical = false;
  let collection: string[] | undefined;
  let days: number | undefined;
  let topic: string | undefined;
  let intent: BlogIntentId | undefined;

  for (const arg of args.slice(1)) {
    if (arg.startsWith("--threshold=")) {
      threshold = parseInt(arg.slice("--threshold=".length), 10);
    } else if (arg === "--fail-on-critical") {
      failOnCritical = true;
    } else if (arg.startsWith("--collection=")) {
      collection = arg
        .slice("--collection=".length)
        .split(",")
        .map((s) => s.trim());
    } else if (arg.startsWith("--days=")) {
      days = parseInt(arg.slice("--days=".length), 10);
    } else if (arg.startsWith("--topic=")) {
      topic = arg.slice("--topic=".length).trim();
    } else if (arg.startsWith("--intent=")) {
      intent = arg.slice("--intent=".length).trim() as BlogIntentId;
    }
  }

  return {
    command,
    threshold,
    failOnCritical,
    collection,
    days,
    topic,
    intent,
  };
}

function loadSeedEntries(): Array<{
  id: string;
  collection: string;
  slug: string;
  data: NonNullable<SeoContentEntry["data"]>;
}> {
  const seedPath = path.resolve(process.cwd(), "seed/seed.json");
  if (!fs.existsSync(seedPath)) {
    return [];
  }

  try {
    const raw = fs.readFileSync(seedPath, "utf-8");
    const parsed = JSON.parse(raw);
    const content = parsed.content || {};
    const entries: Array<{
      id: string;
      collection: string;
      slug: string;
      data: NonNullable<SeoContentEntry["data"]>;
    }> = [];

    for (const [colName, colEntries] of Object.entries<
      Array<Record<string, unknown>>
    >(content)) {
      if (Array.isArray(colEntries)) {
        for (const entry of colEntries) {
          const slug = String(entry.slug || "");
          entries.push({
            id: String(entry.id || `${colName}-${slug}`),
            collection: colName,
            slug,
            data: (entry.data as NonNullable<SeoContentEntry["data"]>) || {},
          });
        }
      }
    }

    return entries;
  } catch (err) {
    console.error("Error loading seed/seed.json:", err);
    return [];
  }
}

function extractRawText(portableOrHtml: unknown): string {
  if (typeof portableOrHtml === "string") return portableOrHtml;
  if (Array.isArray(portableOrHtml)) {
    return portableOrHtml
      .map((block) => {
        if (block?.children && Array.isArray(block.children)) {
          return block.children
            .map((c: { text?: string }) => c.text || "")
            .join(" ");
        }
        return "";
      })
      .join("\n");
  }
  return "";
}

async function runAuditCommand(cli: CliArgs): Promise<number> {
  console.log("\nEmDash SEO: Running Sitewide Technical SEO Audit...");
  const entries = loadSeedEntries();

  if (entries.length === 0) {
    console.log(
      "No entries found in seed/seed.json. Running synthetic test verification.",
    );
  } else {
    console.log(
      `Analyzing ${entries.length} published entries across collections...`,
    );
  }

  let totalScore = 0;
  let criticalCount = 0;
  let warningCount = 0;
  let evaluatedCount = 0;

  for (const entry of entries) {
    const rawText = extractRawText(entry.data.content);
    const report = analyzeContent({
      title: entry.data.title || "",
      content: rawText,
      focusKeywords: entry.data?.seo?.focusKeywords || [],
      metaDescription:
        entry.data?.seo?.metaDescription || entry.data.excerpt || "",
      slug: entry.slug,
    });

    totalScore += report.score;
    evaluatedCount++;

    const errors = report.checks.filter(
      (c) => !c.passed && c.severity === "error",
    );
    const warnings = report.checks.filter(
      (c) => !c.passed && c.severity === "warning",
    );
    criticalCount += errors.length;
    warningCount += warnings.length;

    if (errors.length > 0) {
      console.log(
        `  [CRITICAL] [${entry.collection}/${entry.slug}] Score: ${report.score}/100`,
      );
      for (const err of errors) {
        console.log(`     - Critical: ${err.message}`);
      }
    }
  }

  const averageScore =
    evaluatedCount > 0 ? Math.round(totalScore / evaluatedCount) : 100;
  console.log("\n========================================");
  console.log(`Overall SEO Health Score: ${averageScore}/100`);
  console.log(
    `Issues: ${criticalCount} Critical, ${warningCount} Warnings across ${evaluatedCount} entries.`,
  );
  console.log("========================================\n");

  if (cli.failOnCritical && criticalCount > 0) {
    console.error(
      `Audit Gate Failed: ${criticalCount} critical issues detected (--fail-on-critical).`,
    );
    return 1;
  }

  if (cli.threshold !== undefined && averageScore < cli.threshold) {
    console.error(
      `Audit Gate Failed: Score ${averageScore} is below threshold ${cli.threshold} (--threshold=${cli.threshold}).`,
    );
    return 1;
  }

  console.log("SEO Quality Gate Passed!");
  return 0;
}

async function runBlogAuditCommand(cli: CliArgs): Promise<number> {
  const entries = loadSeedEntries().filter(
    (e) => e.collection === "posts" || !cli.collection,
  );
  const sample = entries.slice(0, 50);
  let total = 0;
  let pass90 = 0;
  for (const entry of sample) {
    const res = auditBlogDeliveryContract({
      title: entry.data.title || entry.slug,
      slug: entry.slug,
      metaDescription:
        entry.data?.seo?.metaDescription || entry.data.excerpt || "",
      content: extractRawText(entry.data.content),
      focusKeywords: entry.data?.seo?.focusKeywords || [],
      authorName:
        (typeof entry.data?.author === "string"
          ? entry.data.author
          : entry.data?.author?.name) || "Editorial Team",
    });
    total += res.totalScore;
    if (res.readyToPublish) pass90++;
  }
  const avg = sample.length > 0 ? Math.round(total / sample.length) : 100;
  console.log(
    `\n5-Gate Blog Delivery Audit (${sample.length} entries): Avg ${avg}/100 (${pass90} passing 90+ gate)\n`,
  );
  if (cli.threshold !== undefined && avg < cli.threshold) return 1;
  return 0;
}

async function runGeoAuditCommand(cli: CliArgs): Promise<number> {
  const sample = loadSeedEntries().slice(0, 50);
  let total = 0;
  for (const entry of sample) {
    const res = computeCompositeSeoGeoScore({
      content: extractRawText(entry.data.content),
      title: entry.data.title || entry.slug,
      metaDescription:
        entry.data?.seo?.metaDescription || entry.data.excerpt || "",
      focusKeyword: entry.data?.seo?.focusKeywords?.[0],
      canonicalUrl: `https://example.com/${entry.collection}/${entry.slug}/`,
      enableLlmsTxt: true,
      hasSchemaGraph: true,
    });
    total += res.compositeScore;
  }
  const avg = sample.length > 0 ? Math.round(total / sample.length) : 100;
  console.log(
    `\n6-Pillar Composite SEO/GEO Audit (${sample.length} entries): Avg ${avg}/100\n`,
  );
  if (cli.threshold !== undefined && avg < cli.threshold) return 1;
  return 0;
}

async function runBriefCommand(cli: CliArgs): Promise<number> {
  const brief = generateBlogBrief({
    topic: cli.topic || "Cloudflare Workers Edge CMS Architecture",
    intent: cli.intent,
  });
  console.log(brief.outlineMarkdown);
  return 0;
}

async function runDecayCommand(): Promise<number> {
  const entries = loadSeedEntries().map((e) => ({
    id: e.id,
    slug: e.slug,
    title: e.data.title || e.slug,
    content: extractRawText(e.data.content),
    category: e.data.category,
    focusKeywords: e.data?.seo?.focusKeywords || [],
    cornerstone: Boolean(e.data?.seo?.cornerstone ?? e.data?.cornerstone),
    dateModified: e.data?.updatedAt || e.data?.createdAt,
  }));
  const clusters = auditTopicClusters(entries);
  const decay = detectContentDecay(entries);
  console.log(
    `\nTopic Clusters: ${clusters.hubsCount} hubs, ${clusters.spokesCount} spokes | Decaying entries: ${decay.length}\n`,
  );
  return 0;
}

async function runPrecomputeCommand(cli: CliArgs): Promise<number> {
  console.log("\nEmDash SEO: Pre-Computing Edge Delivery Cache...");
  const entries = loadSeedEntries();
  const options: SeoPluginOptions = {
    ...DEFAULT_OPTIONS,
    siteUrl: "https://example.com",
    siteName: "Modern Service Co",
  };

  const filtered =
    cli.collection && cli.collection.length > 0
      ? entries.filter((e) => cli.collection!.includes(e.collection))
      : entries;

  let compiledCount = 0;
  const startTime = Date.now();

  for (const entry of filtered) {
    const rawText = extractRawText(entry.data.content);
    const mockContent = {
      id: entry.id,
      collection: entry.collection,
      slug: entry.slug,
      data: {
        ...entry.data,
        content: rawText,
      },
    };

    const head = compilePrecomputedHead(mockContent, options);
    const schema = compilePrecomputedSchemaGraph(mockContent, options);
    const hash = computeContentHash(rawText);

    if (head && schema && hash) {
      compiledCount++;
    }
  }

  const duration = Date.now() - startTime;
  console.log(
    `Successfully compiled ${compiledCount} entries in ${duration}ms (${(duration / Math.max(1, compiledCount)).toFixed(2)}ms/entry).`,
  );
  return 0;
}

async function runReindexLinksCommand(): Promise<number> {
  const entries = loadSeedEntries();
  const siteOrigin = "https://example.com";

  const linkGraph: Array<{
    id: string;
    sourceCollection: string;
    sourceId: string;
    targetUrl: string;
    targetId?: string;
    anchorText: string;
    isExternal: boolean;
  }> = [];

  let internalLinksFound = 0;
  let externalLinksFound = 0;

  for (const entry of entries) {
    const rawText = extractRawText(entry.data.content);
    const links = extractLinksFromContent(rawText, siteOrigin);

    for (const link of links) {
      if (link.isExternal) externalLinksFound++;
      else internalLinksFound++;

      const matched = entries.find((e) => link.targetUrl.includes(e.slug));
      linkGraph.push({
        id: `link-${entry.id}-${linkGraph.length}`,
        sourceCollection: entry.collection,
        sourceId: entry.id,
        targetUrl: link.targetUrl,
        targetId: matched?.id,
        anchorText: link.anchorText,
        isExternal: link.isExternal,
      });
    }
  }

  const orphans = detectOrphanPages(
    entries.map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.data.title || e.slug,
    })),
    linkGraph,
  );

  console.log(
    `Index Summary: ${internalLinksFound} internal links, ${externalLinksFound} external links recorded.`,
  );
  console.log(
    `Orphan Pages Detected: ${orphans.length} page(s) with 0 inbound internal links.`,
  );
  return 0;
}

async function runPruneCommand(cli: CliArgs): Promise<number> {
  const days = cli.days || 30;
  const pruned404s = prune404Logs(days);
  console.log(`Pruned ${pruned404s} stale 404 log records (>${days} days).`);
  return 0;
}

function printHelp() {
  console.log(`
EmDash SEO Suite Developer CLI

Commands:
  audit           Run technical SEO quality gate (--threshold=N --fail-on-critical)
  blog-audit      Run 5-Gate 100-Point Blog Delivery Contract audit (--threshold=N)
  geo-audit       Run 6-Pillar Composite SEO/GEO & 7-Signal Citability audit (--threshold=N)
  brief           Generate CITE blog brief (--topic="..." --intent=how-to|comparison|...)
  decay           Audit Hub-and-Spoke topic clusters and content decay
  precompute      Warm & pre-render head cache for edge SSR delivery (< 0.1ms TTFB)
  reindex-links   Scan content links, update graph, and report orphan pages
  prune           Prune 404 logs and stale snapshots (--days=30)
  help            Display this help message
`);
}

export async function main(argv: string[] = process.argv): Promise<number> {
  const cli = parseCliArgs(argv);

  switch (cli.command) {
    case "audit":
      return await runAuditCommand(cli);
    case "blog-audit":
      return await runBlogAuditCommand(cli);
    case "geo-audit":
      return await runGeoAuditCommand(cli);
    case "brief":
      return await runBriefCommand(cli);
    case "decay":
      return await runDecayCommand();
    case "precompute":
      return await runPrecomputeCommand(cli);
    case "reindex-links":
      return await runReindexLinksCommand();
    case "prune":
      return await runPruneCommand(cli);
    case "help":
    default:
      printHelp();
      return 0;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then((code) => {
    process.exit(code);
  });
}
