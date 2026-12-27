# WebABC SEO (`@emdash/plugin-seo`) — Task Tracker (v1.5.0)

Date: 2026-11-18. Health: 237/237 vitest (21 files), `astro check` 0 errors,
`tsc --noEmit` 0 errors, `eslint` 0 errors, `astro build` clean, max src file
499 lines, zero decorative emojis, `dependencies: {}`.

Workspace upgraded to latest releases: `emdash@1.5.0`, `@emdash-cms/cloudflare@1.5.0`,
`astro@7.4.12`, `@astrojs/cloudflare@14.4.8`, `@astrojs/react@7.1.9`, `react@19.3.1`,
`vitest@5.1.0`, `wrangler@4.163.0`, `eslint@10.15.0`, `typescript-eslint@8.73.0`,
`@cloudflare/workers-types@5.20261117.1`, Workers `compatibility_date: "2026-11-16"`.

Constraints (every task): files in `packages/emdash-seo/src/` stay <= 500 lines,
zero emojis (SVG icons in `admin/icons.tsx` only), zero runtime deps, Cloudflare
Workers free-tier safe (< 10 ms CPU, string buffers, capped loops), native plugin
contract (`format: "native"` in `packages/emdash-seo/src/index.ts`), single
**WebABC SEO** sidebar item. No fiction: error paths fail loudly, no seeded data.

Verify per task: `pnpm vitest run`, `pnpm run typecheck`, `pnpm run lint`.

## Shipped in v1.5.0 (2026-11-18)

- [x] Embedded Blog Content Engine (`engine/blog-skill-engine.ts`, `engine/blog-templates.ts`):
      12 intent-matched templates, CITE brief generator, 5-Gate 100-Point Blog Delivery Rubric
      (`>= 90` publish gate), Hub-and-Spoke topic cluster link auditor, and Content Decay scanner.
- [x] Embedded SEO/GEO & Agentic Audit Skill (`engine/seo-geo-skill.ts`):
      7-signal AI citability (134-167w self-contained RAG passage window + dangling pronoun guard),
      6-pillar weighted Composite SEO/GEO score, 5-platform AI readiness, and CITE question scorer.
- [x] Embedded Anti-Slop Copywriting Linter (`engine/antislop-linter.ts`):
      Deterministic `R-02`, `R-15`, `R-16`, `R-17`, `R-36`, `R-38` copy hygiene rules integrated into
      analyzer (`extended-checks.ts`), Blog Studio (`BlogGeoStudioTab.tsx`), and REST API v1.
- [x] Entity->schema output: ECI `detected` entities + topical bigrams emitted as `mentions`
      (`Thing` nodes, cap 5) on `WebPage` and `Article`, plus `wordCount`, ISO 8601 `timeRequired`,
      and outbound `citation` URLs.
- [x] Product commerce & app/dataset schema depth: `mpn`, `priceValidUntil`, `itemCondition`,
      `OfferShippingDetails`, `MerchantReturnPolicy`, `SoftwareApplication`, `WebApplication`, `Dataset`,
      and strict FAQ/rating parity validation.
- [x] 5-Engine WP Migration & Settings-Template Import: added The SEO Framework (`parseTsfMeta`)
      and Rank Math general/robots/verification mapper (`parseRankMathGeneralOptions`).
- [x] Agentic Web & Dynamic OG Card Routes (`routes/agentic-endpoints.ts`):
      `/.well-known/mcp.json`, `/_emdash/api/seo/v1/agent-manifest`, `/_emdash/api/seo/v1/markdown`,
      `/_emdash/api/seo/v1/skills`, `/_emdash/api/seo/v1/blog/*`, `/_emdash/api/seo/v1/geo/audit`,
      `/_emdash/api/seo/v1/clusters/audit`, and 1200x630 `/_emdash/api/seo/v1/og-card.svg`.
- [x] Training/search crawler split + 2026 grounding bots (`Amzn-SearchBot`,
      `Google-CloudVertexBot`, `MistralAI-User`) + `Allow: /.well-known/mcp.json` (`routes/robots.ts`).
- [x] GEO research checks (`content_freshness`, `stat_attribution`, `eeat_citations`,
      `antislop_hygiene`, `passage_self_containment`) & Link Anchor/Rel Quality Auditor (`auditLinkAnchorQuality`).
- [x] Multi-location entities (`locations[]` -> `LocalBusiness` branch nodes, cap 5).

## Remaining — actionable (ranked)

- [ ] Score history/trends: persist capped audit snapshots (e.g. last 30, KV list)
      and render a trend sparkline/table in the Audit hub tab. Today only latest is
      kept (`routes/api-v1/state.ts`, `admin/settings/HubDataTabs.tsx`).
- [ ] Speakable template contract: verify theme templates expose `.post-lead` and
      `.aeo-summary` across custom collection layouts.
- [x] Email reports (`engine/digest.ts` + `plugin:activate` scheduling + `cron`
      dispatch): weekly audit digest with score deltas, opt-in via `digest_enabled`/
      `digest_email` settings, honest skip reasons, `email:send` capability declared.
- [x] RSS footer / attachment redirect: verified host-side (`src/pages/rss.xml.ts`
      renders the feed; attachment routing has no plugin request hook) — correctly
      out of plugin scope, not built.
- [x] HowTo/FAQ rich-result copy: corrected to "schema markup and AI answers"
      (general sites are ineligible for FAQ rich results since 2023).
- [ ] Generative Content-AI suggestions: host-provided LLM rewrite hook following
      the `ctx.embedTexts` injection pattern.

## Remaining — blocked (do not build until unblocked)

- [ ] GSC integration — blocked: external OAuth/API credentials and consent flow.
- [ ] Corpus IDF + vector salience (incl. honest BM25 labeling: `idf` defaults
      to 1.0 at the sole call site) — blocked: sync `analyzeContent` has no async
      KV path; needs engine refactor. No dead code shipped instead.
- [x] IndexNow fan-out route + host cron scheduling (`plugin:activate` ensures
      daily fan-out, `cron` dispatches to it; external scheduler still works)
- [x] Embeddings bridged (not dead): `cosineSimilarity` + `pickDirectAnswer`
      re-rank via `ctx.embedTexts` or `ctx.env.AI` bge-small, lexical fallback,
      tested both paths

## Audit 2026-10-09 v2 — verified findings log (all claims checked line-level)

Fixed same-day: `/answers` draft disclosure (published-status 404 +
confidence-floor nulls instead of `faqs[0]`); robots llms exception when
blocked + 5 missing search/training bots; `llms-full` HTML stripped via
`cleanHtmlStructure`; `score += 0` no-op removed; docs corrected (redirect
wording, agent statuses). Refuted with evidence: title digit/power checks stay
(info-weight CTR hints mirroring RankMath's own title tests); `extractTopicalNgrams`

- `getWorkersAiEmbeddings` are tested public API exports, not dead code.
  Accepted risk: auth fail-open on identity-less ctx (server-side/host-internal
  calls carry no identity; host route permission is the primary layer) — recorded
  here instead of silently assumed. Nuance kept: redirect matcher + fuzzy + 404
  store are library/admin surfaces over host-owned serving, not request hooks;
  no mass deletion (write-through already primary).

## Decisions — intentionally not built

- Stemming/morphology: exact `\bkw\b` kept (dependency-free, predictable).
- Slug-change 301s: host creates them natively with chain collapsing; plugin
  `onSlugChange` stays a CSV/manual utility (duplicating would shadow host rules).
- HTTP `Link:` headers: host-owned, not plugin-emittable; HTML discovery links
  shipped instead.
- IndexNow key-file publicness: by design (verification requires it).
- 404 request-time logging: host middleware owns it; plugin store is KV-backed
  API + admin surface, not a second logger.
