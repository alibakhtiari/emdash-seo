# WordPress to EmDash & Astro Migration Plan

## 1. Migration Overview

This document outlines the systematic, zero-downtime migration strategy for transitioning any content-rich **WordPress** website into a blazing-fast, edge-rendered **Astro + EmDash CMS** architecture deployed on Cloudflare Workers, powered by the **WebABC SEO Suite** (`@emdash/plugin-seo` / `webabcSeoPlugin`).

---

## 2. Source Site Audit & Inventory Strategy

### 2.1 Stack Assessment

- **CMS:** WordPress (v5.6+)
- **Themes & Page Builders:** Block themes, classic themes, Kadence, Elementor, or Gutenberg
- **SEO Plugins:** Rank Math SEO (Free/Pro), Yoast SEO (Free/Premium), All in One SEO, or SEOPress
- **Target Runtime:** Cloudflare Workers (Free & Paid tiers), D1 Database, R2 Object Storage

### 2.2 Content Classification & URL Map

A thorough migration classifies the existing site inventory into structured EmDash collections:

#### Core Landing Pages

- `/` — Homepage (hero, value propositions, social proof, reviews, FAQs)
- `/pricing/` — Transparent pricing tables and packages
- `/gallery/` / `/portfolio/` — Case studies and portfolio showcase
- `/faq/` — Comprehensive question and answer repository
- `/contact-us/` — Contact information, location maps, inquiry forms
- `/terms/` & `/privacy-policy/` — Legal terms and policies

#### Primary Service / Product Pages

- `/{service-slug}/` — Dedicated landing pages with schema-rich structured data (`LocalBusiness`, `Service`, `OfferCatalog`).

#### Category & Taxonomy Subpages

- `/{service-slug}/{sub-region}/` or `/{parent-category}/{child-category}/` — Hierarchical landing pages with automated breadcrumbs.

#### Articles & Guides (`/blog/` or `/{slug}/`)

- Editorial content and tutorials preserved with original permalink structures and author attributions.

---

## 3. EmDash Collections Structure

In EmDash (`seed/seed.json` & D1 tables), content is structured into three clean, extensible collections:

```typescript
// 1. Services Collection ('services')
{
  slug: "services",
  label: "Services",
  urlPattern: "/{slug}",
  supports: ["drafts", "revisions", "preview", "search", "seo"],
  fields: [
    { slug: "title", label: "Service Name", type: "string", required: true },
    { slug: "short_description", label: "Short Description", type: "text" },
    { slug: "featured_image", label: "Featured Image", type: "image" },
    { slug: "price_starting_at", label: "Starting Price", type: "number" },
    { slug: "content", label: "Service Details", type: "portableText" },
    { slug: "faqs", label: "Frequently Asked Questions", type: "json" },
    { slug: "benefits", label: "Key Benefits", type: "json" },
    { slug: "service_type", label: "Schema Service Type", type: "string" }
  ]
}

// 2. Posts Collection ('posts')
{
  slug: "posts",
  label: "Blog Articles",
  urlPattern: "/{slug}", // Preserves root permalinks without forced subfolders
  supports: ["drafts", "revisions", "preview", "scheduling", "search", "seo"],
  fields: [
    { slug: "title", label: "Title", type: "string", required: true },
    { slug: "featured_image", label: "Featured Image", type: "image" },
    { slug: "content", label: "Content", type: "portableText" },
    { slug: "excerpt", label: "Excerpt", type: "text" }
  ]
}

// 3. Pages Collection ('pages')
{
  slug: "pages",
  label: "Pages",
  urlPattern: "/{slug}",
  supports: ["drafts", "revisions", "preview", "search", "seo"],
  fields: [
    { slug: "title", label: "Page Title", type: "string", required: true },
    { slug: "content", label: "Content", type: "portableText" }
  ]
}
```

---

## 4. URL Preservation & Redirection Strategy

To protect existing search engine rankings and domain equity:

1. **Zero URL Mutation:**
   - Every WordPress post, page, and service retains its exact slug and trailing slash behavior (handled via Astro middleware).
2. **Edge Redirection Matrix:**
   - WordPress redirect tables (such as `wp_rank_math_redirections`) are extracted and loaded into Cloudflare D1.
   - Astro middleware evaluates incoming URLs at the edge ($<1\text{ms}$) before route matching:
     - If matched, sends an instant `301 Moved Permanently`.
     - If 404, increments the hit counter in `seo_404_logs` for real-time monitoring and 404 recovery.

---

## 5. WordPress Blocks to Astro Component Transformation

WordPress block elements are parsed and transformed during migration:

| WordPress / Block Element                                                    | Transformation in EmDash & Astro                                                                                                                                                    |
| :--------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<!-- wp:rank-math/faq-block -->` / `div#rank-math-faq` / Kadence Accordions | Auto-extracted into structured `data.seo.faqs` by the `content:beforeSave` hook and rendered via `<FaqBlock.astro>` with Google `FAQPage` schema                                    |
| `<!-- wp:rank-math/toc-block -->` / `#rank-math-toc`                         | Detected and cleanly stripped from post body by `content:beforeSave`, dynamically rendered via `<TableOfContents.astro>` with heading slug anchors and Google `ItemList` jump links |
| `wp:kadence/rowlayout` / Gutenberg columns                                   | Responsive CSS Grid / Flexbox Astro container (`Container.astro`)                                                                                                                   |
| `wp:image`                                                                   | Astro `<Image />` component with automated WebP/AVIF format and responsive `srcset`                                                                                                 |
| Info Box & Icons                                                             | Modern SVG feature badges with zero runtime CSS overhead                                                                                                                            |
| Form Plugins                                                                 | Modern Astro server endpoint `/api/contact` posting directly to email / CRM                                                                                                         |

---

## 6. Migration Execution Steps

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Developer / Migration Engineer
    participant WP as WordPress Source Site
    participant Helper as Helper Plugin (emdash-export-helper.php)
    participant Migrator as EmDash Native Migrator (emdash site import)
    participant Hook as SEO Plugin Hook (content:beforeSave)
    participant D1 as Cloudflare D1 / Local SQLite
    participant Astro as Astro + EmDash Frontend

    Admin->>WP: (Optional) Install helper plugin for custom tables/redirects
    Admin->>Migrator: Launch Import via Admin GUI (Settings -> Transfer / Import)
    Migrator->>WP: Ingest Posts, Pages, Categories, Tags & Media via WP REST API
    Migrator->>Hook: Trigger content:beforeSave for each entry
    Hook->>Hook: Parse Rank Math/Yoast SEO meta, extract FAQs, and strip static TOC
    Hook->>D1: Save normalized entries to D1 with data.seo
    Admin->>Helper: Export wp_rank_math_redirections into edge redirects table
    Admin->>Astro: Run bun dev to verify preview & SEO audit
    Astro->>Admin: 100/100 Health Score & SERP Previews verified
```

## WordPress & SEO Plugins Import Guide for EmDash CMS & Astro

## 1. Overview

This guide explains how to extract content, media, Gutenberg / block builder elements, and Rank Math / Yoast SEO metadata from any **WordPress** installation and import them into **EmDash CMS + Astro**.

You have two simple options to connect and extract:

- **Option A (Recommended — Direct REST API via `.env`):** No plugin installation required on WordPress. Just generate an **Application Password** in WordPress admin and add it to `.env`.
- **Option B (1-File Helper WordPress Plugin):** Upload a single PHP helper file (`scripts/emdash-export-helper.php`) to WordPress to export custom tables (`wp_rank_math_redirections`), schemas, and settings in one click.

---

## 2. Option A: EmDash Native Migrator (Recommended)

WordPress (v5.6+) has native Application Passwords built into core. EmDash's official native migrator connects directly to your WordPress site and automatically triggers the `@emdash/plugin-seo` lifecycle hooks during ingestion.

### Step 1: Create an Application Password in WordPress

1. Log in to your WordPress dashboard (`https://my-wordpress-site.com/wp-admin/`).
2. Go to **Users** $\rightarrow$ **Profile** (or **All Users** $\rightarrow$ Edit your user).
3. Scroll down to the **Application Passwords** section.
4. In the "New Application Password Name" field, enter `EmDash Migration`.
5. Click **Add New Application Password**.
6. Copy the generated 24-character password (e.g. `abcd efgh ijkl mnop qrst uvwx`).

### Step 2: Run the Official EmDash GUI Migrator

1. Start your development server:
   ```bash
   bun run dev
   ```
2. Open your browser and navigate to:
   `http://localhost:4321/_emdash/admin` $\rightarrow$ **Settings** $\rightarrow$ **Transfer / Import**
3. Enter your WordPress site URL, username, and the Application Password created in Step 1.
4. Click **Start Import**.

### What Happens Automatically:

- Downloads all posts, pages, and media metadata via the native EmDash pipeline.
- EmDash fires the `content:beforeSave` hook on each post.
- `@emdash/plugin-seo` intercepts every entry:
  - Queries Rank Math / Yoast metadata (`metaTitle`, `metaDescription`, `focusKeywords`, `noIndex`, `canonicalUrl`, schemas).
  - Automatically extracts Rank Math & Kadence FAQ blocks into `data.seo.faqs`.
  - Automatically strips static Gutenberg Rank Math TOC blocks so Astro's dynamic `<TableOfContents />` renders live anchor links and `ItemList` schema.

---

## 3. Option B: 1-File Companion Helper Plugin (`scripts/emdash-export-helper.php`)

If you have custom redirect rules stored in third-party database tables (such as `wp_rank_math_redirections` or John Godley's `redirection_items`, which are not exposed over standard WP REST API), you can drop in our lightweight companion helper:

1. Copy [`scripts/emdash-export-helper.php`](../scripts/emdash-export-helper.php) into `/wp-content/plugins/emdash-export-helper/emdash-export-helper.php` on WordPress (or paste into your child theme `functions.php`).
2. Activate it in **Plugins** $\rightarrow$ **Installed Plugins**.
3. It exposes a protected endpoint:
   `GET https://my-wordpress-site.com/wp-json/emdash-export/v1/redirects?secret=YOUR_SECRET_KEY`
4. The edge redirect matcher (`@emdash/plugin-seo/routes/redirects`) imports the resulting rules directly.
5. Deactivate and delete the helper plugin once migration is complete.

---

## 4. Rank Math & Yoast SEO Data Mapping Table

| WordPress / SEO Plugin Field                             | Target WebABC SEO Schema (`data.seo`) | Description & Value Transformation                                                   |
| :------------------------------------------------------- | :------------------------------------ | :----------------------------------------------------------------------------------- |
| `rank_math_title` / `_yoast_wpseo_title`                 | `metaTitle`                           | Replaces variables like `%title% %sep% %sitename%`                                   |
| `rank_math_description` / `_yoast_wpseo_metadesc`        | `metaDescription`                     | Cleaned text snippet for SERP                                                        |
| `rank_math_focus_keyword` / `_yoast_wpseo_focuskw`       | `focusKeywords`                       | Array of strings (e.g. `["web development", "cloud architecture"]`)                  |
| `rank_math_canonical_url` / `_yoast_wpseo_canonical`     | `canonicalUrl`                        | Absolute canonical URL override                                                      |
| `rank_math_robots` / `_yoast_wpseo_meta-robots-noindex`  | `noIndex`                             | `boolean` (true if noindex selected)                                                 |
| `rank_math_robots` / `_yoast_wpseo_meta-robots-nofollow` | `noFollow`                            | `boolean` (true if nofollow selected)                                                |
| `rank_math_facebook_title`                               | `ogTitle`                             | Custom OpenGraph title fallback                                                      |
| `rank_math_facebook_image`                               | `ogImage`                             | Custom OpenGraph image URL                                                           |
| `rank_math_twitter_title`                                | `twitterTitle`                        | Custom Twitter card title                                                            |
| `rank_math_schema_*`                                     | `schemaType` & `schemaOverrides`      | Maps to `LocalBusiness`, `Service`, `Article`, `FAQPage`                             |
| `wp:rank-math/faq-block` & Kadence accordions            | `faqs`                                | Extracted into `[{ question, answer }]` array for JSON-LD & accordions               |
| `wp:rank-math/toc-block`                                 | `hasToc` & `<TableOfContents />`      | Static Gutenberg TOC stripped; dynamic Astro TOC renders anchors & `ItemList` schema |
| `wp_rank_math_redirections` / `redirection_items`        | Edge `RedirectRule[]`                 | 1:1 path preservation, prefix match, regex support (301, 302, 410)                   |
