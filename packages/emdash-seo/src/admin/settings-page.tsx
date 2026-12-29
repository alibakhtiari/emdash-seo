import { apiFetch as baseFetch, parseApiResponse } from "emdash/plugin-utils";
import * as React from "react";
import { ContentTypesIntegrationPanel } from "./editor/ContentTypesIntegrationPanel.js";
import { SerpPreviewPage } from "../admin-preview.js";
import {
  ReadabilityAdminPage,
  ImageAltAuditorAdminPage,
} from "./standalone-pages.js";
import { FuzzyRedirectsPage } from "../admin-redirects.js";
import { AuditTab, LinksTab, BulkMetaTab } from "./settings/HubDataTabs.js";
import { BlogGeoStudioTab } from "./settings/BlogGeoStudioTab.js";
import { CornerstonePanel } from "./settings/CornerstonePanel.js";
import { RoleCapsPanel } from "./settings/RoleCapsPanel.js";
import {
  BreadcrumbLabelsEditor,
  BreadcrumbRulesEditor,
} from "./settings/BreadcrumbsSettingsEditor.js";
import {
  IconSettings,
  IconSearch,
  IconBook,
  IconImage,
  IconArrowRight,
  IconChecklist,
  IconList,
  IconEdit,
  IconSparkles,
} from "./icons.js";

export { BreadcrumbLabelsEditor, BreadcrumbRulesEditor };

const API = "/_emdash/api/plugins/emdash-seo";

export async function apiFetch(
  route: string,
  body?: unknown,
): Promise<Response> {
  const cleanRoute = route.replace(/^\/+/, "");
  return baseFetch(`${API}/${cleanRoute}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
}

import {
  Field,
  FIELDS,
  type FieldDef,
  type HubTab,
} from "./settings/settings-fields.js";
export { Field, FIELDS, type FieldDef, type HubTab };

const HUB_TABS: Array<{
  id: HubTab;
  label: string;
  Icon: (p: { size?: number }) => React.ReactElement;
}> = [
  { id: "settings", label: "SEO Settings", Icon: IconSettings },
  { id: "studio", label: "Blog & GEO Studio", Icon: IconSparkles },
  { id: "preview", label: "SERP & Social Preview", Icon: IconSearch },
  { id: "readability", label: "Readability Checker", Icon: IconBook },
  { id: "alts", label: "Alt Image Auditor", Icon: IconImage },
  { id: "redirects", label: "Fuzzy 301 Redirects", Icon: IconArrowRight },
  { id: "audit", label: "Site Audit", Icon: IconChecklist },
  { id: "links", label: "Link Opportunities", Icon: IconList },
  { id: "bulk", label: "Bulk Editor", Icon: IconEdit },
];

const HUB_TAB_IDS = HUB_TABS.map((t) => t.id);

export function SettingsPage() {
  const [hubTab, setHubTab] = React.useState<HubTab>("settings");
  const [settings, setSettings] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash) {
      const h = window.location.hash.replace("#", "");
      if ((HUB_TAB_IDS as string[]).includes(h)) {
        setHubTab(h as HubTab);
      }
    }
  }, []);

  React.useEffect(() => {
    apiFetch("settings")
      .then(async (res) => {
        if (res.status === 401) {
          setError(
            "Authentication required. Please log in to EmDash Admin at /_emdash/admin.",
          );
          setLoading(false);
          return;
        }
        const data = await parseApiResponse<{
          settings: Record<string, string>;
        }>(res);
        setSettings(data.settings || {});
        setLoading(false);
      })
      .catch((err) => {
        setError(String(err));
        setLoading(false);
      });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await apiFetch("settings/save", { settings });
      if (res.status === 401) {
        setError(
          "Authentication required. Please log in to EmDash Admin at /_emdash/admin.",
        );
        setSaving(false);
        return;
      }
      await parseApiResponse<{ ok: boolean }>(res);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(String(err));
    }
    setSaving(false);
  };

  const update = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading)
    return (
      <div
        style={{
          padding: "2rem",
          color: "var(--text-color-kumo-subtle, #a0a0a0)",
        }}
      >
        Loading WebABC SEO...
      </div>
    );
  if (error)
    return (
      <div
        style={{
          padding: "2rem",
          color: "var(--text-color-kumo-danger, #f87171)",
        }}
      >
        Error: {error}
      </div>
    );

  const siteRepresents = settings.siteRepresents || "person";

  const sections = [
    { id: "general", label: "General" },
    ...(siteRepresents === "person"
      ? [{ id: "person", label: "Person" }]
      : [{ id: "org", label: "Organization" }]),
    { id: "author", label: "Default Author & E-E-A-T Credentials" },
    { id: "taxonomies", label: "Taxonomy & Archive Indexing" },
    { id: "geo_aeo", label: "GEO & AEO (AI Search & Voice Optimization)" },
    { id: "social", label: "Social Profiles" },
    { id: "discovery", label: "Agent Discovery & LLMs" },
  ];

  return (
    <div
      style={{
        maxWidth: 860,
        padding: "1.5rem 0",
        color: "var(--text-color-kumo-default, #ededed)",
      }}
    >
      <div style={{ marginBottom: "1.25rem" }}>
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: 700,
            margin: 0,
            color: "var(--text-color-kumo-strong, #ffffff)",
          }}
        >
          WebABC SEO
        </h1>
        <p
          style={{
            margin: "0.25rem 0 0 0",
            fontSize: "0.8125rem",
            color: "var(--text-color-kumo-subtle, #a0a0a0)",
          }}
        >
          Search, Generative AI (GEO), Answer Engine (AEO) & Blog Content Engine
          Suite
        </p>
      </div>

      <div
        role="tablist"
        aria-label="WebABC SEO Hub Tabs"
        style={{
          display: "flex",
          gap: "0.375rem",
          borderBottom:
            "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.12))",
          paddingBottom: "0.5rem",
          marginBottom: "1.5rem",
          flexWrap: "wrap",
        }}
      >
        {HUB_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={hubTab === id}
            onClick={() => {
              setHubTab(id);
              if (typeof window !== "undefined") window.location.hash = id;
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              padding: "0.375rem 0.75rem",
              borderRadius: 6,
              border:
                hubTab === id
                  ? "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.2))"
                  : "1px solid transparent",
              background:
                hubTab === id
                  ? "var(--color-kumo-control, #2a2a2a)"
                  : "transparent",
              color:
                hubTab === id
                  ? "var(--text-color-kumo-strong, #ffffff)"
                  : "var(--text-color-kumo-subtle, #9ca3af)",
              fontSize: "0.8125rem",
              fontWeight: hubTab === id ? 600 : 400,
              cursor: "pointer",
            }}
          >
            <Icon size={13} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {hubTab === "settings" && (
        <div style={{ maxWidth: 640 }}>
          {sections.map((section) => (
            <div key={section.id} style={{ marginBottom: "2rem" }}>
              <h3
                style={{
                  fontSize: "1rem",
                  fontWeight: 600,
                  marginBottom: "0.75rem",
                  borderBottom:
                    "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
                  paddingBottom: "0.5rem",
                  color: "var(--text-color-kumo-strong, #ffffff)",
                }}
              >
                {section.label}
              </h3>
              {FIELDS.filter((f) => f.section === section.id).map((field) => (
                <Field
                  key={field.key}
                  field={field}
                  value={settings[field.key] || field.default || ""}
                  onChange={(v) => update(field.key, v)}
                />
              ))}
            </div>
          ))}

          <div style={{ marginBottom: "2rem" }}>
            <h3
              style={{
                fontSize: "1rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
                borderBottom:
                  "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
                paddingBottom: "0.5rem",
                color: "var(--text-color-kumo-strong, #ffffff)",
              }}
            >
              Breadcrumbs
            </h3>
            <BreadcrumbLabelsEditor
              value={settings.breadcrumbLabels || ""}
              onChange={(v) => update("breadcrumbLabels", v)}
            />
            <BreadcrumbRulesEditor
              value={settings.breadcrumbRules || ""}
              onChange={(v) => update("breadcrumbRules", v)}
            />
          </div>

          <div style={{ marginBottom: "2rem" }}>
            <h3
              style={{
                fontSize: "1rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
                borderBottom:
                  "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
                paddingBottom: "0.5rem",
                color: "var(--text-color-kumo-strong, #ffffff)",
              }}
            >
              Cornerstone Content
            </h3>
            <p
              style={{
                fontSize: "0.8125rem",
                color: "var(--text-color-kumo-subtle, #a0a0a0)",
                marginBottom: "0.75rem",
              }}
            >
              Pillar posts flagged in the content editor. Cornerstone entries
              target 1,200+ words.
            </p>
            <CornerstonePanel fallbackCount={settings.cornerstoneCount} />
          </div>

          <div style={{ marginBottom: "2rem" }}>
            <h3
              style={{
                fontSize: "1rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
                borderBottom:
                  "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
                paddingBottom: "0.5rem",
                color: "var(--text-color-kumo-strong, #ffffff)",
              }}
            >
              Role Capabilities
            </h3>
            <p
              style={{
                fontSize: "0.8125rem",
                color: "var(--text-color-kumo-subtle, #a0a0a0)",
                marginBottom: "0.75rem",
              }}
            >
              Admins manage everything. Toggle which modules editors may change;
              enforced on every mutating API route.
            </p>
            <RoleCapsPanel />
          </div>

          <div style={{ marginBottom: "2rem" }}>
            <h3
              style={{
                fontSize: "1rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
                borderBottom:
                  "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
                paddingBottom: "0.5rem",
                color: "var(--text-color-kumo-strong, #ffffff)",
              }}
            >
              Content Types & Live Editor Integration
            </h3>
            <p
              style={{
                fontSize: "0.8125rem",
                color: "var(--text-color-kumo-subtle, #a0a0a0)",
                marginBottom: "0.75rem",
              }}
            >
              Enable real-time Focus Keyword, Readability Checker, Blog/GEO
              Studio, Alt Auditor, and SERP Preview widgets inside the content
              editor.
            </p>
            <ContentTypesIntegrationPanel />
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: "0.5rem 1.5rem",
              borderRadius: 6,
              background: "var(--color-kumo-brand, #f6821f)",
              color: "var(--color-kumo-contrast, #ffffff)",
              border: "none",
              cursor: saving ? "wait" : "pointer",
              fontWeight: 600,
            }}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
          {saved && (
            <span
              style={{
                marginLeft: 12,
                color: "var(--text-color-kumo-success, #4ade80)",
                fontSize: "0.875rem",
              }}
            >
              Settings saved!
            </span>
          )}
        </div>
      )}

      {hubTab === "studio" && (
        <BlogGeoStudioTab authorName={settings.defaultAuthorName} />
      )}
      {hubTab === "preview" && <SerpPreviewPage />}
      {hubTab === "readability" && <ReadabilityAdminPage />}
      {hubTab === "alts" && <ImageAltAuditorAdminPage />}
      {hubTab === "redirects" && <FuzzyRedirectsPage />}
      {hubTab === "audit" && <AuditTab />}
      {hubTab === "links" && <LinksTab />}
      {hubTab === "bulk" && <BulkMetaTab />}
    </div>
  );
}
