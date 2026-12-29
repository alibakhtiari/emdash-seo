import type { SeoPluginContext, SeoPluginOptions } from "../../types.js";
import { requireSeoCapFor } from "../../engine/auth.js";
import { jsonResponse, parseRequestBody } from "./helpers.js";

export const TELEMETRY_KV_KEY = "seo:telemetry:v1";

export interface StrikingDistanceQuery {
  query: string;
  page: string;
  position: number;
  impressions: number;
  clicks: number;
  ctr?: number;
}

export interface CoreWebVitalsSnapshot {
  lcpMs?: number;
  inpMs?: number;
  cls?: number;
  origin?: string;
}

export interface SearchTelemetrySnapshot {
  syncedAt: string;
  source: string;
  strikingDistance: StrikingDistanceQuery[];
  cwv?: CoreWebVitalsSnapshot;
}

export async function loadTelemetrySnapshot(
  ctx: SeoPluginContext,
): Promise<SearchTelemetrySnapshot | null> {
  if (!ctx?.kv?.get) return null;
  try {
    const raw = await ctx.kv.get(TELEMETRY_KV_KEY);
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as SearchTelemetrySnapshot;
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

/**
 * GET / POST `/_emdash/api/plugins/emdash-seo/v1/telemetry`
 * Stores & returns GSC striking-distance queries (pos 4-20) and CrUX CWV telemetry.
 */
export async function handleSearchTelemetry(
  ctx: SeoPluginContext,
  _options: SeoPluginOptions,
): Promise<Response> {
  const denied = await requireSeoCapFor(ctx, "audit");
  if (denied) {
    return jsonResponse(
      { error: "Forbidden: content:edit_any required." },
      denied.status,
    );
  }
  const req = ctx?.request || ctx?.req;
  const method = (req?.method || ctx?.method || "GET").toUpperCase();

  if (method === "GET") {
    const snapshot = await loadTelemetrySnapshot(ctx);
    return jsonResponse({
      success: true,
      telemetry: snapshot,
      opportunities: snapshot?.strikingDistance || [],
    });
  }

  const body = await parseRequestBody(ctx);
  const rawQueries = Array.isArray(body.queries)
    ? body.queries
    : Array.isArray(body.strikingDistance)
      ? body.strikingDistance
      : [];

  const strikingDistance: StrikingDistanceQuery[] = [];
  for (const item of rawQueries.slice(0, 200)) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const query = typeof r.query === "string" ? r.query.trim() : "";
    const page = typeof r.page === "string" ? r.page.trim() : "";
    const position = Number(r.position);
    const impressions = Number(r.impressions ?? 0);
    const clicks = Number(r.clicks ?? 0);
    if (!query || !page || !Number.isFinite(position)) continue;
    // Focus on striking-distance positions (4..20)
    if (position >= 4 && position <= 20) {
      strikingDistance.push({
        query,
        page,
        position: Math.round(position * 10) / 10,
        impressions: Math.max(0, Math.floor(impressions)),
        clicks: Math.max(0, Math.floor(clicks)),
        ctr: impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0,
      });
    }
  }
  strikingDistance.sort((a, b) => b.impressions - a.impressions);

  const rawCwv =
    body.cwv && typeof body.cwv === "object"
      ? (body.cwv as Record<string, unknown>)
      : null;
  const cwv: CoreWebVitalsSnapshot | undefined = rawCwv
    ? {
        lcpMs:
          typeof rawCwv.lcpMs === "number" ? rawCwv.lcpMs : undefined,
        inpMs:
          typeof rawCwv.inpMs === "number" ? rawCwv.inpMs : undefined,
        cls: typeof rawCwv.cls === "number" ? rawCwv.cls : undefined,
        origin: typeof rawCwv.origin === "string" ? rawCwv.origin : undefined,
      }
    : undefined;

  const snapshot: SearchTelemetrySnapshot = {
    syncedAt: new Date().toISOString(),
    source: typeof body.source === "string" ? body.source : "external",
    strikingDistance: strikingDistance.slice(0, 100),
    ...(cwv ? { cwv } : {}),
  };

  if (ctx?.kv?.set) {
    try {
      await ctx.kv.set(TELEMETRY_KV_KEY, JSON.stringify(snapshot));
    } catch {
      // Non-fatal
    }
  }

  return jsonResponse({
    success: true,
    stored: snapshot.strikingDistance.length,
    telemetry: snapshot,
  });
}
