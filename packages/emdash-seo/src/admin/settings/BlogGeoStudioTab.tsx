import { apiFetch as baseFetch } from "emdash/plugin-utils";
import * as React from "react";
import {
  AntiSlopCard,
  BriefSubTab,
  ClustersSubTab,
  GeoReadinessSubTab,
  type ClusterScanState,
} from "./BlogGeoSubTabs.js";
import {
  generateBlogBrief,
  auditBlogDeliveryContract,
  type BlogIntentId,
} from "../../engine/blog-skill-engine.js";
import { computeCompositeSeoGeoScore } from "../../engine/seo-geo-skill.js";
import {
  IconAlertTriangle,
  IconBot,
  IconBook,
  IconTarget,
  IconList,
} from "../icons.js";

export interface BlogGeoStudioProps {
  initialTitle?: string;
  initialSlug?: string;
  initialDescription?: string;
  initialKeyword?: string;
  initialContent?: string;
  authorName?: string;
  compact?: boolean;
  onApplyOutline?: (markdown: string) => void;
}

const cardStyle: React.CSSProperties = {
  padding: "0.75rem",
  borderRadius: 8,
  background: "var(--color-kumo-control, #1a1a1a)",
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.12))",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.45rem 0.65rem",
  borderRadius: 6,
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.15))",
  background: "var(--color-kumo-surface, #141414)",
  color: "var(--text-color-kumo-default, #ededed)",
  fontSize: "0.8125rem",
  fontFamily: "inherit",
  boxSizing: "border-box",
};

const scoreColor = (n: number, max = 100) => {
  const pct = (n / Math.max(1, max)) * 100;
  return pct >= 85 ? "#4ade80" : pct >= 65 ? "#fbbf24" : "#f87171";
};

export function BlogGeoStudioTab({
  initialTitle = "",
  initialSlug = "",
  initialDescription = "",
  initialKeyword = "",
  initialContent = "",
  authorName = "",
  compact = false,
  onApplyOutline,
}: BlogGeoStudioProps) {
  const [subTab, setSubTab] = React.useState<
    "contract" | "geo" | "brief" | "clusters"
  >("contract");
  const [title, setTitle] = React.useState(initialTitle);
  const [keyword, setKeyword] = React.useState(initialKeyword);
  const [description, setDescription] = React.useState(initialDescription);
  const [content, setContent] = React.useState(initialContent);
  const [intent, setIntent] = React.useState<BlogIntentId>("how-to");
  const [audience, setAudience] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const [clusterData, setClusterData] = React.useState<ClusterScanState | null>(
    null,
  );
  const [clusterLoading, setClusterLoading] = React.useState(false);
  const [clusterError, setClusterError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (initialTitle) setTitle(initialTitle);
    if (initialKeyword) setKeyword(initialKeyword);
    if (initialDescription) setDescription(initialDescription);
    if (initialContent) setContent(initialContent);
  }, [initialTitle, initialKeyword, initialDescription, initialContent]);

  const blogReport = React.useMemo(
    () =>
      auditBlogDeliveryContract({
        title,
        slug: initialSlug,
        metaDescription: description,
        content,
        focusKeywords: keyword ? [keyword] : [],
        authorName,
      }),
    [title, initialSlug, description, content, keyword, authorName],
  );

  const geoComposite = React.useMemo(
    () =>
      computeCompositeSeoGeoScore({
        content,
        title,
        metaDescription: description,
        focusKeyword: keyword,
        authorName,
        canonicalUrl: initialSlug ? `/${initialSlug}/` : undefined,
        enableLlmsTxt: true,
        hasSchemaGraph: true,
      }),
    [content, title, description, keyword, authorName, initialSlug],
  );

  const brief = React.useMemo(
    () =>
      generateBlogBrief({
        topic: title || keyword || "Edge-Rendered CMS Performance",
        focusKeyword: keyword || title,
        intent,
        audience,
      }),
    [title, keyword, intent, audience],
  );

  const runClusterScan = async () => {
    setClusterLoading(true);
    setClusterError(null);
    try {
      const res = await baseFetch(
        "/_emdash/api/plugins/emdash-seo/v1/clusters/audit",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      type ScanResp = {
        success?: boolean;
        error?: string;
        clusters?: {
          hubsCount?: number;
          spokesCount?: number;
          clusters?: ClusterScanState["clusters"];
        };
        decay?: ClusterScanState["decay"];
      };
      const json = (await res.json()) as ScanResp;
      if (!json.success) {
        setClusterError(json.error || "Unable to scan topic clusters.");
      } else {
        setClusterData({
          hubsCount: json.clusters?.hubsCount ?? 0,
          spokesCount: json.clusters?.spokesCount ?? 0,
          clusters: json.clusters?.clusters ?? [],
          decay: json.decay ?? [],
        });
      }
    } catch (err) {
      setClusterError(err instanceof Error ? err.message : String(err));
    }
    setClusterLoading(false);
  };

  const gateList = [
    blogReport.gates.gate1VoiceAndAntiSlop,
    blogReport.gates.gate2SeoStructure,
    blogReport.gates.gate3EeatAndSources,
    blogReport.gates.gate4TechnicalAndSchema,
    blogReport.gates.gate5GeoCitability,
  ];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.875rem",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <div
        role="tablist"
        aria-label="Blog and GEO Studio sections"
        style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}
      >
        {[
          {
            id: "contract" as const,
            label: `5-Gate Blog Rubric (${blogReport.totalScore}/100)`,
            Icon: IconBook,
          },
          {
            id: "geo" as const,
            label: `7-Signal GEO & Platforms (${geoComposite.compositeScore}/100)`,
            Icon: IconBot,
          },
          {
            id: "brief" as const,
            label: "12-Intent Brief Builder",
            Icon: IconTarget,
          },
          ...(!compact
            ? [
                {
                  id: "clusters" as const,
                  label: "Topic Clusters & Decay",
                  Icon: IconList,
                },
              ]
            : []),
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            onClick={() => setSubTab(id)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.3rem",
              padding: "0.35rem 0.65rem",
              borderRadius: 6,
              border:
                subTab === id
                  ? "1px solid rgba(255,255,255,0.22)"
                  : "1px solid transparent",
              background:
                subTab === id
                  ? "var(--color-kumo-control, #2a2a2a)"
                  : "transparent",
              color:
                subTab === id
                  ? "#ffffff"
                  : "var(--text-color-kumo-subtle, #9ca3af)",
              fontSize: "0.75rem",
              fontWeight: subTab === id ? 600 : 400,
              cursor: "pointer",
            }}
          >
            <Icon size={12} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {!compact && (subTab === "contract" || subTab === "geo") && (
        <div style={{ ...cardStyle, display: "grid", gap: "0.5rem" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.5rem",
            }}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Article title (50-60 chars target)"
              aria-label="Article title"
              style={inputStyle}
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Primary focus keyword"
              aria-label="Primary focus keyword"
              style={inputStyle}
            />
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Meta description (120-156 chars target)"
            aria-label="Meta description"
            style={inputStyle}
          />
          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste HTML or Markdown article draft to evaluate against the 100-point Blog Delivery Contract, Anti-Slop Copy Linter, and 7-Signal AI Citability Engine..."
            aria-label="Draft content"
            style={{ ...inputStyle, resize: "vertical" }}
          />
        </div>
      )}

      {subTab === "contract" && (
        <div
          style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
        >
          <div
            style={{
              ...cardStyle,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.5rem",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-color-kumo-subtle, #a0a0a0)",
                }}
              >
                Inferred Intent:{" "}
                <strong>{blogReport.inferredTemplate.label}</strong> (Schema:{" "}
                {blogReport.inferredTemplate.recommendedSchema})
              </div>
              <div
                style={{
                  fontSize: "1.125rem",
                  fontWeight: 700,
                  color: scoreColor(blogReport.totalScore),
                  marginTop: 2,
                }}
              >
                {blogReport.totalScore}/100 - {blogReport.tier}
              </div>
            </div>
            <span
              style={{
                padding: "0.25rem 0.625rem",
                borderRadius: 999,
                fontSize: "0.6875rem",
                fontWeight: 600,
                background: blogReport.readyToPublish
                  ? "rgba(34, 197, 94, 0.14)"
                  : "rgba(245, 158, 11, 0.14)",
                color: blogReport.readyToPublish ? "#4ade80" : "#fbbf24",
                border: `1px solid ${blogReport.readyToPublish ? "#4ade80" : "#fbbf24"}`,
              }}
            >
              {blogReport.readyToPublish
                ? "90+ Publish Gate Passed"
                : "Below 90/100 Gate"}
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: compact ? "1fr" : "repeat(2, 1fr)",
              gap: "0.5rem",
            }}
          >
            {gateList.map((g) => (
              <div key={g.id} style={cardStyle}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                  }}
                >
                  <span>{g.label}</span>
                  <span style={{ color: scoreColor(g.score, g.maxScore) }}>
                    {g.score}/{g.maxScore}
                  </span>
                </div>
                <div
                  style={{
                    height: 5,
                    borderRadius: 3,
                    background: "rgba(255,255,255,0.08)",
                    marginTop: 6,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round((g.score / g.maxScore) * 100)}%`,
                      height: "100%",
                      background: scoreColor(g.score, g.maxScore),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {blogReport.p0Blockers.length > 0 && (
            <div
              style={{ ...cardStyle, borderColor: "rgba(239, 68, 68, 0.45)" }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  color: "#f87171",
                  fontWeight: 600,
                  fontSize: "0.75rem",
                  marginBottom: 4,
                }}
              >
                <IconAlertTriangle size={13} color="#f87171" />
                <span>
                  P0 Editorial Blockers ({blogReport.p0Blockers.length})
                </span>
              </div>
              {blogReport.p0Blockers.map((b, i) => (
                <div
                  key={i}
                  style={{
                    fontSize: "0.75rem",
                    color: "#fca5a5",
                    marginTop: 3,
                  }}
                >
                  • {b}
                </div>
              ))}
            </div>
          )}

          <AntiSlopCard antiSlop={blogReport.antiSlop} />
        </div>
      )}

      {subTab === "geo" && (
        <GeoReadinessSubTab compact={compact} geoComposite={geoComposite} />
      )}

      {subTab === "brief" && (
        <BriefSubTab
          compact={compact}
          intent={intent}
          setIntent={setIntent}
          title={title}
          setTitle={setTitle}
          audience={audience}
          setAudience={setAudience}
          brief={brief}
          copied={copied}
          onCopy={() => {
            if (typeof navigator !== "undefined" && navigator.clipboard) {
              navigator.clipboard
                .writeText(brief.outlineMarkdown)
                .catch(() => {});
            }
            if (onApplyOutline) onApplyOutline(brief.outlineMarkdown);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        />
      )}

      {subTab === "clusters" && !compact && (
        <ClustersSubTab
          clusterLoading={clusterLoading}
          clusterError={clusterError}
          clusterData={clusterData}
          onScan={runClusterScan}
        />
      )}
    </div>
  );
}
