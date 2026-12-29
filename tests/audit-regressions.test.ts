import { describe, it, expect } from "bun:test";
import {
  DEFAULT_OPTIONS,
  resolveSeoVariables,
  compilePrecomputedHead,
  compilePrecomputedSchemaGraph,
  matchRedirect,
  handlePageMetadata,
  handleSeoMetaGet,
  handleSeoMetaPut,
  handleV1404s,
  handleV1AuditRun,
  handleV1AuditLatest,
  handleLinkOpportunities,
  handleFuzzyRedirects,
  handleSeoAnswers,
  handleIndexNowFanout,
  renderSchemaMap,
  generateLlmsTxtBody,
  createPlugin,
  handleMarkdownRepresentation,
  handleBlogSkillAudit,
  handleBlogBriefGenerate,
  handleCompositeGeoAudit,
  handleClustersAndDecayAudit,
} from "../packages/emdash-seo/src/index.js";
import {
  cachedProtocol,
  purgeProtocolCache,
} from "../packages/emdash-seo/src/engine/protocol-cache.js";
import {
  renderSitemapCollection,
  generateSitemapXml,
} from "../packages/emdash-seo/src/routes/sitemap.js";
import {
  handleContentAfterUnpublish,
  handleContentAfterDelete,
} from "../packages/emdash-seo/src/hooks/content-hooks.js";

const BASE = DEFAULT_OPTIONS.siteUrl.replace(/\/+$/, "");

function createMemoryKv() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: async (k: string) => store.get(k) ?? null,
    set: async (k: string, v: unknown) => {
      store.set(k, v);
    },
    delete: async (k: string) => store.delete(k),
    list: async (prefix?: string) =>
      Array.from(store.entries())
        .filter(([k]) => !prefix || k.startsWith(prefix))
        .map(([key, value]) => ({ key, value })),
  };
}

describe("Audit regression suite", () => {
  it("escapes <, >, U+2028, and U+2029 in precomputed JSON-LD to prevent XSS", () => {
    const scriptTag = compilePrecomputedSchemaGraph(
      {
        id: "xss-1",
        slug: "xss-test",
        collection: "posts",
        data: {
          title: "Safe </script><script>alert(1)</script> <!-- comment -->",
          content: "<p>Hello\u2028World\u2029</p>",
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(scriptTag).not.toContain("</script><script>");
    expect(scriptTag).not.toContain("<!--");
    expect(scriptTag).toContain("\\u003c/script\\u003e");
    expect(scriptTag).not.toContain("\u2028");
    expect(scriptTag).not.toContain("\u2029");
  });

  it("blocks _cachedHead injection in PUT /v1/meta and recomputes edge cache", async () => {
    const kv = createMemoryKv();
    kv.store.set(
      "seo:cache:sitemap.xml",
      JSON.stringify({ body: "stale", at: Date.now() }),
    );
    const entries = [
      {
        id: "post-1",
        collection: "posts",
        slug: "hello",
        data: { title: "Original", content: "<p>Body</p>", seo: {} },
      },
    ];
    const res = await handleSeoMetaPut(
      {
        user: { role: "admin" },
        params: { collection: "posts", id: "post-1" },
        entries,
        kv,
        input: {
          seo: {
            metaTitle: "Updated Title",
            _cachedHead: "<script>alert('pwned')</script>",
            _cachedSchemaGraph: "<script>alert('pwned')</script>",
          },
        },
      },
      DEFAULT_OPTIONS,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { seo: Record<string, unknown> };
    expect(String(body.seo._cachedHead)).not.toContain("alert('pwned')");
    expect(String(body.seo._cachedHead)).toContain("Updated Title");
    expect(kv.store.has("seo:cache:sitemap.xml")).toBe(false);
  });

  it("enforces role capability guards across non-public API routes", async () => {
    const viewerCtx = {
      user: { role: "viewer" },
      params: { collection: "posts", id: "1" },
      request: new Request(`${BASE}/_emdash/api/seo/v1/404s?target=/old`),
    };
    const checks = [
      await handleSeoMetaGet(viewerCtx, DEFAULT_OPTIONS),
      await handleV1404s(viewerCtx, DEFAULT_OPTIONS),
      await handleV1AuditRun(viewerCtx, DEFAULT_OPTIONS),
      await handleV1AuditLatest(viewerCtx, DEFAULT_OPTIONS),
      await handleLinkOpportunities(viewerCtx, DEFAULT_OPTIONS),
      await handleFuzzyRedirects(viewerCtx, DEFAULT_OPTIONS),
      await handleBlogSkillAudit(viewerCtx, DEFAULT_OPTIONS),
      await handleBlogBriefGenerate(viewerCtx, DEFAULT_OPTIONS),
      await handleCompositeGeoAudit(viewerCtx, DEFAULT_OPTIONS),
      await handleClustersAndDecayAudit(viewerCtx, DEFAULT_OPTIONS),
    ];
    for (const res of checks) {
      expect(res.status).toBe(403);
    }

    const plugin = createPlugin(DEFAULT_OPTIONS);
    const settingsRes = (await plugin.routes["settings"]({
      user: { role: "editor" },
    })) as Response;
    expect(settingsRes.status).toBe(403);
  });

  it("preserves Cache-Control and X-Robots-Tag on protocol cache HIT and purges on unpublish/delete", async () => {
    const kv = createMemoryKv();
    let renders = 0;
    const render = async () => {
      renders++;
      return new Response("<urlset/>", {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "X-Robots-Tag": "noindex",
        },
      });
    };

    const miss = await cachedProtocol({ kv }, "seo:cache:sitemap.xml", render);
    expect(renders).toBe(1);
    expect(miss.headers.get("X-Robots-Tag")).toBe("noindex");

    const hit = await cachedProtocol({ kv }, "seo:cache:sitemap.xml", render);
    expect(renders).toBe(1);
    expect(hit.headers.get("X-Seo-Cache")).toBe("HIT");
    expect(hit.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(hit.headers.get("X-Robots-Tag")).toBe("noindex");

    await handleContentAfterUnpublish({}, { kv }, DEFAULT_OPTIONS, false);
    expect(kv.store.has("seo:cache:sitemap.xml")).toBe(false);

    await cachedProtocol({ kv }, "seo:cache:llms.txt", render);
    await handleContentAfterDelete({}, { kv }, DEFAULT_OPTIONS, false);
    expect(kv.store.has("seo:cache:llms.txt")).toBe(false);

    await cachedProtocol({ kv }, "seo:cache:schemamap.xml", render);
    await purgeProtocolCache({ kv });
    expect(kv.store.has("seo:cache:schemamap.xml")).toBe(false);
  });

  it("fixes redirect ignoreQuery, 410/451 terminal rules, prefix boundaries, and ReDoS guard", () => {
    const rules = [
      {
        pattern: "/blog",
        destination: "/articles",
        comparison: "prefix" as const,
        statusCode: 301,
      },
      {
        pattern: "^/legacy/(\\d+)$",
        destination: "/new/$1",
        comparison: "regex" as const,
        statusCode: 301,
      },
      {
        pattern: "/removed",
        destination: "",
        comparison: "exact" as const,
        statusCode: 410,
      },
      {
        pattern: "(a+)+$",
        destination: "/evil",
        comparison: "regex" as const,
        statusCode: 301,
      },
    ];

    expect(matchRedirect("/blog/post?utm_source=x", rules)?.destination).toBe(
      "/articles/post",
    );
    expect(matchRedirect("/legacy/42?ref=home", rules)?.destination).toBe(
      "/new/42",
    );
    expect(matchRedirect("/blogging", rules)).toBeNull();
    expect(matchRedirect("/removed", rules)?.statusCode).toBe(410);
    expect(matchRedirect("aaaaaaaaaaaaaaaaaaaaaaaaaaaa!", rules)).toBeNull();
  });

  it("handles regex-special separators in resolveSeoVariables without throwing", () => {
    for (const sep of [" :: ", " * ", " >> ", " | ", ""]) {
      const out = resolveSeoVariables(
        "%separator% Hello %separator%",
        { title: "Hello" },
        { defaultSeparator: sep },
      );
      expect(out).toBe("Hello");
    }
  });

  it("filters noIndex entries from llms.txt, schemamap.xml, answers, and markdown, and escapes XML/YAML", async () => {
    const items = [
      {
        id: "pub-1",
        slug: "public-post",
        status: "published",
        data: {
          title: 'Title "Quoted"\nInjected: true',
          content: "<p>Public content.</p>",
          seo: { noIndex: false },
        },
      },
      {
        id: "priv-1",
        slug: "secret-page",
        status: "published",
        data: {
          title: "Secret Page",
          content: "<p>Hidden.</p>",
          seo: { noIndex: true },
        },
      },
    ];
    const ctx = {
      content: {
        list: async () => ({ items }),
        get: async (_col: string, id: string) =>
          items.find((i) => i.id === id) ?? null,
      },
      request: new Request(
        `${BASE}/_emdash/api/seo/v1/markdown?collection=posts&id=pub-1`,
      ),
    };

    const llms = await generateLlmsTxtBody(ctx, DEFAULT_OPTIONS);
    expect(llms).toContain("public-post");
    expect(llms).not.toContain("secret-page");

    const schemaRes = await renderSchemaMap(
      { ...ctx, request: new Request(`${BASE}/schemamap.xml`) },
      DEFAULT_OPTIONS,
    );
    const schemaXml = await schemaRes.text();
    expect(schemaXml).toContain("public-post");
    expect(schemaXml).not.toContain("secret-page");

    const mdRes = await handleMarkdownRepresentation(ctx, DEFAULT_OPTIONS);
    const md = await mdRes.text();
    expect(md).not.toContain("\nInjected: true");

    const hiddenAns = await handleSeoAnswers(
      {
        ...ctx,
        request: new Request(
          `${BASE}/_emdash/api/seo/v1/answers?collection=posts&id=priv-1&q=secret`,
        ),
      },
      DEFAULT_OPTIONS,
    );
    expect(hiddenAns.status).toBe(404);
  });

  it("optimizes renderSitemapCollection to query only the requested collection and emit priority 0.0", async () => {
    const queried: string[] = [];
    const ctx = {
      content: {
        list: async (col: string) => {
          queried.push(col);
          return { items: [] };
        },
      },
    };
    const res = await renderSitemapCollection(ctx, DEFAULT_OPTIONS, "services");
    expect(queried).toEqual(["services"]);
    const xml = await res.text();
    expect(xml).not.toContain("/about/");

    const zeroPriorityXml = generateSitemapXml([
      { loc: `${BASE}/low/`, priority: 0 },
    ]);
    expect(zeroPriorityXml).toContain("<priority>0.0</priority>");
  });

  it("fixes posts og:type, pages canonical path, and dataSeo.noIndex canonical suppression", async () => {
    const postHead = compilePrecomputedHead(
      { collection: "posts", slug: "my-post", data: { title: "My Post" } },
      DEFAULT_OPTIONS,
    );
    expect(postHead).toContain('property="og:type" content="article"');

    const pageHead = compilePrecomputedHead(
      { collection: "pages", slug: "about", data: { title: "About" } },
      DEFAULT_OPTIONS,
    );
    expect(pageHead).toContain(`href="${BASE}/about/"`);
    expect(pageHead).not.toContain("/pages/about/");

    const contribs = await handlePageMetadata(
      {
        page: {
          url: `${BASE}/private/`,
          path: "/private/",
          title: "Private",
          content: {
            id: "p1",
            collection: "pages",
            data: { seo: { noIndex: true } },
          },
        },
      },
      {},
      DEFAULT_OPTIONS,
    );
    expect(
      contribs.some((c) => c.kind === "link" && c.rel === "canonical"),
    ).toBe(false);
  });

  it("does not advance IndexNow fanout snapshot when submission fails", async () => {
    const kv = createMemoryKv();
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response("error", { status: 503 })) as unknown as typeof fetch;
    try {
      const res = await handleIndexNowFanout(
        {
          kv,
          content: {
            list: async (col: string) =>
              col === "posts"
                ? {
                    items: [
                      {
                        slug: "a",
                        updatedAt: "2026-12-01T00:00:00Z",
                        data: {},
                      },
                    ],
                  }
                : { items: [] },
          },
        },
        DEFAULT_OPTIONS,
      );
      const data = (await res.json()) as { success: boolean };
      expect(data.success).toBe(false);
      expect(kv.store.has("seo:sitemap:lastmods")).toBe(false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
