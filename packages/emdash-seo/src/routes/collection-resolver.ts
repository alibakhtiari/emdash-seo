import type { SeoPluginContext } from "../types.js";

export interface ResolvedCollection {
  slug: string;
  label?: string;
  urlPattern?: string;
}

const DEFAULT_COLLECTIONS: ResolvedCollection[] = [
  { slug: "services", label: "Services", urlPattern: "/services/{slug}" },
  { slug: "posts", label: "Articles", urlPattern: "/posts/{slug}" },
  { slug: "pages", label: "Pages", urlPattern: "/{slug}" },
];

/**
 * Discover site collections using EmDash 1.8.0 native `ctx.schema.listCollections()`
 * first, falling back to `ctx.collections`, legacy `SchemaRegistry`, and defaults.
 */
export async function resolveCollections(
  ctx: SeoPluginContext,
  useLegacyRegistry = false,
): Promise<ResolvedCollection[]> {
  if (ctx?.schema?.listCollections) {
    try {
      const cols = await ctx.schema.listCollections();
      if (Array.isArray(cols) && cols.length > 0) return cols;
    } catch {
      // Fall through
    }
  }
  const fromCtx = ctx?.collections || ctx?.content?.collections;
  if (Array.isArray(fromCtx) && fromCtx.length > 0) return fromCtx;

  if (useLegacyRegistry) {
    try {
      const { SchemaRegistry } = await import("emdash");
      const { getDb } = await import("emdash/runtime");
      const db = await getDb?.();
      if (db) {
        const registry = new SchemaRegistry(db);
        const cols = await registry.listCollections();
        if (Array.isArray(cols) && cols.length > 0) return cols;
      }
    } catch {
      // Fall back to defaults
    }
  }
  return DEFAULT_COLLECTIONS;
}
