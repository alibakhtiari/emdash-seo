import { describe, it, expect } from "bun:test";
import { createPlugin } from "../packages/emdash-seo/src/index.js";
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

const ORIGIN = DEFAULT_OPTIONS.siteUrl.replace(/\/+$/, "");

describe("Rank Math PRO / Yoast Premium & 2026 GEO/AEO features", () => {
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
});
