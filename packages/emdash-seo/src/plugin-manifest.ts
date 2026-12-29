import { z } from "zod";

/**
 * EmDash CMS 1.8.0 plugin manifest contracts:
 * - Current (non-deprecated) capabilities per `@emdash-cms/plugin-types@0.6.1`
 * - Encrypted `secret` settings schema (`admin.settingsSchema`)
 * - Admin sidebar pages, field widgets, and native editor panels/actions
 * - Native MCP tool definitions with Zod `input` schemas (`mcp.tools`)
 */

export const EMDASH_SEO_VERSION = "1.8.0";

export const EMDASH_SEO_ALLOWED_HOSTS = ["api.indexnow.org"] as const;

export const EMDASH_SEO_CAPABILITIES = [
  "content:read",
  "content:write",
  "hooks.page-fragments:register",
  "network:request",
  "email:send",
  "schema:read",
  "redirects:write",
  "bylines:read",
  "taxonomies:read",
] as const;

export const EMDASH_SEO_ADMIN_PAGES = [
  { path: "/settings", label: "WebABC SEO", icon: "globe", group: "SEO" },
  { path: "/preview", label: "SERP Preview", icon: "eye", group: "SEO" },
  {
    path: "/fuzzy-redirects",
    label: "Redirects & 404s",
    icon: "arrow-right",
    group: "SEO",
  },
  {
    path: "/readability",
    label: "Readability",
    icon: "book-open",
    group: "SEO",
  },
  { path: "/alt-auditor", label: "Alt Auditor", icon: "image", group: "SEO" },
];

export const EMDASH_SEO_FIELD_WIDGETS = [
  {
    name: "focus-keyword",
    label: "Focus Keyword",
    fieldTypes: ["string" as const],
  },
  {
    name: "seo-suite",
    label: "SEO Suite",
    fieldTypes: ["json" as const],
  },
];

const DRAFT_SEO_FIELDS = [
  "title",
  "excerpt",
  "content",
  "slug",
  "focus_keyword",
];

export const EMDASH_SEO_EDITOR_PANELS = [
  {
    id: "seo-geo-live",
    title: "SEO & GEO Score",
    route: "editor/panel",
    order: 10,
    draft: { fields: DRAFT_SEO_FIELDS },
  },
];

export const EMDASH_SEO_EDITOR_ACTIONS = [
  {
    id: "seo-autofill",
    label: "Auto-Fill SEO Meta",
    route: "editor/autofill",
    placement: "overflow" as const,
    draft: { fields: DRAFT_SEO_FIELDS },
  },
];

export const EMDASH_SEO_SETTINGS_SCHEMA = {
  indexnowKey: {
    type: "secret" as const,
    label: "IndexNow API Key",
    description:
      "Encrypted IndexNow key used to notify Bing, Yandex, and Naver on publish.",
  },
  digestEmail: {
    type: "email" as const,
    label: "Weekly SEO Digest Recipient",
    description: "Email address for automated weekly SEO health digests.",
  },
};

export const EMDASH_SEO_MCP_TOOLS = {
  audit_seo: {
    route: "mcp/audit",
    description:
      "Run a full site SEO & GEO audit across published collections and return health scores and issues.",
    input: z.object({
      collections: z.array(z.string()).optional(),
    }),
  },
  analyze_content: {
    route: "mcp/analyze",
    description:
      "Analyze content HTML/Markdown for focus keyword optimization, readability, entities, and technical SEO.",
    input: z.object({
      title: z.string().min(1),
      content: z.string().min(1),
      focusKeyword: z.string().optional(),
      focusKeywords: z.array(z.string()).optional(),
      metaDescription: z.string().optional(),
      slug: z.string().optional(),
    }),
  },
  audit_geo: {
    route: "mcp/geo-audit",
    description:
      "Compute composite SEO + GEO citability, AI crawler readiness, and AEO passage scores for a document.",
    input: z.object({
      title: z.string().optional(),
      content: z.string().min(1),
      metaDescription: z.string().optional(),
      focusKeyword: z.string().optional(),
    }),
  },
  generate_blog_brief: {
    route: "mcp/blog-brief",
    description:
      "Generate a structured SEO + GEO blog brief with target entities, heading outline, and FAQ prompts.",
    input: z.object({
      topic: z.string().min(1),
      focusKeyword: z.string().optional(),
      intent: z.string().optional(),
      audience: z.string().optional(),
      pillarUrl: z.string().optional(),
    }),
  },
  check_cannibalization: {
    route: "mcp/cannibalization",
    description:
      "Inspect the KV link & focus-keyword index for keyword cannibalization conflicts and orphan pages.",
    input: z.object({}),
  },
  sync_search_telemetry: {
    route: "mcp/telemetry",
    description:
      "Ingest Google Search Console striking-distance queries (positions 4-20) and CrUX Core Web Vitals.",
    input: z.object({
      source: z.string().optional(),
      queries: z
        .array(
          z.object({
            query: z.string(),
            page: z.string(),
            position: z.number(),
            impressions: z.number().optional(),
            clicks: z.number().optional(),
          }),
        )
        .optional(),
      cwv: z
        .object({
          lcpMs: z.number().optional(),
          inpMs: z.number().optional(),
          cls: z.number().optional(),
          origin: z.string().optional(),
        })
        .optional(),
    }),
  },
  plan_content_refresh: {
    route: "mcp/refresh-plan",
    description:
      "Generate a prioritized P0/P1/P2 content refresh queue combining GSC striking-distance queries, cannibalization, orphan status, and content age.",
    input: z.object({}),
  },
  audit_crawl_budget: {
    route: "mcp/crawl-audit",
    description:
      "Audit sitewide crawl budget for multi-hop redirect chains, duplicate redirect rules, and conflicting AI crawler policies.",
    input: z.object({}),
  },
  validate_schema: {
    route: "mcp/schema-validate",
    description:
      "Validate a JSON-LD @graph object against Google Rich Results required/recommended properties and internal @id references.",
    input: z.object({
      graph: z.object({
        "@graph": z.array(z.record(z.string(), z.unknown())),
      }),
    }),
  },
  flatten_redirect_chains: {
    route: "mcp/redirects-flatten",
    description:
      "Collapse multi-hop exact-match redirect chains (A -> B -> C) into single-hop redirects (A -> C) while preserving 410/451 rules and preventing loops.",
    input: z.object({
      dryRun: z.boolean().optional(),
    }),
  },
} as const;
