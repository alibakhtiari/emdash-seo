import type { SeoLinkIndexMap } from "./link-index.js";
import { auditLinkAndKeywordIndex } from "./link-index.js";
import type { SearchTelemetrySnapshot } from "../routes/api-v1/telemetry.js";

export interface RefreshPlanItem {
  priority: "P0" | "P1" | "P2";
  score: number;
  page: string;
  title: string;
  reasons: string[];
  recommendedActions: string[];
  strikingQueries?: Array<{ query: string; position: number; impressions: number }>;
}

export interface ContentRefreshPlan {
  generatedAt: string;
  totalCandidates: number;
  p0Count: number;
  p1Count: number;
  items: RefreshPlanItem[];
}

function daysSince(iso?: string, nowMs = Date.now()): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((nowMs - t) / 86_400_000));
}

/**
 * Rank Math PRO / Yoast Premium Content Refresh Planner.
 * Combines GSC striking-distance queries (pos 4-20), KV link/cannibalization index,
 * and content age into a prioritized P0/P1/P2 refresh queue.
 */
export function buildContentRefreshPlan(
  index: SeoLinkIndexMap,
  telemetry: SearchTelemetrySnapshot | null,
  nowMs = Date.now(),
): ContentRefreshPlan {
  const audit = auditLinkAndKeywordIndex(index);
  const orphanSet = new Set(audit.orphans.map((o) => `${o.collection}:${o.id}`));
  const cannibalizedMap = new Map<string, string>();
  for (const grp of audit.cannibalization) {
    for (const e of grp.entries) {
      cannibalizedMap.set(`${e.collection}:${e.id}`, grp.keyword);
    }
  }

  const queriesByPath = new Map<
    string,
    Array<{ query: string; position: number; impressions: number }>
  >();
  for (const q of telemetry?.strikingDistance || []) {
    const clean = q.page.replace(/\/+$/, "").toLowerCase() || "/";
    const list = queriesByPath.get(clean) || [];
    list.push({
      query: q.query,
      position: q.position,
      impressions: q.impressions,
    });
    queriesByPath.set(clean, list);
  }

  const items: RefreshPlanItem[] = [];

  for (const entry of Object.values(index)) {
    const key = `${entry.collection}:${entry.id}`;
    const cleanPath = entry.path.replace(/\/+$/, "").toLowerCase() || "/";
    const queries = (queriesByPath.get(cleanPath) || []).slice(0, 5);
    const ageDays = daysSince(entry.updatedAt, nowMs);
    const isOrphan = orphanSet.has(key);
    const cannibalKw = cannibalizedMap.get(key);

    let score = 0;
    const reasons: string[] = [];
    const actions: string[] = [];

    const topPos = queries.length > 0 ? Math.min(...queries.map((q) => q.position)) : 99;
    const totalImpr = queries.reduce((sum, q) => sum + q.impressions, 0);

    if (queries.length > 0 && topPos <= 10) {
      score += 45;
      reasons.push(`Striking distance pos ${topPos} (${totalImpr} impressions)`);
      actions.push("Optimize title/H2s and add a 50-word direct answer block for top striking-distance queries.");
    } else if (queries.length > 0 && topPos <= 20) {
      score += 25;
      reasons.push(`Page-2 striking distance pos ${topPos} (${totalImpr} impressions)`);
      actions.push("Expand entity coverage, add comparison table, and strengthen internal links.");
    }

    if (cannibalKw) {
      score += 30;
      reasons.push(`Keyword cannibalization on "${cannibalKw}"`);
      actions.push(`Consolidate or differentiate focus keyword "${cannibalKw}" across competing pages.`);
    }

    if (isOrphan) {
      score += 20;
      reasons.push("Orphan page (0 inbound internal links)");
      actions.push("Add 2-3 contextual internal links from high-authority hub articles.");
    }

    if (ageDays >= 180) {
      score += 20;
      reasons.push(`Content stale (${ageDays} days since update)`);
      actions.push("Refresh statistics, verify outbound citations, and update modified date.");
    }

    if (score === 0) continue;

    const priority: RefreshPlanItem["priority"] =
      score >= 60 ? "P0" : score >= 30 ? "P1" : "P2";

    items.push({
      priority,
      score,
      page: entry.path,
      title: entry.title,
      reasons,
      recommendedActions: actions,
      ...(queries.length > 0 ? { strikingQueries: queries } : {}),
    });
  }

  items.sort((a, b) => b.score - a.score);

  return {
    generatedAt: new Date(nowMs).toISOString(),
    totalCandidates: items.length,
    p0Count: items.filter((i) => i.priority === "P0").length,
    p1Count: items.filter((i) => i.priority === "P1").length,
    items: items.slice(0, 50),
  };
}
