import type { SeoPluginContext, SeoPluginOptions } from "../types.js";
import { requireSeoCapFor, SEO_MODULE_PERMISSIONS } from "../engine/auth.js";
import { purgeProtocolCache } from "../engine/protocol-cache.js";

export type RouteMetaOpts = {
  public?: boolean;
  permission?: string;
  response?: "raw" | "json";
  cacheControl?: string;
  methods?: Array<"GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE">;
};

export type RegisterRouteFn = (
  path: string,
  handler: (ctx: SeoPluginContext) => Promise<unknown>,
  meta?: RouteMetaOpts,
) => void;

async function readBody(
  ctx: SeoPluginContext,
): Promise<Record<string, unknown>> {
  if (ctx?.input && typeof ctx.input === "object") {
    return ctx.input as Record<string, unknown>;
  }
  try {
    const req = ctx?.request || ctx?.req;
    const parsed = await req?.json?.();
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // EmDash 1.8.0 pre-consumes request body into ctx.input
  }
  return {};
}

async function readAllSettings(
  ctx: SeoPluginContext,
): Promise<Record<string, string>> {
  const settings: Record<string, string> = {};
  try {
    if (ctx?.settings?.list) {
      const entries = await ctx.settings.list();
      for (const { key, value } of entries) {
        settings[key] = typeof value === "string" ? value : String(value);
      }
    } else if (ctx?.kv?.list) {
      const raw = await ctx.kv.list("settings:");
      const entries = Array.isArray(raw) ? raw : [];
      for (const { key, value } of entries) {
        const k = String(key).replace("settings:", "");
        settings[k] = typeof value === "string" ? value : String(value);
      }
    }
  } catch {
    // Fallback
  }
  return settings;
}

export function registerSettingsRoutes(
  registerRoute: RegisterRouteFn,
  options: SeoPluginOptions,
): void {
  const perm = SEO_MODULE_PERMISSIONS.settings;

  registerRoute(
    "settings",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "settings");
      if (denied) {
        return new Response(
          JSON.stringify({ error: "Forbidden: settings:manage required." }),
          {
            status: denied.status,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return { settings: await readAllSettings(ctx) };
    },
    { permission: perm, methods: ["GET", "POST"] },
  );

  registerRoute(
    "settings/save",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "settings");
      if (denied) {
        return new Response(
          JSON.stringify({ error: "Forbidden: settings:manage required." }),
          {
            status: denied.status,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      const body = await readBody(ctx);
      const settings = (body.settings as Record<string, unknown>) || {};
      try {
        if (ctx?.settings?.set) {
          for (const [key, value] of Object.entries(settings)) {
            await ctx.settings.set(key, value);
          }
        } else if (ctx?.kv?.set) {
          for (const [key, value] of Object.entries(settings)) {
            await ctx.kv.set(`settings:${key}`, value);
          }
        }
      } catch {
        // Fallback
      }
      await purgeProtocolCache(ctx);
      return { ok: true };
    },
    { permission: perm, methods: ["POST"] },
  );

  registerRoute(
    "settings/export",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "settings");
      if (denied) {
        return new Response(
          JSON.stringify({ error: "Forbidden: settings:manage required." }),
          {
            status: denied.status,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      const { indexnowKey: _omit, ...publicOptions } =
        options as unknown as Record<string, unknown>;
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: await readAllSettings(ctx),
        options: publicOptions,
      };
    },
    { permission: perm, methods: ["GET", "POST"] },
  );

  registerRoute(
    "settings/import",
    async (ctx: SeoPluginContext) => {
      const denied = await requireSeoCapFor(ctx, "settings");
      if (denied) {
        return new Response(
          JSON.stringify({ error: "Forbidden: settings:manage required." }),
          {
            status: denied.status,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      const body = await readBody(ctx);
      const incoming = body.settings || body;
      if (
        !incoming ||
        typeof incoming !== "object" ||
        Array.isArray(incoming)
      ) {
        return { ok: false, error: "Expected { settings: { key: value } }." };
      }
      let applied = 0;
      try {
        for (const [key, value] of Object.entries(incoming)) {
          if (typeof key !== "string" || key.length === 0 || key.length > 120)
            continue;
          const str = typeof value === "string" ? value : String(value ?? "");
          if (str.length > 20000) continue;
          if (ctx?.settings?.set) await ctx.settings.set(key, str);
          else if (ctx?.kv?.set) await ctx.kv.set(`settings:${key}`, str);
          else break;
          applied++;
        }
      } catch {
        // Partial application reported below
      }
      await purgeProtocolCache(ctx);
      return { ok: true, applied };
    },
    { permission: perm, methods: ["POST"] },
  );
}
