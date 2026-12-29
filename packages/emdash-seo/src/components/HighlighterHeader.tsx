import * as React from "react";

export interface HighlighterHeaderProps {
  showEditor: boolean;
  viewMode: "split" | "editor" | "preview";
  onChangeViewMode: (mode: "split" | "editor" | "preview") => void;
}

const MODES: Array<{ id: "split" | "editor" | "preview"; label: string }> = [
  { id: "split", label: "Side-by-Side" },
  { id: "editor", label: "Editor Only" },
  { id: "preview", label: "Highlights Only" },
];

export function HighlighterHeader({
  showEditor,
  viewMode,
  onChangeViewMode,
}: HighlighterHeaderProps) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingBottom: "1rem",
        borderBottom:
          "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
        marginBottom: "1rem",
      }}
    >
      <div>
        <h2
          style={{
            margin: 0,
            fontSize: "1.125rem",
            fontWeight: 700,
            color: "var(--text-color-kumo-strong, #ffffff)",
          }}
        >
          Live Hemingway Readability Analyzer
        </h2>
        <span
          style={{
            fontSize: "0.8125rem",
            color: "var(--text-color-kumo-subtle, #a0a0a0)",
          }}
        >
          Real-time sentence rhythm, cognitive load, and passive voice auditing
          (debounced 150ms).
        </span>
      </div>

      {showEditor && (
        <div
          style={{
            display: "flex",
            gap: 4,
            background: "var(--color-kumo-recessed, #141414)",
            padding: 3,
            borderRadius: 6,
            border:
              "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.1))",
          }}
        >
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeViewMode(m.id)}
              style={{
                border: "none",
                background:
                  viewMode === m.id
                    ? "var(--color-kumo-contrast, #ffffff)"
                    : "transparent",
                color:
                  viewMode === m.id
                    ? "var(--color-kumo-canvas, #000000)"
                    : "var(--text-color-kumo-subtle, #a0a0a0)",
                fontWeight: viewMode === m.id ? 600 : 400,
                fontSize: "0.75rem",
                padding: "4px 10px",
                borderRadius: 4,
                cursor: "pointer",
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
