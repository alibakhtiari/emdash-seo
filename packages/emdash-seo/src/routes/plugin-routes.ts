import type {
  SeoPluginContext,
  SeoPluginOptions,
  SeoRouteHandler,
} from "../types.js";
import { handleFuzzyRedirects } from "./api-fuzzy-redirects.js";
import { handleRunAudit, handleGetAudit } from "./api-audit.js";
import {
  handleStatelessAnalyze,
  handleSeoAnswers,
  handleIndexNowFanout,
  handleV1AuditRun,
  handleV1AuditLatest,
  handleV1Redirects,
  handleV1404s,
} from "./api-v1.js";
import {
  handleEmbeddedSkillsManifest,
  handleBlogSkillAudit,
  handleBlogBriefGenerate,
  handleCompositeGeoAudit,
  handleClustersAndDecayAudit,
} from "./agentic-endpoints.js";
import { handleLinkOpportunities } from "./api-v1/links.js";
import {
  handleSeoMetaGet,
  handleSeoMetaPut,
  handleSeoMetaPatch,
} from "./api-v1/meta.js";
import { requireSeoCapFor, SEO_MODULE_PERMISSIONS } from "../engine/auth.js";
import {
  getOrCreateIndexNowKey,
  submitToIndexNow,
  isIndexNowEnabled,
  getIndexNowKeyFileContent,
  renderIndexNowKeyFile,
  INDEXNOW_ENDPOINT,
} from "../engine/indexnow.js";
import {
  registerSettingsRoutes,
  type RouteMetaOpts,
} from "./settings-routes.js";
import {
  registerProtocolRoutes,
  PROTOCOL_CACHE,
  STATIC_ASSET_CACHE,
} from "./protocol-routes.js";
import {
  handleEditorSeoPanel,
  handleEditorAutofillAction,
} from "./editor-extensions.js";
import {
  handleSearchTelemetry,
  loadTelemetrySnapshot,
} from "./api-v1/telemetry.js";
import {
  loadLinkIndex,
  auditLinkAndKeywordIndex,
} from "../engine/link-index.js";
import { buildContentRefreshPlan } from "../engine/refresh-planner.js";

export function createPluginRoutes(
  options: SeoPluginOptions,
): Record<string, SeoRouteHandler> {
  const modRedirects =
    options.modules?.redirects ?? options.enableRedirects ?? true;
  const modIndexNow = isIndexNowEnabled(options);
  const modAuditApi = options.modules?.auditApi ?? true;
  const modFuzzy = options.modules?.fuzzyRedirects ?? true;
  const modSkillsApi = options.modules?.embeddedSkillsApi ?? true;

  const routes: Record<string, SeoRouteHandler> = {};

  const registerRoute = (
    path: string,
    handler: (ctx: SeoPluginContext) => Promise<unknown>,
    meta: RouteMetaOpts = {},
  ) => {
    const routeObj = (async (ctx: SeoPluginContext) =>
      handler(ctx)) as SeoRouteHandler;
    routeObj.handler = handler;
    routeObj.public = meta.public ?? false;
    if (meta.permission) routeObj.permission = meta.permission;
    if (meta.response) routeObj.response = meta.response;
    if (meta.cacheControl && routeObj.public)
      routeObj.cacheControl = meta.cacheControl;
    if (meta.methods) routeObj.methods = meta.methods;

    const clean = path.replace(/^\/+/, "");
    routes[clean] = routeObj;
    routes[`/${clean}`] = routeObj;
  };

  registerProtocolRoutes(registerRoute, options);

  if (modSkillsApi) {
    registerRoute(
      "_emdash/api/seo/v1/skills",
      (ctx: SeoPluginContext) => handleEmbeddedSkillsManifest(ctx, options),
      {
        public: true,
        response: "raw",
        cacheControl: PROTOCOL_CACHE,
        methods: ["GET"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/blog/audit",
      (ctx: SeoPluginContext) => handleBlogSkillAudit(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/blog/brief",
      (ctx: SeoPluginContext) => handleBlogBriefGenerate(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/geo/audit",
      (ctx: SeoPluginContext) => handleCompositeGeoAudit(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/clusters/audit",
      (ctx: SeoPluginContext) => handleClustersAndDecayAudit(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["GET", "POST"],
      },
    );
  }

  if (modFuzzy) {
    registerRoute(
      "_emdash/api/seo/fuzzy-redirects",
      (ctx: SeoPluginContext) => handleFuzzyRedirects(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.redirects,
        response: "raw",
        methods: ["GET", "POST"],
      },
    );
  }

  if (modIndexNow) {
    registerRoute(
      "_emdash/api/seo/indexnow/key",
      async (ctx: SeoPluginContext) => {
        const key = await getOrCreateIndexNowKey(ctx?.kv, options.indexnowKey);
        return new Response(
          JSON.stringify({
            key,
            endpoint: INDEXNOW_ENDPOINT,
            keyFile: getIndexNowKeyFileContent(key),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
      {
        public: true,
        response: "raw",
        cacheControl: STATIC_ASSET_CACHE,
        methods: ["GET"],
      },
    );
    registerRoute(
      "_emdash/api/seo/indexnow/submit",
      async (ctx: SeoPluginContext) => {
        const denied = await requireSeoCapFor(ctx, "indexnow");
        if (denied) {
          return new Response(
            JSON.stringify({
              error: "Forbidden: editor role cannot manage indexnow.",
            }),
            {
              status: denied.status,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        const body = ((ctx?.input as Record<string, unknown> | undefined) ||
          (await (ctx?.request || ctx?.req)?.json?.().catch(() => ({}))) ||
          {}) as Record<string, unknown>;
        const urls = (body.urls as string[]) || [];
        const host = (body.host as string) || new URL(options.siteUrl).hostname;
        const key = await getOrCreateIndexNowKey(ctx?.kv, options.indexnowKey);
        const res = await submitToIndexNow({
          host,
          key,
          urls,
          fetchFn: ctx?.http?.fetch ?? fetch,
        });
        return new Response(JSON.stringify(res), {
          status: res.ok ? 200 : 502,
          headers: { "Content-Type": "application/json" },
        });
      },
      {
        permission: SEO_MODULE_PERMISSIONS.indexnow,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "_emdash/api/seo/indexnow/fanout",
      (ctx: SeoPluginContext) => handleIndexNowFanout(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.indexnow,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "indexnow/key",
      async (ctx: SeoPluginContext) => {
        const key = await getOrCreateIndexNowKey(ctx?.kv, options.indexnowKey);
        return { key, keyFile: getIndexNowKeyFileContent(key) };
      },
      { public: true, cacheControl: STATIC_ASSET_CACHE, methods: ["GET"] },
    );
    registerRoute(
      "_emdash/api/seo/indexnow/key.txt",
      async (ctx: SeoPluginContext) => {
        const key = await getOrCreateIndexNowKey(ctx?.kv, options.indexnowKey);
        return renderIndexNowKeyFile(key);
      },
      {
        public: true,
        response: "raw",
        cacheControl: STATIC_ASSET_CACHE,
        methods: ["GET", "HEAD"],
      },
    );
  }

  if (modAuditApi) {
    registerRoute(
      "_emdash/api/seo/audit",
      (ctx: SeoPluginContext) => handleRunAudit(ctx),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "_emdash/api/seo/audit/latest",
      (ctx: SeoPluginContext) => handleGetAudit(ctx),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["GET"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/audit/run",
      (ctx: SeoPluginContext) => handleV1AuditRun(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["POST"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/audit/latest",
      (ctx: SeoPluginContext) => handleV1AuditLatest(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.audit,
        response: "raw",
        methods: ["GET"],
      },
    );
  }

  registerRoute(
    "_emdash/api/seo/v1/analyze",
    (ctx: SeoPluginContext) => handleStatelessAnalyze(ctx, options),
    {
      permission: SEO_MODULE_PERMISSIONS.audit,
      response: "raw",
      methods: ["POST"],
    },
  );
  registerRoute(
    "_emdash/api/seo/v1/answers",
    (ctx: SeoPluginContext) => handleSeoAnswers(ctx, options),
    {
      public: true,
      response: "raw",
      cacheControl: PROTOCOL_CACHE,
      methods: ["GET"],
    },
  );
  registerRoute(
    "_emdash/api/seo/v1/links/opportunities",
    (ctx: SeoPluginContext) => handleLinkOpportunities(ctx, options),
    {
      permission: SEO_MODULE_PERMISSIONS.links,
      response: "raw",
      methods: ["GET", "POST"],
    },
  );
  registerRoute(
    "_emdash/api/seo/v1/meta",
    (ctx: SeoPluginContext) => {
      const req = ctx?.request || ctx?.req;
      const method = (req?.method || ctx?.method || "GET").toUpperCase();
      if (method === "PUT") return handleSeoMetaPut(ctx, options);
      if (method === "PATCH") return handleSeoMetaPatch(ctx, options);
      return handleSeoMetaGet(ctx, options);
    },
    {
      permission: SEO_MODULE_PERMISSIONS.meta,
      response: "raw",
      methods: ["GET", "PUT", "PATCH"],
    },
  );
  if (modRedirects) {
    registerRoute(
      "_emdash/api/seo/v1/redirects",
      (ctx: SeoPluginContext) => handleV1Redirects(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.redirects,
        response: "raw",
        methods: ["GET", "POST", "PUT", "DELETE"],
      },
    );
    registerRoute(
      "_emdash/api/seo/v1/404s",
      (ctx: SeoPluginContext) => handleV1404s(ctx, options),
      {
        permission: SEO_MODULE_PERMISSIONS.redirects,
        response: "raw",
        methods: ["GET", "POST"],
      },
    );
  }

  // Native JSON-returning MCP-compatible routes for EmDash 1.8.0 /_emdash/api/mcp
  registerRoute(
    "mcp/analyze",
    async (ctx: SeoPluginContext) =>
      (await handleStatelessAnalyze(ctx, options)).json(),
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "mcp/audit",
    async (ctx: SeoPluginContext) =>
      (await handleV1AuditRun(ctx, options)).json(),
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "mcp/geo-audit",
    async (ctx: SeoPluginContext) =>
      (await handleCompositeGeoAudit(ctx, options)).json(),
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "mcp/blog-brief",
    async (ctx: SeoPluginContext) =>
      (await handleBlogBriefGenerate(ctx, options)).json(),
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "mcp/cannibalization",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) return { ok: false, error: "Forbidden" };
      return { ok: true, ...auditLinkAndKeywordIndex(await loadLinkIndex(ctx)) };
    },
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "mcp/telemetry",
    async (ctx: SeoPluginContext) =>
      (await handleSearchTelemetry({ ...ctx, method: "POST" }, options)).json(),
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "mcp/refresh-plan",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) return { ok: false, error: "Forbidden" };
      const [idx, tel] = await Promise.all([
        loadLinkIndex(ctx),
        loadTelemetrySnapshot(ctx),
      ]);
      return { ok: true, ...buildContentRefreshPlan(idx, tel) };
    },
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "v1/refresh-plan",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) {
        return new Response(denied.body, {
          status: denied.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      const [idx, tel] = await Promise.all([
        loadLinkIndex(ctx),
        loadTelemetrySnapshot(ctx),
      ]);
      return new Response(
        JSON.stringify({ success: true, ...buildContentRefreshPlan(idx, tel) }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    { permission: SEO_MODULE_PERMISSIONS.audit, response: "raw", methods: ["GET", "POST"] },
  );
  registerRoute(
    "v1/cannibalization",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) {
        return new Response(denied.body, {
          status: denied.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          success: true,
          ...auditLinkAndKeywordIndex(await loadLinkIndex(ctx)),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    { permission: SEO_MODULE_PERMISSIONS.audit, response: "raw", methods: ["GET", "POST"] },
  );
  registerRoute(
    "v1/telemetry",
    (ctx: SeoPluginContext) => handleSearchTelemetry(ctx, options),
    { permission: SEO_MODULE_PERMISSIONS.audit, response: "raw", methods: ["GET", "POST"] },
  );
  registerRoute(
    "editor/panel",
    (ctx: SeoPluginContext) => handleEditorSeoPanel(ctx, options),
    { permission: SEO_MODULE_PERMISSIONS.audit, methods: ["POST"] },
  );
  registerRoute(
    "editor/autofill",
    (ctx: SeoPluginContext) => handleEditorAutofillAction(ctx, options),
    { permission: SEO_MODULE_PERMISSIONS.meta, methods: ["POST"] },
  );

  registerSettingsRoutes(registerRoute, options);

  // Register clean routeNameSchema-compliant aliases (^[a-zA-Z0-9][a-zA-Z0-9_\-/]*$)
  // alongside legacy dotted/_emdash paths so EmDash 1.8.0 plugin route mounting works cleanly.
  const aliasPairs: Array<[string, string]> = [
    ["sitemap", "sitemap.xml"],
    ["sitemap-index", "sitemap-index.xml"],
    ["sitemap-news", "sitemap-news.xml"],
    ["robots", "robots.txt"],
    ["llms", "llms.txt"],
    ["llms-full", "llms-full.txt"],
    ["schema-map", "schemamap.xml"],
    ["fuzzy-redirects", "_emdash/api/seo/fuzzy-redirects"],
    ["v1/audit/run", "_emdash/api/seo/v1/audit/run"],
    ["v1/audit/latest", "_emdash/api/seo/v1/audit/latest"],
    ["v1/analyze", "_emdash/api/seo/v1/analyze"],
    ["v1/answers", "_emdash/api/seo/v1/answers"],
    ["v1/links/opportunities", "_emdash/api/seo/v1/links/opportunities"],
    ["v1/meta", "_emdash/api/seo/v1/meta"],
    ["v1/redirects", "_emdash/api/seo/v1/redirects"],
    ["v1/404s", "_emdash/api/seo/v1/404s"],
    ["v1/skills", "_emdash/api/seo/v1/skills"],
    ["v1/blog/audit", "_emdash/api/seo/v1/blog/audit"],
    ["v1/blog/brief", "_emdash/api/seo/v1/blog/brief"],
    ["v1/geo/audit", "_emdash/api/seo/v1/geo/audit"],
    ["v1/clusters/audit", "_emdash/api/seo/v1/clusters/audit"],
    ["v1/markdown", "_emdash/api/seo/v1/markdown"],
    ["v1/og-card", "_emdash/api/seo/v1/og-card.svg"],
    ["v1/agent-manifest", "_emdash/api/seo/v1/agent-manifest"],
    ["indexnow/submit", "_emdash/api/seo/indexnow/submit"],
    ["indexnow/fanout", "_emdash/api/seo/indexnow/fanout"],
  ];
  for (const [cleanAlias, legacyKey] of aliasPairs) {
    if (routes[legacyKey] && !routes[cleanAlias]) {
      routes[cleanAlias] = routes[legacyKey];
    }
  }

  return routes;
}
