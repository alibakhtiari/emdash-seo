import type { SeoPluginContext, SeoPluginOptions } from "../types.js";
import {
  handleStatelessAnalyze,
  handleV1AuditRun,
} from "./api-v1.js";
import {
  handleBlogBriefGenerate,
  handleCompositeGeoAudit,
} from "./agentic-endpoints.js";
import { requireSeoCapFor, SEO_MODULE_PERMISSIONS } from "../engine/auth.js";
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
import { auditCrawlBudget } from "../engine/crawl-budget-auditor.js";
import { validateSchemaGraph } from "../engine/schema-validator.js";
import { flattenRedirectChains } from "../engine/redirect-flattener.js";
import {
  loadRedirectRules,
  persistRedirectRules,
  v1RedirectRules,
} from "./api-v1/state.js";
import type { RegisterRouteFn } from "./settings-routes.js";

/**
 * Registers EmDash 1.8.0 native MCP tool routes (`mcp/*`), PRO diagnostic routes
 * (`v1/cannibalization`, `v1/telemetry`, `v1/refresh-plan`, `v1/crawl-audit`),
 * and native editor draft extensions (`editor/panel`, `editor/autofill`).
 */
export function registerMcpAndProRoutes(
  registerRoute: RegisterRouteFn,
  options: SeoPluginOptions,
): void {
  const auditPerm = SEO_MODULE_PERMISSIONS.audit;

  registerRoute(
    "mcp/analyze",
    async (ctx: SeoPluginContext) =>
      (await handleStatelessAnalyze(ctx, options)).json(),
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/audit",
    async (ctx: SeoPluginContext) =>
      (await handleV1AuditRun(ctx, options)).json(),
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/geo-audit",
    async (ctx: SeoPluginContext) =>
      (await handleCompositeGeoAudit(ctx, options)).json(),
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/blog-brief",
    async (ctx: SeoPluginContext) =>
      (await handleBlogBriefGenerate(ctx, options)).json(),
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/cannibalization",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) return { ok: false, error: "Forbidden" };
      return { ok: true, ...auditLinkAndKeywordIndex(await loadLinkIndex(ctx)) };
    },
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/telemetry",
    async (ctx: SeoPluginContext) =>
      (await handleSearchTelemetry({ ...ctx, method: "POST" }, options)).json(),
    { permission: auditPerm, methods: ["POST"] },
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
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/crawl-audit",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) return { ok: false, error: "Forbidden" };
      const rules = await loadRedirectRules(ctx);
      return { ok: true, ...auditCrawlBudget({ rules, options }) };
    },
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "mcp/schema-validate",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) return { ok: false, error: "Forbidden" };
      const input = (ctx?.input || {}) as {
        graph?: { "@graph"?: Record<string, unknown>[] };
      };
      const target =
        input.graph || (input as { "@graph"?: Record<string, unknown>[] });
      return { ok: true, ...validateSchemaGraph(target) };
    },
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "v1/schema-validate",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) {
        return new Response(denied.body, {
          status: denied.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      const input = (ctx?.input || {}) as {
        graph?: { "@graph"?: Record<string, unknown>[] };
      };
      const target =
        input.graph || (input as { "@graph"?: Record<string, unknown>[] });
      return new Response(
        JSON.stringify({ success: true, ...validateSchemaGraph(target) }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    { permission: auditPerm, response: "raw", methods: ["POST"] },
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
    { permission: auditPerm, response: "raw", methods: ["GET", "POST"] },
  );
  registerRoute(
    "v1/telemetry",
    (ctx: SeoPluginContext) => handleSearchTelemetry(ctx, options),
    { permission: auditPerm, response: "raw", methods: ["GET", "POST"] },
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
    { permission: auditPerm, response: "raw", methods: ["GET", "POST"] },
  );
  registerRoute(
    "v1/crawl-audit",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "audit");
      if (denied) {
        return new Response(denied.body, {
          status: denied.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      const rules = await loadRedirectRules(ctx);
      return new Response(
        JSON.stringify({ success: true, ...auditCrawlBudget({ rules, options }) }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    { permission: auditPerm, response: "raw", methods: ["GET", "POST"] },
  );

  const runFlattenRedirects = async (ctx: SeoPluginContext) => {
    const input = (ctx?.input || {}) as { dryRun?: boolean };
    const dryRun = Boolean(input.dryRun);
    const rules = await loadRedirectRules(ctx);
    const report = flattenRedirectChains(rules);
    if (!dryRun && report.flattenedCount > 0) {
      v1RedirectRules.splice(0, v1RedirectRules.length, ...report.rules);
      await persistRedirectRules(ctx);
    }
    return {
      dryRun,
      flattenedCount: report.flattenedCount,
      changes: report.changes,
      loopsDetected: report.loopsDetected,
    };
  };

  registerRoute(
    "mcp/redirects-flatten",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "redirects");
      if (denied) return { ok: false, error: "Forbidden" };
      return { ok: true, ...(await runFlattenRedirects(ctx)) };
    },
    { permission: SEO_MODULE_PERMISSIONS.redirects, methods: ["POST"] },
  );
  registerRoute(
    "v1/redirects/flatten",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "redirects");
      if (denied) {
        return new Response(denied.body, {
          status: denied.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ success: true, ...(await runFlattenRedirects(ctx)) }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    {
      permission: SEO_MODULE_PERMISSIONS.redirects,
      response: "raw",
      methods: ["POST"],
    },
  );

  registerRoute(
    "editor/panel",
    (ctx: SeoPluginContext) => handleEditorSeoPanel(ctx, options),
    { permission: auditPerm, methods: ["POST"] },
  );
  registerRoute(
    "editor/autofill",
    (ctx: SeoPluginContext) => handleEditorAutofillAction(ctx, options),
    { permission: SEO_MODULE_PERMISSIONS.meta, methods: ["POST"] },
  );
}
