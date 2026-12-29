export interface ClusterEntryInput {
  id: string;
  slug: string;
  title: string;
  content: string;
  category?: string;
  focusKeywords?: string[];
  cornerstone?: boolean;
  dateModified?: string;
}

export interface TopicClusterAuditResult {
  hubsCount: number;
  spokesCount: number;
  clusters: Array<{
    hubId: string;
    hubSlug: string;
    hubTitle: string;
    spokes: Array<{
      id: string;
      slug: string;
      title: string;
      linksToHub: boolean;
      linkedFromHub: boolean;
    }>;
    missingHubBacklinks: string[];
    missingSpokeOutlinks: string[];
  }>;
  unassignedSpokes: string[];
}

function extractInternalSlugs(content: string): Set<string> {
  const out = new Set<string>();
  const re = /href=["']\/([^"'#?]+)["']|\[[^\]]+\]\(\/([^)#?]+)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content || "")) !== null) {
    const raw = (m[1] || m[2] || "").replace(/^\/+|\/+$/g, "").toLowerCase();
    if (raw) out.add(raw);
  }
  return out;
}

export function auditTopicClusters(
  entries: ClusterEntryInput[],
): TopicClusterAuditResult {
  const hubs = entries.filter((e) => e.cornerstone);
  const spokes = entries.filter((e) => !e.cornerstone);
  const linkMap = new Map<string, Set<string>>();
  for (const e of entries) {
    linkMap.set(e.id, extractInternalSlugs(e.content));
  }

  const assigned = new Set<string>();
  const clusters = hubs.map((hub) => {
    const hubNormSlug = hub.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
    const hubLinks = linkMap.get(hub.id) || new Set<string>();
    const hubKws = (hub.focusKeywords || []).map((k) => k.toLowerCase());

    const matchedSpokes = spokes.filter((spoke) => {
      const sNorm = spoke.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
      const sLinks = linkMap.get(spoke.id) || new Set<string>();
      const sameCategory = Boolean(
        hub.category &&
        spoke.category &&
        hub.category.toLowerCase() === spoke.category.toLowerCase(),
      );
      const kwOverlap = (spoke.focusKeywords || []).some((sk) =>
        hubKws.some(
          (hk) =>
            sk.toLowerCase().includes(hk) || hk.includes(sk.toLowerCase()),
        ),
      );
      return (
        sameCategory ||
        kwOverlap ||
        hubLinks.has(sNorm) ||
        sLinks.has(hubNormSlug)
      );
    });

    const spokeDetails = matchedSpokes.map((s) => {
      assigned.add(s.id);
      const sNorm = s.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
      const sLinks = linkMap.get(s.id) || new Set<string>();
      const linksToHub = Array.from(sLinks).some(
        (l) => l === hubNormSlug || l.endsWith(`/${hubNormSlug}`),
      );
      const linkedFromHub = Array.from(hubLinks).some(
        (l) => l === sNorm || l.endsWith(`/${sNorm}`),
      );
      return {
        id: s.id,
        slug: s.slug,
        title: s.title,
        linksToHub,
        linkedFromHub,
      };
    });

    return {
      hubId: hub.id,
      hubSlug: hub.slug,
      hubTitle: hub.title,
      spokes: spokeDetails,
      missingHubBacklinks: spokeDetails
        .filter((s) => !s.linksToHub)
        .map((s) => s.slug),
      missingSpokeOutlinks: spokeDetails
        .filter((s) => !s.linkedFromHub)
        .map((s) => s.slug),
    };
  });

  return {
    hubsCount: hubs.length,
    spokesCount: spokes.length,
    clusters,
    unassignedSpokes: spokes
      .filter((s) => !assigned.has(s.id))
      .map((s) => s.slug),
  };
}

export interface ContentDecayItem {
  id: string;
  slug: string;
  title: string;
  ageDays: number | null;
  staleYearMention: string | null;
  severity: "critical" | "warning";
  recommendedAction: string;
}

export function detectContentDecay(
  entries: ClusterEntryInput[],
  referenceDate = new Date(),
): ContentDecayItem[] {
  const nowMs = referenceDate.getTime();
  const currentYear = referenceDate.getUTCFullYear();
  const results: ContentDecayItem[] = [];

  for (const entry of entries) {
    let ageDays: number | null = null;
    if (entry.dateModified) {
      const ts = new Date(entry.dateModified).getTime();
      if (Number.isFinite(ts)) {
        ageDays = Math.floor((nowMs - ts) / 86400000);
      }
    }

    const yearMatch = `${entry.title} ${entry.slug}`.match(/\b(20\d{2})\b/);
    const mentionedYear = yearMatch ? parseInt(yearMatch[1], 10) : null;
    const staleYearMention =
      mentionedYear && mentionedYear < currentYear
        ? String(mentionedYear)
        : null;

    if ((ageDays !== null && ageDays > 365) || staleYearMention) {
      results.push({
        id: entry.id,
        slug: entry.slug,
        title: entry.title,
        ageDays,
        staleYearMention,
        severity:
          (ageDays !== null && ageDays > 540) ||
          (mentionedYear !== null && mentionedYear <= currentYear - 2)
            ? "critical"
            : "warning",
        recommendedAction: staleYearMention
          ? `Refresh ${staleYearMention} benchmarks/examples to ${currentYear}, verify primary links, and update dateModified.`
          : `Update statistics and examples (${ageDays} days since last edit) to protect AI search recency.`,
      });
    } else if (ageDays !== null && ageDays > 180) {
      results.push({
        id: entry.id,
        slug: entry.slug,
        title: entry.title,
        ageDays,
        staleYearMention: null,
        severity: "warning",
        recommendedAction: `Review facts and outbound links (${ageDays} days since update) before rankings decay.`,
      });
    }
  }

  return results;
}
