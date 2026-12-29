import type {
  SeoHostRedirects,
  SeoHookEvent,
  SeoPluginContext,
  SeoPluginOptions,
} from "../types.js";

const SLUG_MAP_PREFIX = "seo:slug:";

export interface AutoRedirectResult {
  created: boolean;
  from?: string;
  to?: string;
  reason?: string;
}

function resolveEntryPath(collection: string, slug: string): string {
  const cleanSlug = slug.replace(/^\/+|\/+$/g, "");
  if (!cleanSlug) return "/";
  if (collection === "pages") return `/${cleanSlug}`;
  return `/${collection.replace(/^\/+|\/+$/g, "")}/${cleanSlug}`;
}

function getHostRedirects(ctx: SeoPluginContext): SeoHostRedirects | null {
  const r = ctx?.redirects;
  return r && !Array.isArray(r) && typeof r.create === "function" ? r : null;
}

/**
 * Tracks published entry slugs in KV and automatically creates a 301 redirect
 * via EmDash 1.8.0 `ctx.redirects.create()` whenever a published entry's slug changes.
 */
export async function handleAutoSlugRedirect(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  _options?: SeoPluginOptions,
): Promise<AutoRedirectResult> {
  if (!ctx?.kv?.get || !ctx?.kv?.set) {
    return { created: false, reason: "kv-unavailable" };
  }
  const content = event?.content || event?.entry || event;
  const status =
    (content?.status as string | undefined) ||
    (content?.data?.status as string | undefined) ||
    (event?.status as string | undefined);
  if (status && status !== "published") {
    return { created: false, reason: "not-published" };
  }

  const id = String(event?.id || content?.id || content?._id || "").trim();
  const collection = String(
    event?.collection || content?.collection || "posts",
  ).trim();
  const slug = String(
    event?.slug || content?.slug || content?.data?.slug || "",
  ).trim();
  if (!id || !slug) {
    return { created: false, reason: "missing-id-or-slug" };
  }

  const currentPath = resolveEntryPath(collection, slug);
  const kvKey = `${SLUG_MAP_PREFIX}${collection}:${id}`;

  let prevPath = "";
  try {
    const raw = await ctx.kv.get(kvKey);
    if (typeof raw === "string") prevPath = raw.trim();
  } catch {
    return { created: false, reason: "kv-read-error" };
  }

  try {
    await ctx.kv.set(kvKey, currentPath);
  } catch {
    // Non-fatal
  }

  if (!prevPath || prevPath === currentPath) {
    return { created: false, reason: prevPath ? "unchanged" : "initial-record" };
  }

  const hostRedirects = getHostRedirects(ctx);
  if (!hostRedirects?.create) {
    return {
      created: false,
      from: prevPath,
      to: currentPath,
      reason: "redirects-write-unavailable",
    };
  }

  try {
    // Avoid creating duplicate rules for the same source path
    if (typeof hostRedirects.list === "function") {
      const existing = await hostRedirects.list({ limit: 100 });
      const items = Array.isArray(existing) ? existing : existing?.items || [];
      const dup = items.some(
        (r) =>
          String((r as Record<string, unknown>).source || "") === prevPath ||
          String((r as Record<string, unknown>).pattern || "") === prevPath,
      );
      if (dup) {
        return {
          created: false,
          from: prevPath,
          to: currentPath,
          reason: "duplicate-rule",
        };
      }
    }

    await hostRedirects.create({
      source: prevPath,
      destination: currentPath,
      type: 301,
      enabled: true,
      groupName: "auto-slug-change",
    });
    ctx?.log?.info?.("SEO Suite: Auto-created 301 redirect on slug change", {
      from: prevPath,
      to: currentPath,
    });
    return { created: true, from: prevPath, to: currentPath };
  } catch {
    return {
      created: false,
      from: prevPath,
      to: currentPath,
      reason: "redirect-create-failed",
    };
  }
}
