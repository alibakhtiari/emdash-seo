import * as React from "react";

export interface FieldDef {
  key: string;
  type: "string" | "select";
  label: string;
  description?: string;
  multiline?: boolean;
  options?: Array<{ value: string; label: string }>;
  default?: string;
  section?: string;
}

export const FIELDS: FieldDef[] = [
  {
    key: "siteRepresents",
    type: "select",
    label: "Site represents",
    description: "Does this site represent a person or an organization?",
    options: [
      { value: "person", label: "Person" },
      { value: "organization", label: "Organization" },
    ],
    default: "person",
    section: "general",
  },
  {
    key: "separator",
    type: "select",
    label: "Title separator",
    description: "Character between page title and site name",
    options: [
      { value: " â€” ", label: "â€” (em dash)" },
      { value: " | ", label: "| (pipe)" },
      { value: " - ", label: "- (hyphen)" },
      { value: " آ· ", label: "آ· (dot)" },
    ],
    default: " | ",
    section: "general",
  },
  {
    key: "defaultDescription",
    type: "string",
    label: "Default meta description",
    description: "Fallback for pages without their own",
    multiline: true,
    section: "general",
  },
  {
    key: "enableDynamicOgFallback",
    type: "select",
    label: "Dynamic SVG OpenGraph Card Fallback",
    description:
      "Generate a 1200x630 edge SVG social card when a post lacks a featured image",
    options: [
      { value: "true", label: "Enabled" },
      { value: "false", label: "Disabled" },
    ],
    default: "true",
    section: "general",
  },
  {
    key: "personName",
    type: "string",
    label: "Person name",
    description: "Full name of the person this site represents",
    section: "person",
  },
  {
    key: "personDescription",
    type: "string",
    label: "Person bio",
    description: "Short biography (max 250 characters for schema.org)",
    multiline: true,
    section: "person",
  },
  {
    key: "personImageUrl",
    type: "string",
    label: "Person image URL",
    description: "URL to the person's photo",
    section: "person",
  },
  {
    key: "personJobTitle",
    type: "string",
    label: "Person job title",
    description: "Job title for schema.org Person",
    section: "person",
  },
  {
    key: "personUrl",
    type: "string",
    label: "Person URL",
    description: "About page or personal website",
    section: "person",
  },
  {
    key: "orgName",
    type: "string",
    label: "Organization name",
    section: "org",
  },
  {
    key: "orgLogoUrl",
    type: "string",
    label: "Organization logo URL",
    section: "org",
  },
  {
    key: "socialTwitter",
    type: "string",
    label: "X (Twitter) URL",
    section: "social",
  },
  {
    key: "socialFacebook",
    type: "string",
    label: "Facebook URL",
    section: "social",
  },
  {
    key: "socialLinkedIn",
    type: "string",
    label: "LinkedIn URL",
    section: "social",
  },
  {
    key: "socialInstagram",
    type: "string",
    label: "Instagram URL",
    section: "social",
  },
  {
    key: "socialYouTube",
    type: "string",
    label: "YouTube URL",
    section: "social",
  },
  {
    key: "socialGitHub",
    type: "string",
    label: "GitHub URL",
    section: "social",
  },
  {
    key: "socialBluesky",
    type: "string",
    label: "Bluesky URL",
    section: "social",
  },
  {
    key: "socialMastodon",
    type: "string",
    label: "Mastodon URL",
    section: "social",
  },
  {
    key: "socialWikipedia",
    type: "string",
    label: "Wikipedia URL",
    section: "social",
  },
  {
    key: "defaultAuthorName",
    type: "string",
    label: "Default author name",
    description:
      "Fallback author for articles and posts without an explicit author",
    section: "author",
  },
  {
    key: "defaultAuthorJobTitle",
    type: "string",
    label: "Author job title / credentials",
    description:
      "Job title or specialty for schema.org Person E-E-A-T (e.g. Lead Architect, Senior Editor)",
    section: "author",
  },
  {
    key: "defaultAuthorWorksFor",
    type: "string",
    label: "Author affiliated organization",
    description: "Company or institution the author represents",
    section: "author",
  },
  {
    key: "defaultAuthorImageUrl",
    type: "string",
    label: "Author photo / avatar URL",
    description: "Square avatar photo for Person schema",
    section: "author",
  },
  {
    key: "defaultAuthorSameAs",
    type: "string",
    label: "Author authority links (sameAs)",
    description:
      "Comma-separated URLs to author LinkedIn, GitHub, Wikipedia, or MuckRack profiles",
    multiline: true,
    section: "author",
  },
  {
    key: "enableGeoOptimization",
    type: "select",
    label: "GEO (Generative Engine Optimization)",
    description:
      "Optimize content for AI search engines (ChatGPT Search, Google AI Overviews, Perplexity, Claude)",
    options: [
      { value: "true", label: "Enabled" },
      { value: "false", label: "Disabled" },
    ],
    default: "true",
    section: "geo_aeo",
  },
  {
    key: "enableAeoOptimization",
    type: "select",
    label: "AEO (Answer Engine Optimization)",
    description:
      "Optimize for voice search & Google Featured Snippets with direct answers and speakable specs",
    options: [
      { value: "true", label: "Enabled" },
      { value: "false", label: "Disabled" },
    ],
    default: "true",
    section: "geo_aeo",
  },
  {
    key: "defaultSpeakableSelectors",
    type: "string",
    label: "Speakable CSS Selectors",
    description:
      "CSS selectors for voice assistants (comma-separated, e.g. #field-excerpt, .post-lead, .aeo-summary)",
    default: "#field-excerpt, .post-lead, .aeo-summary",
    section: "geo_aeo",
  },
  {
    key: "nlwebEndpoint",
    type: "string",
    label: "NLWeb endpoint URL",
    description:
      'Absolute URL of conversational endpoint for agent discovery. Emits <link rel="nlweb" href="...">.',
    section: "discovery",
  },
  {
    key: "digest_enabled",
    type: "select",
    label: "Weekly audit digest",
    description:
      "Run the sitewide audit weekly via host cron and email score deltas.",
    options: [
      { value: "false", label: "Disabled" },
      { value: "true", label: "Enabled" },
    ],
    default: "false",
    section: "discovery",
  },
  {
    key: "digest_email",
    type: "string",
    label: "Digest recipient email",
    description: "Where the weekly SEO digest is sent.",
    section: "discovery",
  },
  {
    key: "aiCrawlerPolicy",
    type: "select",
    label: "AI crawler policy",
    description:
      "Allow all AI bots, search citers only (recommended: citations without training), or block all. llms.txt and /.well-known/mcp.json stay open.",
    options: [
      { value: "allow-all", label: "Allow all" },
      { value: "search-only", label: "Search citers only (recommended)" },
      { value: "block-all", label: "Block all" },
    ],
    default: "allow-all",
    section: "discovery",
  },
  {
    key: "noindexCategory",
    type: "select",
    label: "Noindex category archives",
    description:
      "Prevent category archive pages from appearing in search results",
    options: [
      { value: "true", label: "Noindex" },
      { value: "false", label: "Index" },
    ],
    default: "false",
    section: "taxonomies",
  },
  {
    key: "noindexTag",
    type: "select",
    label: "Noindex tag archives",
    description: "Prevent tag archive pages from appearing in search results",
    options: [
      { value: "true", label: "Noindex" },
      { value: "false", label: "Index" },
    ],
    default: "false",
    section: "taxonomies",
  },
  {
    key: "noindexAuthor",
    type: "select",
    label: "Noindex author archives",
    description:
      "Prevent author archive pages from appearing in search results",
    options: [
      { value: "true", label: "Noindex" },
      { value: "false", label: "Index" },
    ],
    default: "false",
    section: "taxonomies",
  },
  {
    key: "noindexDate",
    type: "select",
    label: "Noindex date archives",
    description:
      "Prevent year/month/day archive pages from appearing in search results",
    options: [
      { value: "true", label: "Noindex" },
      { value: "false", label: "Index" },
    ],
    default: "true",
    section: "taxonomies",
  },
  {
    key: "noindexSearch",
    type: "select",
    label: "Noindex internal search",
    description:
      "Prevent internal search result pages from appearing in search results",
    options: [
      { value: "true", label: "Noindex" },
      { value: "false", label: "Index" },
    ],
    default: "true",
    section: "taxonomies",
  },
];

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.5rem 0.75rem",
  borderRadius: 6,
  border: "1px solid var(--color-kumo-line, rgba(255, 255, 255, 0.15))",
  background: "var(--color-kumo-control, #1a1a1a)",
  color: "var(--text-color-kumo-default, #ededed)",
  fontSize: "0.875rem",
  fontFamily: "inherit",
  boxSizing: "border-box",
};

export function Field({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div style={{ marginBottom: "1rem" }}>
      <label
        style={{
          display: "block",
          fontWeight: 500,
          marginBottom: 4,
          fontSize: "0.875rem",
          color: "var(--text-color-kumo-strong, #ffffff)",
        }}
      >
        {field.label}
      </label>
      {field.description && (
        <div
          style={{
            fontSize: "0.75rem",
            color: "var(--text-color-kumo-subtle, #a0a0a0)",
            marginBottom: 4,
          }}
        >
          {field.description}
        </div>
      )}
      {field.type === "select" ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={inputStyle}
        >
          {field.options?.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              style={{
                background: "var(--color-kumo-elevated, #202020)",
                color: "var(--text-color-kumo-default, #ededed)",
              }}
            >
              {opt.label}
            </option>
          ))}
        </select>
      ) : field.multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          style={{ ...inputStyle, resize: "vertical" }}
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={inputStyle}
        />
      )}
    </div>
  );
}

export type HubTab =
  | "settings"
  | "studio"
  | "preview"
  | "readability"
  | "alts"
  | "redirects"
  | "audit"
  | "links"
  | "bulk";
