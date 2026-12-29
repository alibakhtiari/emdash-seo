import { describe, it, expect } from "bun:test";
import { createPlugin, seoPlugin } from "../packages/emdash-seo/src/index.js";
import { DEFAULT_OPTIONS } from "../packages/emdash-seo/src/config.js";
import { handleAutoSlugRedirect } from "../packages/emdash-seo/src/engine/slug-redirect.js";
import {
  updateLinkAndKeywordIndex,
  auditLinkAndKeywordIndex,
  loadLinkIndex,
} from "../packages/emdash-seo/src/engine/link-index.js";
import {
  cachedProtocol,
  computeWeakEtag,
} from "../packages/emdash-seo/src/engine/protocol-cache.js";
import {
  handleEditorSeoPanel,
  handleEditorAutofillAction,
} from "../packages/emdash-seo/src/routes/editor-extensions.js";
import { handleSearchTelemetry } from "../packages/emdash-seo/src/routes/api-v1/telemetry.js";
import { analyzeContent } from "../packages/emdash-seo/src/engine/content-analyzer.js";
import { buildAlternateLinks } from "../packages/emdash-seo/src/engine/hreflang.js";
import { buildSocialContributions } from "../packages/emdash-seo/src/engine/metadata-social.js";
import { handleDynamicOgCardSvg } from "../packages/emdash-seo/src/routes/agentic-discovery.js";
import { handleMarkdownRepresentation } from "../packages/emdash-seo/src/routes/agentic-endpoints.js";
import { parseRedirectsCsv } from "../packages/emdash-seo/src/routes/api-v1/redirects.js";
import { runSeoDigest } from "../packages/emdash-seo/src/engine/digest.js";

const TEST_ORIGIN = DEFAULT_OPTIONS.siteUrl.replace(/\/+$/, "");

function createMemKv() {
  const store = new Map<string, unknown>();
  return {
    get: async (k: string) => store.get(k),
    set: async (k: string, v: unknown) => {
      store.set(k, v);
    },
    delete: async (k: string) => store.delete(k),
    list: async (prefix?: string | { prefix?: string }) => {
      const p = typeof prefix === "string" ? prefix : prefix?.prefix || "";
      return Array.from(store.entries())
        .filter(([k]) => k.startsWith(p))
        .map(([key, value]) => ({ key, value }));
    },
  };
}

describe("EmDash 1.8.0 Edge & SEO new features", () => {
  it("auto-creates a 301 redirect via ctx.redirects.create when a published slug changes", async () => {
    const kv = createMemKv();
    const created: Array<Record<string, unknown>> = [];
    const ctx = {
      kv,
      redirects: {
        list: async () => ({ items: created }),
        create: async (rule: Record<string, unknown>) => {
          created.push(rule);
          return rule;
        },
      },
    };

    const first = await handleAutoSlugRedirect(
      {
        id: "post-1",
        collection: "posts",
        content: { id: "post-1", slug: "old-slug", status: "published" },
      },
      ctx,
      DEFAULT_OPTIONS,
    );
    expect(first.created).toBe(false);

    const renamed = await handleAutoSlugRedirect(
      {
        id: "post-1",
        collection: "posts",
        content: { id: "post-1", slug: "new-slug", status: "published" },
      },
      ctx,
      DEFAULT_OPTIONS,
    );
    expect(renamed.created).toBe(true);
    expect(renamed.from).toBe("/posts/old-slug");
    expect(renamed.to).toBe("/posts/new-slug");
    expect(created).toHaveLength(1);
    expect(created[0].type).toBe(301);
  });

  it("emits weak ETag and returns 304 Not Modified when If-None-Match matches", async () => {
    const kv = createMemKv();
    const body = `<urlset><url><loc>${TEST_ORIGIN}/</loc></url></urlset>`;
    const expectedEtag = computeWeakEtag(body);

    const first = await cachedProtocol({ kv }, "seo:cache:sitemap.xml", async () =>
      new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "application/xml",
          "Cache-Control": "public, max-age=3600",
        },
      }),
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("ETag")).toBe(expectedEtag);

    const notMod = await cachedProtocol(
      {
        kv,
        request: new Request(`${TEST_ORIGIN}/sitemap.xml`, {
          headers: { "If-None-Match": expectedEtag },
        }),
      },
      "seo:cache:sitemap.xml",
      async () => new Response("should not render", { status: 200 }),
    );
    expect(notMod.status).toBe(304);
    expect(notMod.headers.get("ETag")).toBe(expectedEtag);
  });

  it("indexes internal links and detects keyword cannibalization and orphan pages", async () => {
    const kv = createMemKv();
    const opts = { ...DEFAULT_OPTIONS, siteUrl: TEST_ORIGIN };

    await updateLinkAndKeywordIndex(
      {
        id: "1",
        collection: "posts",
        content: {
          id: "1",
          slug: "guide-a",
          data: {
            title: "Guide A",
            content: '<p>See <a href="/posts/guide-b">Guide B</a>.</p>',
            seo: { focusKeywords: ["astro seo"] },
          },
        },
      },
      { kv },
      opts,
    );
    const second = await updateLinkAndKeywordIndex(
      {
        id: "2",
        collection: "posts",
        content: {
          id: "2",
          slug: "guide-b",
          data: {
            title: "Guide B",
            content: "<p>Standalone article with no links.</p>",
            seo: { focusKeywords: ["astro seo"] },
          },
        },
      },
      { kv },
      opts,
    );

    expect(second.indexed).toBe(true);
    expect(second.cannibalizingIds).toEqual(["1"]);

    const audit = auditLinkAndKeywordIndex(await loadLinkIndex({ kv }));
    expect(audit.totalIndexed).toBe(2);
    expect(audit.cannibalization).toHaveLength(1);
    expect(audit.cannibalization[0].keyword).toBe("astro seo");
    expect(audit.orphans.map((o) => o.slug)).toEqual(["guide-a"]);
  });

  it("exposes native EmDash 1.8.0 editorPanels and editorActions with draft snapshot evaluation", async () => {
    const plugin = createPlugin();
    const desc = seoPlugin();
    expect(plugin.admin.editorPanels[0].route).toBe("editor/panel");
    expect(plugin.admin.editorActions[0].route).toBe("editor/autofill");
    expect(desc.editorPanels[0].id).toBe("seo-geo-live");
    expect(desc.editorActions[0].id).toBe("seo-autofill");
    expect(plugin.routes["editor/panel"].methods).toContain("POST");
    expect(plugin.routes["editor/autofill"].methods).toContain("POST");

    const panel = await handleEditorSeoPanel(
      {
        input: {
          collection: "posts",
          draft: {
            fields: {
              title: "EmDash SEO Guide",
              slug: "emdash-seo-guide",
              excerpt: "Complete guide to EmDash SEO optimization.",
              content:
                "## What is EmDash SEO?\nEmDash SEO automates metadata and GEO.",
              focus_keyword: "emdash seo",
            },
          },
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(panel.ok).toBe(true);
    expect(typeof panel.seoScore).toBe("number");
    expect(typeof panel.geoScore).toBe("number");

    const autofill = await handleEditorAutofillAction(
      {
        input: {
          collection: "posts",
          draft: {
            fields: {
              title: "Fast Edge SEO",
              slug: "fast-edge-seo",
              content:
                "<p>Edge SEO runs in under 10ms on Cloudflare Workers.</p>",
            },
          },
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(autofill.ok).toBe(true);
    expect((autofill.effect as { type?: string })?.type).toBe("patch-draft");
  });

  it("syncs and retrieves GSC striking-distance queries (pos 4-20) and CrUX CWV telemetry", async () => {
    const kv = createMemKv();
    const postRes = await handleSearchTelemetry(
      {
        kv,
        method: "POST",
        input: {
          source: "gsc",
          queries: [
            {
              query: "astro cms seo",
              page: "/posts/seo",
              position: 7.4,
              impressions: 1200,
              clicks: 36,
            },
            {
              query: "brand name",
              page: "/",
              position: 1.2,
              impressions: 5000,
              clicks: 2000,
            },
          ],
          cwv: { lcpMs: 1450, inpMs: 80, cls: 0.02 },
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(postRes.status).toBe(200);
    const saved = (await postRes.json()) as { stored: number };
    expect(saved.stored).toBe(1);

    const getRes = await handleSearchTelemetry(
      { kv, method: "GET" },
      DEFAULT_OPTIONS,
    );
    const fetched = (await getRes.json()) as {
      opportunities: Array<{ query: string }>;
      telemetry: { cwv?: { lcpMs?: number } };
    };
    expect(fetched.opportunities).toHaveLength(1);
    expect(fetched.opportunities[0].query).toBe("astro cms seo");
    expect(fetched.telemetry.cwv?.lcpMs).toBe(1450);
  });

  it("analyzes Markdown headings, links, and rejects spoofed internal hostnames", () => {
    const spoofUrl = `http://other.invalid/?ref=${new URL(TEST_ORIGIN).hostname}`;
    const report = analyzeContent({
      title: "Markdown SEO Test",
      siteUrl: TEST_ORIGIN,
      focusKeywords: ["markdown seo"],
      content: `## Markdown SEO Heading\nRead [internal](/docs) and [spoof](${spoofUrl}) with ![alt](img.png).`,
    });
    expect(report.metrics.h2Count).toBe(1);
    expect(report.metrics.internalLinkCount).toBe(1);
    expect(report.metrics.externalLinkCount).toBe(1);
  });

  it("hardens SVG OG cards with sandbox CSP, validates hreflang/social URLs, and honors native entry.seo.noIndex", async () => {
    const svgRes = handleDynamicOgCardSvg(
      {
        request: new Request(
          `${TEST_ORIGIN}/_emdash/api/seo/v1/og-card.svg?title=Hello`,
        ),
      },
      DEFAULT_OPTIONS,
    );
    expect(svgRes.headers.get("Content-Security-Policy")).toContain("sandbox");
    expect(svgRes.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const alts = buildAlternateLinks([
      { locale: "en", url: `${TEST_ORIGIN}/en/` },
      { locale: "fr", url: "javascript:alert(1)" },
    ]);
    expect(alts.some((a) => a.href.startsWith("javascript:"))).toBe(false);
    expect(alts.some((a) => a.hreflang === "en")).toBe(true);

    const social = buildSocialContributions({
      siteName: "Test",
      locale: "en_US",
      is404: false,
      fullTitle: "Title",
      ogTitle: "Title",
      description: "Desc",
      canonical: `${TEST_ORIGIN}/`,
      resolvedImage: "javascript:alert(1)",
      keywords: [],
      options: DEFAULT_OPTIONS,
    });
    expect(
      social.some((c) => "property" in c && c.property === "og:image"),
    ).toBe(false);

    const mdRes = await handleMarkdownRepresentation(
      {
        params: { collection: "posts", id: "p1" },
        content: {
          get: async () => ({
            id: "p1",
            slug: "hidden",
            status: "published",
            seo: { noIndex: true },
            data: { title: "Hidden" },
          }),
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(mdRes.status).toBe(404);
  });

  it("rejects unsafe redirect destinations/ReDoS patterns and email header injection in digest", async () => {
    const csv = [
      "pattern,destination,statusCode,comparison",
      "/good,/target,301,exact",
      "/xss,javascript:alert(1),301,exact",
      "/proto,//evil.invalid/path,301,exact",
      "/(a+)+$,/safe,301,regex",
    ].join("\n");
    const parsed = parseRedirectsCsv(csv);
    expect(parsed.map((r) => r.pattern)).toEqual(["/good"]);

    let sent = false;
    const digestRes = await runSeoDigest(
      {
        settings: {
          get: async (k: string) =>
            k === "digest_enabled"
              ? "true"
              : k === "digest_email"
                ? "admin@site.test\r\nBcc: evil@site.test"
                : undefined,
        },
        content: {
          list: async () => ({
            items: [{ id: "1", slug: "post", status: "published", data: { title: "Post" } }],
          }),
        },
        email: {
          send: async () => {
            sent = true;
          },
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(digestRes.emailed).toBe(false);
    expect(sent).toBe(false);
  });
});
