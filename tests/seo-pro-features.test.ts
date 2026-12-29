import { describe, it, expect } from "bun:test";
import {
  createPlugin,
  validateSchemaGraph,
  evaluateKeywordDistribution,
  flattenRedirectChains,
  renderSitemapIndex,
  renderRobotsAsync,
} from "../packages/emdash-seo/src/index.js";
import { DEFAULT_OPTIONS } from "../packages/emdash-seo/src/config.js";
import {
  measureSerpTitlePx,
  evaluateSerpPixelFit,
  truncateToPixelWidth,
} from "../packages/emdash-seo/src/engine/serp-pixel-width.js";
import {
  buildVideoObjectNode,
  buildCourseNode,
  buildEventNode,
  buildReviewNode,
  buildGroundedEntityNode,
} from "../packages/emdash-seo/src/engine/schema-pro-nodes.js";
import { buildSeoHttpHeaders } from "../packages/emdash-seo/src/engine/http-seo-headers.js";
import { auditGeoCitationReadiness } from "../packages/emdash-seo/src/engine/geo-citation-readiness.js";
import { buildContentRefreshPlan } from "../packages/emdash-seo/src/engine/refresh-planner.js";
import { handleMarkdownRepresentation } from "../packages/emdash-seo/src/routes/agentic-endpoints.js";
import {
  filenameToAlt,
  auditImageSeoAndCwv,
} from "../packages/emdash-seo/src/engine/image-seo.js";
import { auditCrawlBudget } from "../packages/emdash-seo/src/engine/crawl-budget-auditor.js";
import { buildConnectedSchemaGraph } from "../packages/emdash-seo/src/engine/schema-builder.js";

const ORIGIN = DEFAULT_OPTIONS.siteUrl.replace(/\/+$/, "");

describe("Advanced SEO, AEO & GEO suite features", () => {
  it("measures proportional SERP pixel widths and truncates cleanly at word boundaries", () => {
    const narrow = measureSerpTitlePx("iiiiiiiiii");
    const wide = measureSerpTitlePx("WWWWWWWWWW");
    expect(wide).toBeGreaterThan(narrow * 3);

    const fit = evaluateSerpPixelFit(
      "EmDash CMS Edge SEO Guide for Astro 7",
      "Learn how to configure edge sitemaps, schema graphs, and GEO citability on Cloudflare Workers in under 10ms.",
    );
    expect(fit.titleStatus).toBe("optimal");
    expect(fit.descriptionStatus).toBe("optimal");

    const longTitle =
      "Comprehensive Enterprise Search Engine Optimization and Generative Engine Optimization Architecture Guide for Modern Edge Websites";
    const truncated = truncateToPixelWidth(longTitle, 580, 20);
    expect(truncated.endsWith("...")).toBe(true);
    expect(measureSerpTitlePx(truncated)).toBeLessThanOrEqual(580);
  });

  it("builds PRO rich-result schema nodes (VideoObject, Course, Event, Review, GroundedEntity)", () => {
    const video = buildVideoObjectNode(
      {
        name: "EmDash SEO Walkthrough",
        description: "Demo video",
        thumbnailUrl: `${ORIGIN}/thumb.jpg`,
        uploadDate: "2026-12-01",
        duration: "PT3M15S",
      },
      `${ORIGIN}/posts/demo/`,
      ORIGIN,
    );
    expect(video["@type"]).toBe("VideoObject");
    expect(video.duration).toBe("PT3M15S");

    const course = buildCourseNode(
      {
        name: "Edge SEO Mastery",
        description: "Hands-on course",
        providerName: "WebABC",
        courseMode: "online",
        price: 99,
      },
      `${ORIGIN}/courses/edge-seo/`,
      ORIGIN,
    );
    expect(course["@type"]).toBe("Course");

    const event = buildEventNode(
      {
        name: "GEO Summit 2026",
        startDate: "2026-11-15T10:00:00Z",
        attendanceMode: "online",
      },
      `${ORIGIN}/events/geo-summit/`,
      ORIGIN,
    );
    expect(event["@type"]).toBe("Event");

    const review = buildReviewNode(
      { itemName: "EmDash SEO", ratingValue: 4.9, authorName: "Ali" },
      `${ORIGIN}/reviews/emdash-seo/`,
    );
    expect(review["@type"]).toBe("Review");

    const entity = buildGroundedEntityNode({
      name: "Astro",
      sameAs: [`${ORIGIN}/wiki/astro`, "javascript:alert(1)"],
    });
    expect(entity.sameAs).toBe(`${ORIGIN}/wiki/astro`);
  });

  it("builds HTTP Link canonical and X-Robots-Tag headers and attaches Link to Markdown export", async () => {
    const headers = buildSeoHttpHeaders({
      canonicalUrl: `${ORIGIN}/posts/edge-seo/`,
      maxImagePreview: "large",
      maxSnippet: -1,
    });
    expect(headers.Link).toContain('rel="canonical"');
    expect(headers["X-Robots-Tag"]).toBe("max-image-preview:large, max-snippet:-1");

    const mdRes = await handleMarkdownRepresentation(
      {
        params: { collection: "posts", id: "p1" },
        content: {
          get: async () => ({
            id: "p1",
            slug: "edge-seo",
            status: "published",
            data: { title: "Edge SEO", content: "<p>Fast edge SEO.</p>" },
          }),
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("Link")).toContain('rel="canonical"');
  });

  it("audits 2026 GEO citation readiness (direct answer, tables, lists, citations, freshness, facts)", () => {
    const strongDoc = [
      "Edge SEO is an architecture that computes metadata, JSON-LD, and sitemaps directly at the CDN edge, reducing TTFB by 65% and keeping p99 latency under 10ms in 2026.",
      "",
      "| Metric | Origin | Edge |",
      "| --- | --- | --- |",
      "| TTFB | 240ms | 18ms |",
      "",
      "- Sub-10ms Worker execution",
      "- Automated ETag 304 caching",
      "",
      `References: ${ORIGIN}/docs.spec.org and ${ORIGIN}/schema.org/Article`,
    ].join("\n");

    const report = auditGeoCitationReadiness(strongDoc, { currentYear: 2026 });
    expect(report.score).toBeGreaterThanOrEqual(75);
    expect(report.grade).toBe("Citation-Ready");
    expect(report.signals.tableCount).toBe(1);
    expect(report.signals.listCount).toBeGreaterThanOrEqual(1);
    expect(report.signals.hasFreshnessSignal).toBe(true);
  });

  it("builds a prioritized P0/P1/P2 content refresh plan and registers plan_content_refresh MCP tool", () => {
    const plugin = createPlugin();
    expect(plugin.mcp.tools.plan_content_refresh).toBeDefined();
    expect(plugin.routes["mcp/refresh-plan"].methods).toContain("POST");
    expect(plugin.routes["v1/refresh-plan"]).toBeDefined();

    const oldDate = new Date(Date.now() - 220 * 86_400_000).toISOString();
    const plan = buildContentRefreshPlan(
      {
        "posts:1": {
          id: "1",
          collection: "posts",
          slug: "edge-seo",
          path: "/posts/edge-seo",
          title: "Edge SEO Guide",
          focusKeyword: "edge seo",
          outboundPaths: [],
          updatedAt: oldDate,
        },
        "posts:2": {
          id: "2",
          collection: "posts",
          slug: "edge-seo-tips",
          path: "/posts/edge-seo-tips",
          title: "Edge SEO Tips",
          focusKeyword: "edge seo",
          outboundPaths: ["/posts/edge-seo"],
          updatedAt: new Date().toISOString(),
        },
      },
      {
        syncedAt: new Date().toISOString(),
        source: "gsc",
        strikingDistance: [
          {
            query: "cloudflare edge seo",
            page: "/posts/edge-seo",
            position: 6.2,
            impressions: 2400,
            clicks: 70,
          },
        ],
      },
    );

    expect(plan.p0Count).toBeGreaterThanOrEqual(1);
    expect(plan.items[0].priority).toBe("P0");
    expect(plan.items[0].page).toBe("/posts/edge-seo");
  });

  it("generates clean filename alt text and audits Image SEO + CWV (LCP/CLS)", () => {
    expect(filenameToAlt("/media/edge-seo-diagram-8f3a9c12.webp")).toBe(
      "Edge Seo Diagram",
    );
    expect(filenameToAlt("/media/IMG_4421.jpg", "EmDash Guide", "edge seo")).toBe(
      "EmDash Guide - edge seo",
    );

    const report = auditImageSeoAndCwv(
      '<img src="/hero.webp" loading="lazy" /><img src="/chart.png" alt="Chart" width="800" height="400" loading="lazy" decoding="async" />',
      { title: "Edge SEO", focusKeyword: "cloudflare" },
    );
    expect(report.totalImages).toBe(2);
    expect(report.issues.some((i) => i.code === "missing_alt")).toBe(true);
    expect(report.issues.some((i) => i.code === "missing_dimensions")).toBe(true);
    expect(report.issues.some((i) => i.code === "hero_lazy_lcp")).toBe(true);
  });

  it("audits crawl budget traps and wires Course/Event/VideoObject/Review into connected @graph", () => {
    const plugin = createPlugin();
    expect(plugin.mcp.tools.audit_crawl_budget).toBeDefined();
    expect(plugin.routes["v1/crawl-audit"]).toBeDefined();

    const crawl = auditCrawlBudget({
      rules: [
        { id: "1", pattern: "/a", destination: "/b", statusCode: 301, comparison: "exact", status: "active" },
        { id: "2", pattern: "/b", destination: "/c", statusCode: 301, comparison: "exact", status: "active" },
      ],
      options: { ...DEFAULT_OPTIONS, aiCrawlerPolicy: "block-all", enableLlmsTxt: true },
      sitemapUrls: [`${ORIGIN}/secret/`],
      noIndexUrls: [`${ORIGIN}/secret/`],
    });
    expect(crawl.issues.some((i) => i.code === "redirect_chain")).toBe(true);
    expect(crawl.issues.some((i) => i.code === "ai_policy_conflict")).toBe(true);
    expect(crawl.issues.some((i) => i.code === "sitemap_noindex_leak")).toBe(true);

    const graph = buildConnectedSchemaGraph({
      siteUrl: ORIGIN,
      siteName: "WebABC",
      canonicalUrl: `${ORIGIN}/courses/edge-seo/`,
      title: "Edge SEO Course",
      description: "Master edge SEO",
      seo: {
        focusKeywords: ["edge seo"],
        noIndex: false,
        noFollow: false,
        schemaType: "Course",
      },
    });
    expect(graph["@graph"].some((n) => n["@type"] === "Course")).toBe(true);
  });

  it("validates JSON-LD @graph rich-result requirements and multi-keyword distribution/stuffing", () => {
    const plugin = createPlugin();
    expect(plugin.mcp.tools.validate_schema).toBeDefined();
    expect(plugin.routes["v1/schema-validate"]).toBeDefined();
    expect(typeof renderSitemapIndex).toBe("function");
    expect(typeof renderRobotsAsync).toBe("function");

    const invalid = validateSchemaGraph({
      "@graph": [
        {
          "@type": "Article",
          "@id": `${ORIGIN}/#article`,
          isPartOf: { "@id": `${ORIGIN}/#missing` },
        },
      ],
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors).toBeGreaterThanOrEqual(2);
    expect(invalid.issues.some((i) => i.field === "isPartOf")).toBe(true);

    const stuffed = evaluateKeywordDistribution({
      title: "Edge SEO Guide",
      slug: "edge-seo-guide",
      content:
        "## Edge SEO\nedge seo edge seo edge seo edge seo edge seo edge seo edge seo edge seo.",
      focusKeywords: ["edge seo", "cloudflare workers"],
    });
    expect(stuffed.keywords[0].status).toBe("stuffed");
    expect(stuffed.keywords[1].status).toBe("missing");
    expect(stuffed.recommendations.some((r) => r.includes("stuffing"))).toBe(
      true,
    );
  });

  it("flattens multi-hop redirect chains, preserves terminal 410s, and guards loops", () => {
    const plugin = createPlugin();
    expect(plugin.mcp.tools.flatten_redirect_chains).toBeDefined();
    expect(plugin.routes["mcp/redirects-flatten"].methods).toContain("POST");
    expect(plugin.routes["v1/redirects/flatten"]).toBeDefined();

    const report = flattenRedirectChains([
      { id: "r1", pattern: "/old", destination: "/mid", statusCode: 301, comparison: "exact", status: "active" },
      { id: "r2", pattern: "/mid", destination: "/final", statusCode: 301, comparison: "exact", status: "active" },
      { id: "r3", pattern: "/legacy", destination: "/gone", statusCode: 301, comparison: "exact", status: "active" },
      { id: "r4", pattern: "/gone", destination: "", statusCode: 410, comparison: "exact", status: "active" },
      { id: "r5", pattern: "/loop-a", destination: "/loop-b", statusCode: 301, comparison: "exact", status: "active" },
      { id: "r6", pattern: "/loop-b", destination: "/loop-a", statusCode: 301, comparison: "exact", status: "active" },
    ]);

    expect(report.flattenedCount).toBe(2);
    expect(report.rules.find((r) => r.id === "r1")?.destination).toBe("/final");
    expect(report.rules.find((r) => r.id === "r3")?.statusCode).toBe(410);
    expect(report.rules.find((r) => r.id === "r3")?.destination).toBe("");
    expect(report.loopsDetected).toContain("/loop-a");
    expect(report.rules.find((r) => r.id === "r5")?.destination).toBe("/loop-b");
  });

  it("excludes native item.seo.noIndex from llms.txt and schema-map and sets X-Robots-Tag", async () => {
    const { renderLlmsTxtAsync, listPublishedSchemaUrls } = await import(
      "../packages/emdash-seo/src/index.js"
    );
    const mockCtx = {
      content: {
        list: async (collection: string) =>
          collection === "posts"
            ? {
                items: [
                  {
                    id: "pub-1",
                    slug: "public-post",
                    status: "published",
                    data: { title: "Public Post", excerpt: "Visible" },
                  },
                  {
                    id: "priv-1",
                    slug: "hidden-post",
                    status: "published",
                    seo: { noIndex: true },
                    data: { title: "Hidden Post", excerpt: "Should not appear" },
                  },
                ],
              }
            : { items: [] },
      },
    };
    const llmsRes = await renderLlmsTxtAsync(mockCtx, DEFAULT_OPTIONS);
    expect(llmsRes.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    const llmsBody = await llmsRes.text();
    expect(llmsBody).toContain("public-post");
    expect(llmsBody).not.toContain("hidden-post");

    const schemaUrls = await listPublishedSchemaUrls(mockCtx, DEFAULT_OPTIONS);
    expect(schemaUrls.some((u) => u.url.includes("public-post"))).toBe(true);
    expect(schemaUrls.some((u) => u.url.includes("hidden-post"))).toBe(false);
  });
});
