import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings } from "emdash";
import { DEFAULT_OPTIONS, type SeoPluginOptions } from "@emdash/plugin-seo";
import type {
  SeoContentEntry,
  SeoPluginContext,
} from "../../packages/emdash-seo/src/types.js";
import { resolveBlogSiteIdentity } from "./site-identity";

export async function buildSeoEndpointContext(
  request: Request,
  site: URL | undefined,
  url: URL,
): Promise<{ ctx: SeoPluginContext; options: SeoPluginOptions }> {
  const siteUrl = (site?.href ?? url.origin).replace(/\/+$/, "");
  const settings = await getSiteSettings().catch(() => null);
  const { siteTitle, siteTagline } = resolveBlogSiteIdentity(settings);

  const options: SeoPluginOptions = {
    ...DEFAULT_OPTIONS,
    siteUrl,
    siteName: siteTitle || DEFAULT_OPTIONS.siteName,
    defaultDescription: siteTagline || DEFAULT_OPTIONS.defaultDescription,
    enableSitemap: true,
    enableRobots: true,
    enableLlmsTxt: true,
    enableSchemaMap: true,
    enableAgentManifest: true,
  };

  const ctx: SeoPluginContext = {
    request,
    site: { url: siteUrl, name: options.siteName },
    content: {
      list: async (collection: string, opts?: { limit?: number }) => {
        try {
          const { entries } = await getEmDashCollection(
            collection as "posts" | "pages",
            { limit: opts?.limit ?? 100 },
          );
          const items: SeoContentEntry[] = entries.map((e) => {
            const raw = e as unknown as Record<string, unknown>;
            const data = (e.data ?? {}) as Record<string, unknown>;
            return {
              id: e.id,
              slug:
                (typeof raw.slug === "string" && raw.slug) ||
                (typeof data.slug === "string" && data.slug) ||
                e.id,
              collection,
              status: "published",
              data,
              updatedAt:
                data.updatedAt instanceof Date
                  ? data.updatedAt.toISOString()
                  : typeof data.updatedAt === "string"
                    ? data.updatedAt
                    : undefined,
              createdAt:
                data.publishedAt instanceof Date
                  ? data.publishedAt.toISOString()
                  : typeof data.publishedAt === "string"
                    ? data.publishedAt
                    : undefined,
            };
          });
          return { items };
        } catch {
          return { items: [] };
        }
      },
    },
  };

  return { ctx, options };
}

/** Wraps a GET APIRoute so crawlers issuing HEAD receive matching status and headers. */
export function toHeadHandler(getHandler: APIRoute): APIRoute {
  return async (context) => {
    const res = await getHandler(context);
    return new Response(null, { status: res.status, headers: res.headers });
  };
}
