import * as React from "react";
import type {
  AltAuditReport,
  AnalysisReport,
  DetailedReadabilityReport,
} from "../../types.js";
import {
  IconAlertTriangle,
  IconImage,
  IconLightbulb,
  IconTarget,
} from "../icons.js";

export interface EditorOverviewAlertsProps {
  focusKeyword: string;
  readability: DetailedReadabilityReport;
  altAudit: AltAuditReport;
  seoReport: AnalysisReport;
  onTabChange: (
    tab:
      "overview" | "keyword" | "blog" | "serp" | "faq" | "highlighter" | "alts",
  ) => void;
}

export function EditorOverviewAlerts({
  focusKeyword,
  readability,
  altAudit,
  seoReport,
  onTabChange,
}: EditorOverviewAlertsProps) {
  return (
    <>
      {!focusKeyword && (
        <div
          onClick={() => onTabChange("keyword")}
          style={{
            padding: "0.5rem",
            borderRadius: 6,
            background:
              "var(--color-kumo-warning-tint, rgba(245, 158, 11, 0.12))",
            border:
              "1px solid var(--color-kumo-warning-tint, rgba(245, 158, 11, 0.25))",
            fontSize: "0.75rem",
            color: "var(--text-color-kumo-warning, #fbbf24)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <IconTarget size={14} color="#fbbf24" />
          <span>
            <strong>No Focus Keyword Set:</strong> Click here to define a target
            keyword and evaluate ranking criteria.
          </span>
        </div>
      )}

      {readability.veryHardSentencesCount > 0 && (
        <div
          onClick={() => onTabChange("highlighter")}
          style={{
            padding: "0.5rem",
            borderRadius: 6,
            background:
              "var(--color-kumo-danger-tint, rgba(239, 68, 68, 0.12))",
            border:
              "1px solid var(--color-kumo-danger-tint, rgba(239, 68, 68, 0.25))",
            fontSize: "0.75rem",
            color: "var(--text-color-kumo-danger, #f87171)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <IconAlertTriangle size={14} color="#f87171" />
          <span>
            <strong>
              {readability.veryHardSentencesCount} sentence(s) are very hard to
              read.
            </strong>{" "}
            Click to inspect in Sentences highlighter.
          </span>
        </div>
      )}

      {altAudit.missingAltCount > 0 && (
        <div
          onClick={() => onTabChange("alts")}
          style={{
            padding: "0.5rem",
            borderRadius: 6,
            background:
              "var(--color-kumo-danger-tint, rgba(239, 68, 68, 0.12))",
            border:
              "1px solid var(--color-kumo-danger-tint, rgba(239, 68, 68, 0.25))",
            fontSize: "0.75rem",
            color: "var(--text-color-kumo-danger, #f87171)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <IconImage size={14} color="#f87171" />
          <span>
            <strong>
              {altAudit.missingAltCount} image(s) missing alt text.
            </strong>{" "}
            Click to inspect and edit inline in Images tab.
          </span>
        </div>
      )}

      {seoReport.recommendations.length > 0 && (
        <div
          style={{
            padding: "0.5rem",
            borderRadius: 6,
            background: "var(--color-kumo-recessed, #141414)",
            border:
              "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
            fontSize: "0.75rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
              fontWeight: 600,
              color: "var(--text-color-kumo-strong, #ffffff)",
              marginBottom: "0.25rem",
            }}
          >
            <IconLightbulb size={12} color="#fbbf24" />
            <span>Top Recommendation</span>
          </div>
          <div
            style={{
              color: "var(--text-color-kumo-default, #ededed)",
              fontSize: "0.6875rem",
              lineHeight: 1.4,
            }}
          >
            {seoReport.recommendations[0]}
          </div>
        </div>
      )}
    </>
  );
}
