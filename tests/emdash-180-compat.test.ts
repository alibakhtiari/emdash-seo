import { describe, it, expect } from "bun:test";
import {
  createPlugin,
  seoPlugin,
  hasSeoCap,
  hasSeoRole,
  normalizeRole,
  canManageModule,
  requireSeoCap,
  requireSeoCapFor,
  SEO_MANAGE_PERMISSION,
  handlePageMetadata,
  handlePluginUninstall,
  handleContentBeforeSave,
} from "../packages/emdash-seo/src/index.js";
import { handleIndexNowPublished } from "../packages/emdash-seo/src/engine/indexnow.js";
import { handleSeoMetaPut } from "../packages/emdash-seo/src/routes/api-v1/meta.js";
import { collectSitemapEntries } from "../packages/emdash-seo/src/routes/sitemap.js";
import { DEFAULT_OPTIONS } from "../packages/emdash-seo/src/config.js";

const VALID_HOST_PERMISSIONS = new Set([
  "content:edit_any",
  "redirects:manage",
  "settings:manage",
  "plugins:manage",
]);

describe("EmDash 1.8.0 plugin compatibility", () => {
  it("declares only non-deprecated EmDash 1.8.0 capabilities", () => {
    const plugin = createPlugin();
    const descriptor = seoPlugin();

    for (const caps of [plugin.capabilities, descriptor.capabilities]) {
      expect(caps).not.toContain("network:fetch");
      expect(caps).not.toContain("page:inject");
      expect(caps).toContain("network:request");
      expect(caps).toContain("hooks.page-fragments:register");
      expect(caps).toContain("schema:read");
      expect(caps).toContain("redirects:write");
      expect(caps).toContain("bylines:read");
      expect(caps).toContain("taxonomies:read");
    }
  });

  it("stamps only valid @emdash-cms/auth permissions on private routes", () => {
    expect(SEO_MANAGE_PERMISSION).toBe("content:edit_any");
    const plugin = createPlugin({ enableIndexNow: true });
    for (const [path, route] of Object.entries(plugin.routes)) {
      if (!route.public) {
        expect(route.permission, `route ${path}`).toBeTruthy();
        expect(
          VALID_HOST_PERMISSIONS.has(route.permission ?? ""),
          `route ${path} has invalid permission ${route.permission}`,
        ).toBe(true);
      }
    }
  });

  it("marks raw Response public protocol routes with response: raw and cacheControl", () => {
    const plugin = createPlugin({ enableIndexNow: true });
    for (const path of [
      "sitemap.xml",
      "robots.txt",
      "llms.txt",
      "schemamap.xml",
      "_emdash/api/seo/v1/og-card.svg",
      "_emdash/api/seo/v1/markdown",
    ]) {
      const route = plugin.routes[path];
      expect(route).toBeDefined();
      expect(route.public).toBe(true);
      expect(route.response).toBe("raw");
      expect(route.cacheControl).toContain("public");
    }
  });

  it("registers native EmDash 1.8.0 MCP tools backed by private POST JSON routes", () => {
    const plugin = createPlugin();
    expect(plugin.mcp?.tools).toBeDefined();
    for (const [toolName, def] of Object.entries(plugin.mcp.tools)) {
      const route = plugin.routes[def.route];
      expect(route, `MCP tool ${toolName} route ${def.route}`).toBeDefined();
      expect(route.public).toBe(false);
      expect(route.response).not.toBe("raw");
      expect(route.methods).toContain("POST");
      expect(VALID_HOST_PERMISSIONS.has(route.permission ?? "")).toBe(true);
    }
  });

  it("supports numeric EmDash 1.8.0 RoleLevel in auth guards without failing open", async () => {
    expect(normalizeRole(50)).toBe("admin");
    expect(normalizeRole(40)).toBe("editor");
    expect(normalizeRole(30)).toBe("author");
    expect(normalizeRole(10)).toBe("subscriber");

    expect(hasSeoRole(50)).toBe(true);
    expect(hasSeoRole(40)).toBe(true);
    expect(hasSeoCap(30)).toBe(false);
    expect(hasSeoCap(10)).toBe(false);

    expect(canManageModule(50, "settings")).toBe(true);
    expect(canManageModule(40, "settings")).toBe(false);
    expect(canManageModule(40, "audit")).toBe(true);

    expect(requireSeoCap({ user: { role: 50 } })).toBeNull();
    expect(requireSeoCap({ user: { role: 30 } })?.status).toBe(403);
    expect(requireSeoCap({ user: { role: 10 } })?.status).toBe(403);

    expect(
      (await requireSeoCapFor({ user: { role: 40 } }, "settings"))?.status,
    ).toBe(403);
    expect(await requireSeoCapFor({ user: { role: 40 } }, "audit")).toBeNull();
    expect(
      await requireSeoCapFor({ user: { role: 50 } }, "settings"),
    ).toBeNull();
  });

  it("never emits unsupported rel=prev/next links in page:metadata and honors trailingSlash", async () => {
    const allowedRels = new Set([
      "canonical",
      "alternate",
      "author",
      "license",
      "nlweb",
      "site.standard.document",
    ]);
    const contributions = await handlePageMetadata(
      {
        page: {
          url: "https://site.test/blog/page/2",
          path: "/blog/page/2",
          title: "Blog Page 2",
          siteName: "Test",
        },
      },
      { site: { trailingSlash: "never" } },
      { ...DEFAULT_OPTIONS, siteUrl: "https://site.test" },
    );

    const links = contributions.filter((c) => c.kind === "link");
    for (const link of links) {
      expect(allowedRels.has(link.rel)).toBe(true);
    }
    const canonical = links.find((l) => l.rel === "canonical");
    expect(canonical?.href).toBe("https://site.test/blog/page/2");
  });

  it("uses ctx.http.fetch for IndexNow submissions under network:request", async () => {
    let calledWith = "";
    const mockFetch = (async (url: string | URL | Request) => {
      calledWith = String(url);
      return new Response("", { status: 200 });
    }) as typeof fetch;

    await handleIndexNowPublished(
      {
        collection: "posts",
        content: { id: "p1", slug: "hello-world", status: "published" },
      },
      { http: { fetch: mockFetch } },
      {
        ...DEFAULT_OPTIONS,
        siteUrl: "https://site.test",
        enableIndexNow: true,
        indexnowKey: "testkey1234",
      },
    );

    expect(calledWith).toContain("indexnow.org");
  });

  it("syncs core SEO fields to _emdash_seo on meta PUT", async () => {
    const capturedPatches: Array<{ seo?: Record<string, unknown> }> = [];
    const res = await handleSeoMetaPut(
      {
        params: { collection: "posts", id: "1" },
        input: {
          seo: {
            metaTitle: "Custom SEO Title",
            metaDescription: "Custom Description",
            noIndex: true,
          },
        },
        content: {
          get: async () => ({
            id: "1",
            slug: "post-1",
            collection: "posts",
            data: { title: "Post 1" },
          }),
          update: async (_col, _id, patch) => {
            capturedPatches.push(patch as { seo?: Record<string, unknown> });
            return {
              id: "1",
              slug: "post-1",
              collection: "posts",
              data: patch.data ?? {},
            };
          },
        },
      },
      { ...DEFAULT_OPTIONS, siteUrl: "https://site.test" },
    );

    expect(res.status).toBe(200);
    expect(capturedPatches[0]?.seo).toEqual({
      title: "Custom SEO Title",
      description: "Custom Description",
      noIndex: true,
    });
  });

  it("uses ctx.schema.listCollections and ctx.site.trailingSlash in sitemaps", async () => {
    const collected = await collectSitemapEntries(
      {
        site: { trailingSlash: "never" },
        schema: {
          listCollections: async () => [
            { slug: "guides", urlPattern: "/guides/{slug}" },
          ],
        },
        content: {
          list: async () => ({
            items: [
              { id: "g1", slug: "emdash-18", data: { title: "EmDash 1.8" } },
              { id: "g2", slug: "hidden", seo: { noIndex: true }, data: {} },
            ],
          }),
        },
      },
      { ...DEFAULT_OPTIONS, siteUrl: "https://site.test" },
    );

    expect(collected).toHaveLength(1);
    expect(collected[0].entries).toHaveLength(1);
    expect(collected[0].entries[0].loc).toBe(
      "https://site.test/guides/emdash-18",
    );
  });

  it("declares Zod input schemas on all MCP tools and exposes fieldWidgets/adminPages/settingsSchema", () => {
    const plugin = createPlugin();
    const descriptor = seoPlugin();
    const routeNameRe = /^[a-zA-Z0-9][a-zA-Z0-9_\-/]*$/;

    for (const [name, tool] of Object.entries(plugin.mcp.tools)) {
      expect(routeNameRe.test(tool.route), `MCP route ${name}`).toBe(true);
      expect(typeof tool.input?.safeParse, `MCP input ${name}`).toBe(
        "function",
      );
    }

    expect(plugin.admin.fieldWidgets.map((w) => w.name)).toEqual([
      "focus-keyword",
      "seo-suite",
    ]);
    expect(descriptor.fieldWidgets.map((w) => w.name)).toEqual([
      "focus-keyword",
      "seo-suite",
    ]);
    expect(descriptor.settingsSchema.indexnowKey.type).toBe("secret");
    expect(descriptor.allowedHosts).toContain("api.indexnow.org");
    expect(descriptor.adminPages.length).toBe(5);
    expect(plugin.routes["v1/audit/run"]).toBeDefined();
    expect(plugin.routes["sitemap"]).toBeDefined();
    expect(plugin.routes["settings"].methods).toEqual(["GET", "POST"]);
    expect(plugin.routes["settings/export"].methods).toEqual(["GET", "POST"]);
    expect(plugin.routes["schema/map"].methods).toEqual(["GET", "POST"]);
  });

  it("handles EmDash 1.8.0 flat content:beforeSave, deleteData=false uninstall, and preview noindex", async () => {
    const flatResult = (await handleContentBeforeSave(
      {
        slug: "flat-post",
        content: {
          title: "Flat EmDash 1.8 Post",
          content: "<h2>What is EmDash?</h2><p>EmDash is an Astro CMS.</p>",
          focus_keyword: "emdash cms",
        },
      },
      { ...DEFAULT_OPTIONS, siteUrl: "https://site.test" },
    )) as Record<string, unknown>;
    expect((flatResult.seo as { focusKeywords?: string[] })?.focusKeywords).toContain(
      "emdash cms",
    );

    let droppedAny = false;
    const keepRes = await handlePluginUninstall(
      { deleteData: false },
      {
        db: {
          prepare: () => ({ sql: "" }),
          batch: async () => {
            droppedAny = true;
            return [];
          },
        },
      },
    );
    expect(keepRes.ok).toBe(true);
    expect(keepRes.droppedTables).toEqual([]);
    expect(droppedAny).toBe(false);

    const previewMeta = await handlePageMetadata(
      {
        page: {
          url: "https://site.test/posts/draft-preview",
          path: "/posts/draft-preview",
          title: "Draft Preview",
          preview: true,
          content: { id: "d1", collection: "posts", slug: "draft-preview" },
        },
      },
      {
        content: {
          get: async () => ({
            id: "d1",
            slug: "draft-preview",
            data: { title: "Draft Preview", seo: { metaTitle: "Fetched SEO" } },
          }),
        },
      },
      { ...DEFAULT_OPTIONS, siteUrl: "https://site.test" },
    );
    const robots = previewMeta.find(
      (c) => c.kind === "meta" && c.name === "robots",
    );
    expect(robots && "content" in robots ? robots.content : "").toContain(
      "noindex",
    );
    expect(
      previewMeta.some((c) => c.kind === "link" && c.rel === "canonical"),
    ).toBe(false);
  });
});
