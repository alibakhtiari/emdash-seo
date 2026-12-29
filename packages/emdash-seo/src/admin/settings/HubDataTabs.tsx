import { apiFetch as baseFetch } from "emdash/plugin-utils";
import * as React from "react";
import type { AuditSnapshot } from "../../types.js";

interface LinksResult {
  id: string;
  total: number;
  opportunities: Array<{
    targetId?: string;
    matchedKeyword?: string;
    snippet?: string;
  }>;
}

const subtle: React.CSSProperties = {
  fontSize: "0.8125rem",
  color: "var(--text-color-kumo-subtle, #a0a0a0)",
};
const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: "0.75rem",
};
const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "0.375rem 0.5rem",
  fontWeight: 600,
  color: "var(--text-color-kumo-subtle, #a0a0a0)",
  borderBottom: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.12))",
};
const tdStyle: React.CSSProperties = {
  padding: "0.375rem 0.5rem",
  borderBottom: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.06))",
  color: "var(--text-color-kumo-default, #ededed)",
  verticalAlign: "top",
};

export async function callSeoApi(
  path: string,
  init?: RequestInit,
): Promise<Record<string, unknown>> {
  const res = await baseFetch(path, {
    method: init?.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: init?.body,
  });
  return res.json();
}

export function AuditTab() {
  const [audit, setAudit] = React.useState<AuditSnapshot | null>(null);
  const [history, setHistory] = React.useState<
    Array<{
      at: string;
      healthScore: number;
      totalPages: number;
      critical: number;
      warning: number;
    }>
  >([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = async (run: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const data = await callSeoApi(
        "/_emdash/api/plugins/emdash-seo/v1/audit/" + (run ? "run" : "latest"),
        run ? { method: "POST", body: JSON.stringify({}) } : undefined,
      );
      setAudit((data.audit as AuditSnapshot | null) ?? null);
      if (Array.isArray(data.history)) {
        setHistory(data.history.slice(-30));
      }
      if (!data.audit && typeof data.message === "string")
        setError(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoading(false);
  };

  React.useEffect(() => {
    load(false);
  }, []);

  return (
    <div style={{ maxWidth: 840 }}>
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          style={btnStyle}
        >
          {loading ? "Running..." : "Run Site Audit"}
        </button>
        <button
          type="button"
          onClick={() => load(false)}
          disabled={loading}
          style={btnGhostStyle}
        >
          Refresh Latest
        </button>
      </div>
      {error && (
        <div
          style={{
            ...subtle,
            color: "var(--text-color-kumo-danger, #f87171)",
            marginBottom: "0.75rem",
          }}
        >
          {error}
        </div>
      )}
      {!audit && !error && !loading && (
        <div style={subtle}>
          No audit snapshot yet. Run a site audit to populate this report.
        </div>
      )}
      {audit && (
        <div>
          <div
            style={{
              display: "flex",
              gap: "1.5rem",
              marginBottom: "1rem",
              fontSize: "0.875rem",
            }}
          >
            <span>
              Health: <strong>{audit.healthScore}</strong>
            </span>
            <span>
              Pages: <strong>{audit.totalPages}</strong>
            </span>
            <span>
              Critical: <strong>{audit.issuesCritical}</strong>
            </span>
            <span>
              Warnings: <strong>{audit.issuesWarning}</strong>
            </span>
          </div>
          {history.length > 1 && (
            <div style={{ marginBottom: "1rem" }}>
              <div style={subtle}>
                Health trend (last {history.length} runs)
              </div>
              <svg
                width="100%"
                height="44"
                viewBox="0 0 300 44"
                role="img"
                aria-label="Audit health trend"
              >
                <polyline
                  fill="none"
                  stroke="var(--color-kumo-brand, #f6821f)"
                  strokeWidth="2"
                  points={history
                    .map(
                      (h, i) =>
                        `${(i / Math.max(1, history.length - 1)) * 296 + 2},${42 - (Math.max(0, Math.min(100, h.healthScore)) / 100) * 38}`,
                    )
                    .join(" ")}
                />
              </svg>
              <div style={subtle}>
                {history[history.length - 1].healthScore -
                  history[0].healthScore >=
                0
                  ? "+"
                  : ""}
                {history[history.length - 1].healthScore -
                  history[0].healthScore}{" "}
                since {new Date(history[0].at).toLocaleDateString()}
              </div>
            </div>
          )}
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>URL</th>
                <th style={thStyle}>Score</th>
                <th style={thStyle}>Issues</th>
              </tr>
            </thead>
            <tbody>
              {(audit.report || []).map((row, i) => (
                <tr key={row.url || i}>
                  <td style={tdStyle}>
                    <div style={{ fontWeight: 600 }}>{row.title}</div>
                    <div style={subtle}>{row.url}</div>
                  </td>
                  <td style={tdStyle}>{row.score}</td>
                  <td style={tdStyle}>
                    {(row.issues || []).slice(0, 3).join("; ") || "None"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function LinksTab() {
  const [entryId, setEntryId] = React.useState("");
  const [result, setResult] = React.useState<LinksResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const lookup = async () => {
    if (!entryId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await callSeoApi(
        `/_emdash/api/plugins/emdash-seo/v1/links/opportunities?id=${encodeURIComponent(entryId.trim())}`,
      );
      if (typeof data.error === "string") {
        setError(data.error);
      } else {
        setResult({
          id: String(data.id ?? entryId.trim()),
          total: typeof data.total === "number" ? data.total : 0,
          opportunities: Array.isArray(data.opportunities)
            ? data.opportunities
            : [],
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoading(false);
  };

  return (
    <div style={{ maxWidth: 840 }}>
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <input
          type="text"
          value={entryId}
          onChange={(e) => setEntryId(e.target.value)}
          placeholder="Entry ID (e.g. post-1)"
          style={inputStyle}
        />
        <button
          type="button"
          onClick={lookup}
          disabled={loading}
          style={btnStyle}
        >
          {loading ? "Searching..." : "Find Links"}
        </button>
      </div>
      {error && (
        <div
          style={{ ...subtle, color: "var(--text-color-kumo-danger, #f87171)" }}
        >
          {error}
        </div>
      )}
      {result && (
        <div>
          <div style={{ ...subtle, marginBottom: "0.5rem" }}>
            {result.total} opportunit{result.total === 1 ? "y" : "ies"} for{" "}
            {result.id}
          </div>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Target</th>
                <th style={thStyle}>Keyword</th>
                <th style={thStyle}>Snippet</th>
              </tr>
            </thead>
            <tbody>
              {(result.opportunities || []).map((o, i) => (
                <tr key={o.targetId || i}>
                  <td style={tdStyle}>{o.targetId}</td>
                  <td style={tdStyle}>{o.matchedKeyword}</td>
                  <td style={tdStyle}>{o.snippet}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export { BulkMetaTab } from "./HubBulkMetaTab.js";

const btnStyle: React.CSSProperties = {
  padding: "0.375rem 0.875rem",
  borderRadius: 6,
  background: "var(--color-kumo-brand, #f6821f)",
  color: "var(--color-kumo-contrast, #ffffff)",
  border: "none",
  cursor: "pointer",
  fontWeight: 600,
  fontSize: "0.8125rem",
};

const btnGhostStyle: React.CSSProperties = {
  padding: "0.375rem 0.875rem",
  borderRadius: 6,
  background: "transparent",
  color: "var(--text-color-kumo-default, #ededed)",
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.2))",
  cursor: "pointer",
  fontSize: "0.8125rem",
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: "0.375rem 0.625rem",
  borderRadius: 6,
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.15))",
  background: "var(--color-kumo-control, #1a1a1a)",
  color: "var(--text-color-kumo-default, #ededed)",
  fontSize: "0.8125rem",
};
