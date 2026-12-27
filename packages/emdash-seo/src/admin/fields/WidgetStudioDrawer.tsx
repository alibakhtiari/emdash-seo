import * as React from "react";
import type {
  DetailedReadabilityReport,
  AltAuditReport,
  GeoAeoReport,
  AnalysisReport,
  AuthorProfile,
  FaqItem,
  HowToStep,
} from "../../types.js";
import type { EditorDomSnapshot } from "./dom-extractor.js";
import { WidgetReadabilityTab } from "./WidgetReadabilityTab.js";
import { WidgetAltTab } from "./WidgetAltTab.js";
import { WidgetSerpTab } from "./WidgetSerpTab.js";
import { WidgetChecklistTab } from "./WidgetChecklistTab.js";
import { WidgetGeoAeoTab } from "./WidgetGeoAeoTab.js";
import { WidgetSchemaAuthorTab } from "./WidgetSchemaAuthorTab.js";
import { BlogGeoStudioTab } from "../settings/BlogGeoStudioTab.js";
import {
  IconBook,
  IconBot,
  IconTag,
  IconImage,
  IconSearch,
  IconChecklist,
  IconSparkles,
} from "../icons.js";

export type StudioDrawerTab =
  | "readability"
  | "alts"
  | "serp"
  | "checklist"
  | "geo-aeo"
  | "schema-author"
  | "blog-studio";

export interface WidgetStudioDrawerProps {
  activeTab: StudioDrawerTab;
  setActiveTab: (tab: StudioDrawerTab) => void;
  readability: DetailedReadabilityReport;
  altAudit: AltAuditReport;
  geoAeoReport: GeoAeoReport;
  snapshot: EditorDomSnapshot;
  author?: AuthorProfile;
  setAuthor: (author: AuthorProfile) => void;
  effectiveSchemaType: string;
  onSelectCustomSchemaType: (type: string) => void;
  reviewedBy?: AuthorProfile;
  setReviewedBy: (reviewer?: AuthorProfile) => void;
  speakableSelectors: string[];
  setSpeakableSelectors: (selectors: string[]) => void;
  faqs: FaqItem[];
  setFaqs: (faqs: FaqItem[]) => void;
  howToSteps: HowToStep[];
  setHowToSteps: (steps: HowToStep[]) => void;
  seoReport: AnalysisReport;
  keyword: string;
  refreshSnapshot: () => void;
}

export function WidgetStudioDrawer({
  activeTab,
  setActiveTab,
  readability,
  altAudit,
  geoAeoReport,
  snapshot,
  author,
  setAuthor,
  effectiveSchemaType,
  onSelectCustomSchemaType,
  reviewedBy,
  setReviewedBy,
  speakableSelectors,
  setSpeakableSelectors,
  faqs,
  setFaqs,
  howToSteps,
  setHowToSteps,
  seoReport,
  keyword,
  refreshSnapshot,
}: WidgetStudioDrawerProps) {
  const tabs: Array<{
    id: StudioDrawerTab;
    label: string;
    Icon: (p: { size?: number }) => React.ReactElement;
  }> = [
    { id: "readability", label: "Readability", Icon: IconBook },
    {
      id: "geo-aeo",
      label: `GEO & AEO AI (${geoAeoReport.overallAiScore}%)`,
      Icon: IconBot,
    },
    { id: "blog-studio", label: "Blog & Anti-Slop", Icon: IconSparkles },
    { id: "schema-author", label: "Schema & Author", Icon: IconTag },
    {
      id: "alts",
      label: `Image Alts (${snapshot.images.length})`,
      Icon: IconImage,
    },
    { id: "serp", label: "SERP & Social Preview", Icon: IconSearch },
    { id: "checklist", label: "Checklist", Icon: IconChecklist },
  ];

  return (
    <div
      style={{
        marginTop: "0.25rem",
        paddingTop: "0.625rem",
        borderTop: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
      }}
    >
      <div
        role="tablist"
        style={{
          display: "flex",
          gap: "0.25rem",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          paddingBottom: "0.375rem",
          flexWrap: "wrap",
        }}
      >
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.3rem",
              padding: "0.25rem 0.5rem",
              borderRadius: 4,
              border: "none",
              background:
                activeTab === id
                  ? "var(--color-kumo-control, #2a2a2a)"
                  : "transparent",
              color:
                activeTab === id
                  ? "var(--text-color-kumo-strong, #ffffff)"
                  : "var(--text-color-kumo-subtle, #9ca3af)",
              fontSize: "0.6875rem",
              fontWeight: activeTab === id ? 600 : 400,
              cursor: "pointer",
            }}
          >
            <Icon size={12} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === "readability" && (
        <WidgetReadabilityTab readability={readability} />
      )}
      {activeTab === "geo-aeo" && (
        <WidgetGeoAeoTab
          geoAeoReport={geoAeoReport}
          onApplyFaqs={(extracted) => setFaqs(extracted)}
          onApplyHowTo={(extracted) => setHowToSteps(extracted)}
        />
      )}
      {activeTab === "blog-studio" && (
        <BlogGeoStudioTab
          compact
          initialTitle={snapshot.title}
          initialDescription={snapshot.excerpt}
          initialKeyword={keyword}
          initialContent={snapshot.content}
          authorName={author?.name}
        />
      )}
      {activeTab === "schema-author" && (
        <WidgetSchemaAuthorTab
          title={snapshot.title}
          excerpt={snapshot.excerpt}
          author={author}
          onAuthorChange={setAuthor}
          schemaType={effectiveSchemaType}
          onSchemaTypeChange={onSelectCustomSchemaType}
          reviewedBy={reviewedBy}
          onReviewerChange={setReviewedBy}
          speakableSelectors={speakableSelectors}
          onSpeakableChange={setSpeakableSelectors}
          faqs={faqs}
          howToSteps={howToSteps}
        />
      )}
      {activeTab === "alts" && (
        <WidgetAltTab altAudit={altAudit} onRefresh={refreshSnapshot} />
      )}
      {activeTab === "serp" && (
        <WidgetSerpTab
          title={snapshot.title}
          excerpt={snapshot.excerpt}
          featuredImage={snapshot.images[0]?.src}
        />
      )}
      {activeTab === "checklist" && (
        <WidgetChecklistTab
          seoReport={seoReport}
          readability={readability}
          altAudit={altAudit}
          title={snapshot.title}
          focusKeyword={keyword}
          headingsCount={snapshot.headings.length}
        />
      )}
    </div>
  );
}
