import type { SeoPluginContext } from "../types.js";
/**
 * Edge KV cache for protocol endpoints (sitemap/robots/llms) with weak ETag
 * and `304 Not Modified` support. One-hour TTL with purge-on-publish keeps
 * p99 <10ms on large catalogs without risking stale discovery data.
 */
const CACHE_TTL_MS = 3600_000;

const CACHE_KEYS = [
  "seo:cache:sitemap.xml",
  "seo:cache:sitemap-index.xml",
  "seo:cache:sitemap-news.xml",
  "seo:cache:sitemap-posts.xml",
  "seo:cache:sitemap-services.xml",
  "seo:cache:sitemap-pages.xml",
  "seo:cache:schemamap.xml",
  "seo:cache:robots.txt",
  "seo:cache:llms.txt",
  "seo:cache:llms-full.txt",
];

/** Fast FNV-1a 32-bit weak ETag (zero crypto overhead on Cloudflare Workers). */
export function computeWeakEtag(body: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) {
    hash ^= body.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `W/"${(hash >>> 0).toString(16)}-${body.length}"`;
}

function etagMatches(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const clean = (s: string) => s.trim().replace(/^W\//i, "");
  const target = clean(etag);
  return ifNoneMatch
    .split(",")
    .some((part) => part.trim() === "*" || clean(part) === target);
}

export async function cachedProtocol(
  ctx: SeoPluginContext,
  key: string,
  render: () => Promise<Response>,
): Promise<Response> {
  const ifNoneMatch =
    ctx?.request?.headers?.get?.("if-none-match") ??
    ctx?.req?.headers?.get?.("if-none-match");

  try {
    const hit = await ctx?.kv?.get?.(key);
    const snap = typeof hit === "string" ? JSON.parse(hit) : hit;
    if (
      snap?.body &&
      typeof snap.at === "number" &&
      Date.now() - snap.at < CACHE_TTL_MS
    ) {
      const etag =
        typeof snap.etag === "string" ? snap.etag : computeWeakEtag(snap.body);
      if (etagMatches(ifNoneMatch, etag)) {
        const notModHeaders: Record<string, string> = {
          ETag: etag,
          "X-Seo-Cache": "HIT",
        };
        if (snap.cc) notModHeaders["Cache-Control"] = snap.cc;
        return new Response(null, { status: 304, headers: notModHeaders });
      }
      const headers: Record<string, string> = {
        "Content-Type": snap.ct || "application/xml",
        "X-Seo-Cache": "HIT",
        ETag: etag,
      };
      if (snap.cc) headers["Cache-Control"] = snap.cc;
      if (snap.xrt) headers["X-Robots-Tag"] = snap.xrt;
      return new Response(snap.body, { status: 200, headers });
    }
  } catch {
    // Cache miss or KV unavailable: render fresh
  }

  const res = await render();
  const body = await res.clone().text();
  const etag = computeWeakEtag(body);

  try {
    await ctx?.kv?.set?.(
      key,
      JSON.stringify({
        body,
        etag,
        ct: res.headers.get("Content-Type"),
        cc: res.headers.get("Cache-Control"),
        xrt: res.headers.get("X-Robots-Tag"),
        at: Date.now(),
      }),
    );
  } catch {
    // Serve fresh response regardless
  }

  if (etagMatches(ifNoneMatch, etag)) {
    const notModHeaders: Record<string, string> = {
      ETag: etag,
      "X-Seo-Cache": "MISS",
    };
    const cc = res.headers.get("Cache-Control");
    if (cc) notModHeaders["Cache-Control"] = cc;
    return new Response(null, { status: 304, headers: notModHeaders });
  }

  const outHeaders = new Headers(res.headers);
  outHeaders.set("ETag", etag);
  return new Response(body, { status: res.status, headers: outHeaders });
}

export async function purgeProtocolCache(ctx: SeoPluginContext): Promise<void> {
  if (!ctx?.kv) return;
  const keys = new Set<string>(CACHE_KEYS);
  if (typeof ctx.kv.list === "function") {
    try {
      const listed = await ctx.kv.list("seo:cache:");
      const items = Array.isArray(listed)
        ? listed
        : Array.isArray(listed?.keys)
          ? listed.keys
          : [];
      for (const item of items) {
        const k =
          typeof item === "string"
            ? item
            : "key" in item && typeof item.key === "string"
              ? item.key
              : "name" in item && typeof item.name === "string"
                ? item.name
                : "";
        if (k.startsWith("seo:cache:")) keys.add(k);
      }
    } catch {
      // Fall back to static CACHE_KEYS
    }
  }
  await Promise.allSettled(
    Array.from(keys).map((k) => ctx.kv?.delete?.(k)?.catch(() => false)),
  );
}
