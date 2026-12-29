# WebABC SEO Suite (`@emdash/plugin-seo`)

Enterprise Search (SEO), Generative Engine Optimization (GEO), and Answer Engine Optimization (AEO) suite for **EmDash CMS 1.8.0** and **Astro 7**. Built as an **in-process native plugin** with zero heavy runtime dependencies, sub-10ms CPU execution, and full compatibility with **Cloudflare Workers Free Tier** and Paid tiers.

## Capabilities

### 1. Unified Admin Hub & Native Editor Extensions

- **Admin Navigation (`/_emdash/admin/plugins/emdash-seo/*`):**
  - **SEO Settings:** Organization / LocalBusiness / Person identity, social profiles, breadcrumbs, and encrypted `secret` settings (`indexnowKey`, `digestEmail`).
  - **SERP & Social Preview:** Proportional Arial/Roboto pixel-width SERP metering (`580px` title, `920px` desktop / `680px` mobile description) plus OpenGraph and X Card previews.
  - **Readability Checker:** Sentence difficulty, passive voice, transition words, and simplification scoring.
  - **Alt Image Auditor:** Missing alt detection, filename-to-alt synthesis, and Core Web Vitals checks (missing `width`/`height` CLS risk, eager/lazy LCP risk).
  - **Redirects & 404s:** Exact/regex/410/451 redirects, fuzzy Levenshtein/Jaccard 404 suggestions, automatic 301 slug-change redirects, and one-click redirect chain flattening.
- **Native EmDash 1.8.0 Editor Extensions:**
  - `editorPanels`: Live **SEO & GEO Score** sidebar panel (`editor/panel`) with multi-keyword distribution & stuffing checks.
  - `editorActions`: One-click **Auto-Fill SEO Meta** action (`editor/autofill`).
  - `fieldWidgets`: `emdash-seo:focus-keyword` and `emdash-seo:seo-suite`.
- **Zero-Emoji UI Policy:** All admin UI icons use clean inline SVGs (`packages/emdash-seo/src/admin/icons.tsx`).

### 2. Generative & Answer Engine Optimization (GEO & AEO)

- **GEO Citation Readiness:** Scores direct-answer lead paragraphs, Markdown/HTML tables, structured lists, citation density, freshness signals, and verifiable facts.
- **AI Crawler Governance:** Granular `robots.txt` policies (`allow-all`, `search-only`, `block-training`, `block-all`) covering 13 AI search crawlers and 8 AI training bots.
- **Edge Protocol Endpoints (`GET` + `HEAD` + weak `ETag` / `304 Not Modified`):**
  - `/sitemap.xml`, `/sitemap-index.xml`, `/sitemap-news.xml`, `/sitemap.xsl`
  - `/robots.txt`, `/llms.txt`, `/llms-full.txt`, `/schemamap.xml`
  - `/.well-known/mcp.json`, `/<indexnow-key>.txt`, `/rss.xml` (with Yoast-style canonical backlink attribution)
- **HTTP SEO Headers:** Emits `Link: <canonical>; rel="canonical"` and `X-Robots-Tag` on non-HTML exports (Markdown and RSS).

### 3. Connected JSON-LD `@graph`, PRO Schemas & Validator

- **Auto-Inferred & Overridable Schemas:** `BlogPosting`, `Article`, `TechArticle`, `HowTo`, `FAQPage`, `Service`, `Product`, `AboutPage`, `ContactPage`, plus PRO rich-result nodes (`VideoObject`, `Course`, `Event`, `Review`, and Wikidata/Wikipedia `GroundedEntity`).
- **Pre-Publish Schema Validator:** `validateSchemaGraph()` checks Google Rich Results required/recommended fields and internal `@id` references.
- **Author & Reviewer E-E-A-T:** Full `author` and `reviewedBy` credentials (`jobTitle`, `worksFor`, `sameAs`).

### 4. Technical SEO Diagnostics & Native MCP Tools

Exposes 10 native EmDash 1.8.0 MCP tools (with Zod input schemas) and matching `/v1/*` routes:

| MCP Tool | Route | Purpose |
| --- | --- | --- |
| `audit_seo` | `mcp/audit` | Sitewide SEO & GEO health audit |
| `analyze_content` | `mcp/analyze` | Keyword, readability, entity, and technical audit |
| `audit_geo` | `mcp/geo-audit` | Composite SEO + GEO citability & AEO score |
| `generate_blog_brief` | `mcp/blog-brief` | Structured SEO/GEO brief with entities & FAQs |
| `check_cannibalization` | `mcp/cannibalization` | Focus-keyword cannibalization & orphan-page audit |
| `sync_search_telemetry` | `mcp/telemetry` | Ingest GSC striking-distance queries & CrUX CWV |
| `plan_content_refresh` | `mcp/refresh-plan` | Prioritized P0/P1/P2 content refresh queue |
| `audit_crawl_budget` | `mcp/crawl-audit` | Redirect chains, duplicates, AI policy & noindex leaks |
| `validate_schema` | `mcp/schema-validate` | JSON-LD `@graph` Rich Results & `@id` validator |
| `flatten_redirect_chains` | `mcp/redirects-flatten` | Collapse multi-hop redirect chains (`A -> B -> C` to `A -> C`) |

## Installation

```bash
bun add @emdash/plugin-seo
```

## Configuration in Astro 7 + EmDash 1.8.0

In `astro.config.mjs`:

```javascript
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";
import { webabcSeoPlugin } from "@emdash/plugin-seo";

export default defineConfig({
  site: "https://example.com",
  integrations: [
    emdash({
      plugins: [
        webabcSeoPlugin({
          siteName: "My Company",
          titleTemplate: "%title% | %siteName%",
          defaultDescription: "Premium services and expert solutions.",
          siteUrl: "https://example.com",
          aiCrawlerPolicy: "search-only",
          enableSitemap: true,
          enableRobots: true,
          enableLlmsTxt: true,
          enableSchemaMap: true,
          enableAgentManifest: true,
        }),
      ],
    }),
  ],
});
```

### Subpath Exports

- `@emdash/plugin-seo` — main plugin factory, core engines, and PRO exports
- `@emdash/plugin-seo/pro` — standalone PRO SEO/AEO/GEO engines (SERP pixel width, PRO schemas, schema validator, keyword distribution, image SEO/CWV, crawl budget auditor, redirect chain flattener, refresh planner, GEO citation readiness)
- `@emdash/plugin-seo/head` — `SeoHead.astro`
- `@emdash/plugin-seo/components/Breadcrumbs` — `Breadcrumbs.astro`
- `@emdash/plugin-seo/components/TableOfContents` — `TableOfContents.astro`
- `@emdash/plugin-seo/components/FaqBlock` — `FaqBlock.astro`

## Quality & Architecture Constraints

- **Zero Heavy Dependencies:** Pure TypeScript; no Cheerio or jsdom at runtime.
- **Modular Source Files:** Every file under `packages/emdash-seo/src/` stays at or under 500 lines.
- **Edge-First Performance:** Pre-compiled `<head>` and `@graph` caches on save plus weak `ETag` / `304` caching on protocol endpoints.

## License

MIT
