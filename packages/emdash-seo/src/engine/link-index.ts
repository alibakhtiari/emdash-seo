import type {
  SeoHookEvent,
  SeoPluginContext,
  SeoPluginOptions,
} from "../types.js";
import { extractLinksFromContent } from "./link-analyzer.js";

export const LINK_INDEX_KV_KEY = "seo:linkidx:v1";
const MAX_INDEXED_ENTRIES = 500;

export interface IndexedSeoEntry {
  id: string;
  collection: string;
  slug: string;
  path: string;
  title: string;
  focusKeyword: string;
  outboundPaths: string[];
  updatedAt: string;
}

export type SeoLinkIndexMap = Record<string, IndexedSeoEntry>;

export interface CannibalizationGroup {
  keyword: string;
  entries: Array<{ id: string; collection: string; slug: string; title: string }>;
}

export interface LinkIndexAuditSummary {
  totalIndexed: number;
  cannibalization: CannibalizationGroup[];
  orphans: Array<{ id: string; collection: string; slug: string; title: string }>;
}

function normalizePath(raw: string): string {
  const clean = raw.split("#")[0].split("?")[0].trim().toLowerCase();
  if (!clean) return "/";
  const withLead = clean.startsWith("/") ? clean : `/${clean}`;
  return withLead.length > 1 ? withLead.replace(/\/+$/, "") : "/";
}

export async function loadLinkIndex(
  ctx: SeoPluginContext,
): Promise<SeoLinkIndexMap> {
  if (!ctx?.kv?.get) return {};
  try {
    const raw = await ctx.kv.get(LINK_INDEX_KV_KEY);
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as SeoLinkIndexMap;
    }
  } catch {
    // Corrupted or missing KV entry
  }
  return {};
}

/**
 * Updates the lightweight KV link & focus-keyword index on content save/publish.
 */
export async function updateLinkAndKeywordIndex(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<{
  indexed: boolean;
  cannibalizingIds: string[];
}> {
  if (!ctx?.kv?.get || !ctx?.kv?.set) {
    return { indexed: false, cannibalizingIds: [] };
  }
  const content = event?.content || event?.entry || event;
  const id = String(event?.id || content?.id || content?._id || "").trim();
  const collection = String(
    event?.collection || content?.collection || "posts",
  ).trim();
  const slug = String(
    event?.slug || content?.slug || content?.data?.slug || "",
  ).trim();
  if (!id || !slug) return { indexed: false, cannibalizingIds: [] };

  const data = (content?.data || content || {}) as Record<string, unknown>;
  const seo = (data.seo || content?.seo || {}) as Record<string, unknown>;
  const focusKeywords = Array.isArray(seo.focusKeywords)
    ? seo.focusKeywords
    : [];
  const focusKeyword = String(
    focusKeywords[0] || data.focus_keyword || "",
  )
    .trim()
    .toLowerCase();
  const title = String(data.title || content?.title || slug);
  const rawHtml =
    typeof data.content === "string"
      ? data.content
      : typeof content?.content === "string"
        ? content.content
        : "";

  const links = rawHtml
    ? extractLinksFromContent(rawHtml, options.siteUrl)
    : [];
  const outboundPaths = Array.from(
    new Set(
      links
        .filter((l) => !l.isExternal)
        .map((l) => {
          try {
            return normalizePath(
              l.targetUrl.includes("://")
                ? new URL(l.targetUrl).pathname
                : l.targetUrl,
            );
          } catch {
            return normalizePath(l.targetUrl);
          }
        }),
    ),
  ).slice(0, 50);

  const entryPath = normalizePath(
    collection === "pages" ? `/${slug}` : `/${collection}/${slug}`,
  );
  const key = `${collection}:${id}`;
  const index = await loadLinkIndex(ctx);

  // Cap index size for Cloudflare Workers KV budget
  const keys = Object.keys(index);
  if (!index[key] && keys.length >= MAX_INDEXED_ENTRIES) {
    delete index[keys[0]];
  }

  index[key] = {
    id,
    collection,
    slug,
    path: entryPath,
    title,
    focusKeyword,
    outboundPaths,
    updatedAt: new Date().toISOString(),
  };

  try {
    await ctx.kv.set(LINK_INDEX_KV_KEY, JSON.stringify(index));
  } catch {
    return { indexed: false, cannibalizingIds: [] };
  }

  const cannibalizingIds: string[] = [];
  if (focusKeyword) {
    for (const [k, other] of Object.entries(index)) {
      if (k !== key && other.focusKeyword === focusKeyword) {
        cannibalizingIds.push(other.id);
      }
    }
    if (cannibalizingIds.length > 0) {
      ctx?.log?.warn?.("SEO Suite: Keyword cannibalization detected", {
        focusKeyword,
        entryId: id,
        conflicts: cannibalizingIds,
      });
    }
  }

  return { indexed: true, cannibalizingIds };
}

/**
 * Detects keyword cannibalization groups and orphan pages from the KV link index.
 */
export function auditLinkAndKeywordIndex(
  index: SeoLinkIndexMap,
): LinkIndexAuditSummary {
  const entries = Object.values(index);
  const kwMap = new Map<
    string,
    Array<{ id: string; collection: string; slug: string; title: string }>
  >();
  const inboundCounts = new Map<string, number>();

  for (const e of entries) {
    if (e.focusKeyword) {
      const list = kwMap.get(e.focusKeyword) || [];
      list.push({
        id: e.id,
        collection: e.collection,
        slug: e.slug,
        title: e.title,
      });
      kwMap.set(e.focusKeyword, list);
    }
    for (const target of e.outboundPaths) {
      if (target !== e.path) {
        inboundCounts.set(target, (inboundCounts.get(target) || 0) + 1);
      }
    }
  }

  const cannibalization: CannibalizationGroup[] = [];
  for (const [keyword, group] of kwMap.entries()) {
    if (group.length > 1) {
      cannibalization.push({ keyword, entries: group });
    }
  }

  const orphans = entries
    .filter((e) => e.path !== "/" && (inboundCounts.get(e.path) || 0) === 0)
    .map((e) => ({
      id: e.id,
      collection: e.collection,
      slug: e.slug,
      title: e.title,
    }));

  return {
    totalIndexed: entries.length,
    cannibalization,
    orphans,
  };
}
