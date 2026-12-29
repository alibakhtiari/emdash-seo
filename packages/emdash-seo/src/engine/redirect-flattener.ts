import type { RedirectRule } from "../types.js";

export interface FlattenedRedirectChange {
  ruleId: string;
  source: string;
  previousDestination: string;
  newDestination: string;
  previousStatusCode: number;
  newStatusCode: number;
  hopsCollapsed: number;
}

export interface RedirectFlattenReport {
  rules: RedirectRule[];
  flattenedCount: number;
  changes: FlattenedRedirectChange[];
  loopsDetected: string[];
}

function normalizePath(raw: string): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return trimmed.toLowerCase();
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return (withSlash.replace(/\/+$/, "") || "/").toLowerCase();
}

function isTerminalStatus(code: number): boolean {
  return code === 410 || code === 451;
}

/**
 * Collapses multi-hop exact-match redirect chains (`A -> B -> C`) into single-hop
 * redirects (`A -> C`) while preserving terminal 410/451 statuses and guarding
 * against redirect loops. Pure function: returns cloned rules without mutating input.
 */
export function flattenRedirectChains(
  rules: RedirectRule[],
  maxHops = 10,
): RedirectFlattenReport {
  const exactActive = new Map<string, RedirectRule>();
  for (const rule of rules) {
    if ((rule.status || "active") !== "active") continue;
    const mode = rule.comparison || rule.matchType || "exact";
    if (mode !== "exact") continue;
    const src = normalizePath(rule.pattern || rule.from || "");
    if (src && !exactActive.has(src)) exactActive.set(src, rule);
  }

  const changes: FlattenedRedirectChange[] = [];
  const loopsDetected: string[] = [];
  const loopSet = new Set<string>();

  const nextRules = rules.map((rule) => {
    if ((rule.status || "active") !== "active") return { ...rule };
    const mode = rule.comparison || rule.matchType || "exact";
    const statusCode = Number(rule.statusCode ?? 301);
    const srcRaw = rule.pattern || rule.from || "";
    const destRaw = rule.destination ?? rule.to ?? "";
    if (mode !== "exact" || isTerminalStatus(statusCode) || !destRaw) {
      return { ...rule };
    }

    const srcNorm = normalizePath(srcRaw);
    const visited = new Set<string>([srcNorm]);
    let currentDest = destRaw;
    let currentStatus = statusCode;
    let hopsCollapsed = 0;

    for (let hop = 0; hop < maxHops; hop++) {
      const nextNorm = normalizePath(currentDest);
      if (visited.has(nextNorm)) {
        if (!loopSet.has(srcNorm)) {
          loopSet.add(srcNorm);
          loopsDetected.push(srcRaw);
        }
        return { ...rule };
      }
      const nextRule = exactActive.get(nextNorm);
      if (!nextRule) break;

      visited.add(nextNorm);
      const nextStatus = Number(nextRule.statusCode ?? 301);
      if (isTerminalStatus(nextStatus)) {
        currentStatus = nextStatus;
        currentDest = "";
        hopsCollapsed += 1;
        break;
      }

      const nextDest = nextRule.destination ?? nextRule.to ?? "";
      if (!nextDest) break;
      currentDest = nextDest;
      hopsCollapsed += 1;
    }

    if (hopsCollapsed === 0) return { ...rule };

    changes.push({
      ruleId: rule.id,
      source: srcRaw,
      previousDestination: destRaw,
      newDestination: currentDest,
      previousStatusCode: statusCode,
      newStatusCode: currentStatus,
      hopsCollapsed,
    });

    return {
      ...rule,
      destination: currentDest,
      ...(rule.to !== undefined ? { to: currentDest } : {}),
      statusCode: currentStatus,
    };
  });

  return {
    rules: nextRules,
    flattenedCount: changes.length,
    changes,
    loopsDetected,
  };
}
