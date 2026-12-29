import * as React from "react";
import type { AntiSlopReport } from "../../engine/antislop-linter.js";
import {
  BLOG_INTENT_TEMPLATES,
  type BlogIntentId,
  type GeneratedBlogBrief,
} from "../../engine/blog-skill-engine.js";
import type { CompositeSeoGeoReport } from "../../engine/seo-geo-skill.js";
import { IconCheck, IconLightbulb } from "../icons.js";

const cardStyle: React.CSSProperties = {
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
  borderRadius: 8,
  padding: "0.75rem",
  background: "var(--color-kumo-recessed, #141414)",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.45rem 0.65rem",
  borderRadius: 6,
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.15))",
  background: "var(--color-kumo-control, #1a1a1a)",
  color: "var(--text-color-kumo-default, #ededed)",
  fontSize: "0.8125rem",
  fontFamily: "inherit",
  boxSizing: "border-box",
};

const btnBrand: React.CSSProperties = {
  padding: "0.45rem 0.85rem",
  borderRadius: 6,
  border: "none",
  background: "var(--color-kumo-brand, #f6821f)",
  color: "#ffffff",
  fontWeight: 600,
  fontSize: "0.8125rem",
  cursor: "pointer",
};

const scoreColor = (n: number, max = 100) => {
  const pct = (n / max) * 100;
  return pct >= 85 ? "#34d399" : pct >= 60 ? "#fbbf24" : "#f87171";
};

export interface ClusterScanState {
  hubsCount: number;
  spokesCount: number;
  clusters: Array<{
    hubSlug: string;
    hubTitle: string;
    spokes: Array<{
      slug: string;
      title: string;
      linksToHub: boolean;
      linkedFromHub: boolean;
    }>;
    missingHubBacklinks: string[];
    missingSpokeOutlinks: string[];
  }>;
  decay: Array<{
    slug: string;
    title: string;
    ageDays: number | null;
    staleYearMention: string | null;
    severity: "critical" | "warning";
    recommendedAction: string;
  }>;
}

export function GeoReadinessSubTab({
  compact,
  geoComposite,
}: {
  compact: boolean;
  geoComposite: CompositeSeoGeoReport;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: compact ? "repeat(2, 1fr)" : "repeat(5, 1fr)",
          gap: "0.45rem",
        }}
      >
        {geoComposite.platforms.map((p) => (
          <div
            key={p.platform}
            style={{ ...cardStyle, textAlign: "center", padding: "0.55rem" }}
          >
            <div
              style={{
                fontSize: "0.6875rem",
                color: "var(--text-color-kumo-subtle, #a0a0a0)",
              }}
            >
              {p.platform}
            </div>
            <div
              style={{
                fontSize: "1rem",
                fontWeight: 700,
                color: scoreColor(p.score),
                marginTop: 2,
              }}
            >
              {p.score}%
            </div>
          </div>
        ))}
      </div>

      <div style={cardStyle}>
        <div style={{ fontSize: "0.75rem", fontWeight: 600, marginBottom: 6 }}>
          7-Signal AI Citability ({geoComposite.citability.totalScore}/100) &
          134-167w Passage Window
        </div>
        <div
          style={{
            fontSize: "0.75rem",
            color: "var(--text-color-kumo-subtle, #a0a0a0)",
          }}
        >
          Self-Containment:{" "}
          <strong>
            {geoComposite.citability.signals.selfContainment.score}/25
          </strong>{" "}
          • Answer-First:{" "}
          <strong>
            {geoComposite.citability.signals.answerFirst.score}/20
          </strong>{" "}
          • Structure:{" "}
          <strong>
            {geoComposite.citability.signals.structuralClarity.score}/15
          </strong>{" "}
          • Evidence:{" "}
          <strong>
            {geoComposite.citability.signals.evidenceDensity.score}/15
          </strong>
        </div>
        {geoComposite.prioritizedFixes.length > 0 && (
          <div
            style={{
              marginTop: 8,
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            {geoComposite.prioritizedFixes.map((fix, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  fontSize: "0.72rem",
                }}
              >
                <IconLightbulb size={12} color="#fbbf24" />
                <span>
                  [{fix.impact} +{fix.points} pts] {fix.title}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function BriefSubTab({
  compact,
  intent,
  setIntent,
  title,
  setTitle,
  audience,
  setAudience,
  brief,
  copied,
  onCopy,
}: {
  compact: boolean;
  intent: BlogIntentId;
  setIntent: (v: BlogIntentId) => void;
  title: string;
  setTitle: (v: string) => void;
  audience: string;
  setAudience: (v: string) => void;
  brief: GeneratedBlogBrief;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div
      style={{
        ...cardStyle,
        display: "flex",
        flexDirection: "column",
        gap: "0.625rem",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: compact ? "1fr" : "1fr 1fr 1fr",
          gap: "0.5rem",
        }}
      >
        <select
          value={intent}
          onChange={(e) => setIntent(e.target.value as BlogIntentId)}
          aria-label="Blog intent template"
          style={inputStyle}
        >
          {BLOG_INTENT_TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label} ({t.minWords}+ words)
            </option>
          ))}
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Topic or working headline"
          aria-label="Brief topic"
          style={inputStyle}
        />
        <input
          type="text"
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
          placeholder="Target audience (e.g. SaaS CTOs)"
          aria-label="Target audience"
          style={inputStyle}
        />
      </div>
      <div
        style={{
          fontSize: "0.75rem",
          color: "var(--text-color-kumo-subtle, #a0a0a0)",
        }}
      >
        Suggested Slug: <code>/{brief.suggestedSlug}/</code> • Schema:{" "}
        <code>{brief.template.recommendedSchema}</code> • Target:{" "}
        <strong>{brief.template.targetWords} words</strong>
      </div>
      <pre
        style={{
          margin: 0,
          padding: "0.625rem",
          borderRadius: 6,
          background: "#0f172a",
          color: "#e2e8f0",
          fontSize: "0.72rem",
          overflowX: "auto",
          whiteSpace: "pre-wrap",
        }}
      >
        {brief.outlineMarkdown}
      </pre>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button type="button" style={btnBrand} onClick={onCopy}>
          {copied ? "Copied Brief Outline" : "Copy CITE Markdown Outline"}
        </button>
      </div>
    </div>
  );
}

export function ClustersSubTab({
  clusterLoading,
  clusterError,
  clusterData,
  onScan,
}: {
  clusterLoading: boolean;
  clusterError: string | null;
  clusterData: ClusterScanState | null;
  onScan: () => void;
}) {
  return (
    <div
      style={{
        ...cardStyle,
        display: "flex",
        flexDirection: "column",
        gap: "0.625rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "0.8125rem", fontWeight: 600 }}>
          Hub-and-Spoke Topic Clusters & Content Decay Scanner
        </span>
        <button
          type="button"
          onClick={onScan}
          disabled={clusterLoading}
          style={btnBrand}
        >
          {clusterLoading ? "Scanning..." : "Scan Published Content"}
        </button>
      </div>
      {clusterError && (
        <div style={{ fontSize: "0.75rem", color: "#f87171" }}>
          {clusterError}
        </div>
      )}
      {clusterData && (
        <div
          style={{
            fontSize: "0.75rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div>
            Pillar Hubs: <strong>{clusterData.hubsCount}</strong> • Spoke
            Entries: <strong>{clusterData.spokesCount}</strong> • Decaying
            Entries: <strong>{clusterData.decay.length}</strong>
          </div>
          {clusterData.clusters.map((c) => (
            <div
              key={c.hubSlug}
              style={{
                padding: "0.5rem",
                borderRadius: 6,
                background: "rgba(255,255,255,0.03)",
              }}
            >
              <strong>Hub: {c.hubTitle}</strong> (<code>/{c.hubSlug}</code>) -{" "}
              {c.spokes.length} spoke(s)
              {c.missingHubBacklinks.length > 0 && (
                <div style={{ color: "#fbbf24", marginTop: 2 }}>
                  Spokes missing link back to Hub:{" "}
                  {c.missingHubBacklinks.join(", ")}
                </div>
              )}
            </div>
          ))}
          {clusterData.decay.map((d) => (
            <div
              key={d.slug}
              style={{
                color: d.severity === "critical" ? "#f87171" : "#fbbf24",
              }}
            >
              [{d.severity.toUpperCase()}] /{d.slug}: {d.recommendedAction}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AntiSlopCard({ antiSlop }: { antiSlop: AntiSlopReport }) {
  return (
    <div style={cardStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "0.75rem",
          fontWeight: 600,
          marginBottom: 6,
        }}
      >
        <span>Anti-Slop Copy Linter ({antiSlop.score}/100)</span>
        <span style={{ color: antiSlop.clean ? "#4ade80" : "#fbbf24" }}>
          {antiSlop.violations.length} finding(s)
        </span>
      </div>
      {antiSlop.violations.length === 0 ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.35rem",
            fontSize: "0.75rem",
            color: "#4ade80",
          }}
        >
          <IconCheck size={13} color="#4ade80" />
          <span>{antiSlop.summary}</span>
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.35rem",
            maxHeight: 170,
            overflowY: "auto",
          }}
        >
          {antiSlop.violations.slice(0, 12).map((v, idx) => (
            <div
              key={idx}
              style={{
                fontSize: "0.72rem",
                color: "var(--text-color-kumo-subtle, #cbd5e1)",
              }}
            >
              <strong
                style={{ color: v.severity === "p0" ? "#f87171" : "#fbbf24" }}
              >
                [{v.ruleId}]
              </strong>{" "}
              <code>{v.match}</code>: {v.suggestion}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
