import type { SeoPluginContext } from "../types.js";
/**
 * In-handler SEO capability guard.
 * Route-level `permission: 'seo:manage'` (stamped in index.ts createPlugin)
 * depends on the host honoring it, so handlers call requireSeoCap(ctx)
 * directly at a second layer. Safe no-op shape: ctx without identity info
 * is treated as internal/server-side and allowed; explicit non-privileged
 * roles are rejected with 403. Usage:
 *   const denied = requireSeoCap(ctx);
 *   if (denied) return denied;
 */
export type SeoRoleInput = string | number | null | undefined;

/**
 * Valid `@emdash-cms/auth` Permissions mapped per SEO module.
 * EmDash 1.8.0 validates `routeMeta.permission` against `Permissions` and
 * returns 500 INVALID_PLUGIN_ROUTE for unregistered strings like `"seo:manage"`.
 */
export const SEO_MODULE_PERMISSIONS = {
  settings: "settings:manage",
  redirects: "redirects:manage",
  audit: "content:edit_any",
  meta: "content:edit_any",
  indexnow: "content:edit_any",
  links: "content:edit_any",
} as const;

export type SeoHostPermission =
  (typeof SEO_MODULE_PERMISSIONS)[keyof typeof SEO_MODULE_PERMISSIONS];

/**
 * Normalize EmDash 1.8.0 numeric `RoleLevel` (50=Admin, 40=Editor, 30=Author,
 * 20=Contributor, 10=Subscriber) and legacy string roles into canonical names.
 */
export function normalizeRole(role?: SeoRoleInput): string | null | undefined {
  if (role === undefined || role === null) return role;
  if (typeof role === "number") {
    if (!Number.isFinite(role)) return null;
    if (role >= 50) return "admin";
    if (role >= 40) return "editor";
    if (role >= 30) return "author";
    if (role >= 20) return "contributor";
    return "subscriber";
  }
  return typeof role === "string" ? role : null;
}

export function hasSeoRole(role?: SeoRoleInput): boolean {
  const norm = normalizeRole(role);
  return norm === "admin" || norm === "editor";
}

export type SeoManageModule =
  "settings" | "redirects" | "audit" | "meta" | "indexnow" | "links";

/**
 * Per-module capability check (role-based module access matrix, minimal):
 * admins manage everything; editors manage everything except settings.
 */
export function canManageModule(
  role?: SeoRoleInput,
  module?: SeoManageModule,
): boolean {
  const norm = normalizeRole(role);
  if (norm === "admin") return true;
  if (norm === "editor") return module !== "settings";
  return false;
}

function ctxRole(ctx: SeoPluginContext): string | null | undefined {
  const c = ctx?.user?.role ?? ctx?.actor?.role ?? ctx?.role ?? ctx?.auth?.role;
  return normalizeRole(c as SeoRoleInput);
}

export function requireSeoCap(
  ctx: SeoPluginContext,
): { status: number; body: string } | null {
  const role = ctxRole(ctx);
  if (role === undefined) return null;
  if (hasSeoRole(role)) return null;
  return {
    status: 403,
    body: JSON.stringify({
      error: "Forbidden: admin or editor role required.",
    }),
  };
}

export const ROLE_CAPS_KEY = "seo_role_caps";

export type RoleCapsMap = Record<
  string,
  Partial<Record<SeoManageModule, boolean>>
>;

async function readRoleCaps(
  ctx: SeoPluginContext,
): Promise<RoleCapsMap | null> {
  try {
    let raw: unknown = null;
    if (ctx?.settings?.get) raw = await ctx.settings.get(ROLE_CAPS_KEY);
    else if (ctx?.kv?.get) raw = await ctx.kv.get(`settings:${ROLE_CAPS_KEY}`);
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      return parsed as RoleCapsMap;
  } catch {
    // Fall through to compiled-in defaults
  }
  return null;
}

/**
 * Module-scoped guard honoring the stored role matrix (`seo_role_caps`
 * in settings/KV, edited in Settings → Role Capabilities). Falls back to
 * canManageModule() when nothing is stored. Usage mirrors requireSeoCap.
 */
export async function requireSeoCapFor(
  ctx: SeoPluginContext,
  module: SeoManageModule,
): Promise<{ status: number; body: string } | null> {
  const role = ctxRole(ctx);
  if (role === undefined) return null;
  if (role === "admin") return null;
  if (role !== "editor") {
    return {
      status: 403,
      body: JSON.stringify({
        error: "Forbidden: seo:manage capability required.",
      }),
    };
  }
  const caps = await readRoleCaps(ctx);
  const stored = caps?.editor?.[module];
  const allowed =
    typeof stored === "boolean" ? stored : canManageModule("editor", module);
  if (allowed) return null;
  return {
    status: 403,
    body: JSON.stringify({
      error: `Forbidden: editor role cannot manage ${module}.`,
    }),
  };
}
