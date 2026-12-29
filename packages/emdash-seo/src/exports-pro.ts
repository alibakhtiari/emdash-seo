/**
 * Public barrel for Rank Math PRO / Yoast Premium & EmDash 1.8.0 SEO/AEO/GEO engines.
 */
export {
  renderSitemapIndex,
  renderSitemapNews,
  renderSitemapXsl,
} from "./routes/sitemap.js";
export { renderRobotsAsync } from "./routes/robots.js";
export {
  measureTextPx,
  measureSerpTitlePx,
  measureSerpDescriptionPx,
  evaluateSerpPixelFit,
  truncateToPixelWidth,
  SERP_TITLE_MAX_PX,
  SERP_DESC_DESKTOP_MAX_PX,
  SERP_DESC_MOBILE_MAX_PX,
  type SerpPixelEvaluation,
} from "./engine/serp-pixel-width.js";
export {
  buildVideoObjectNode,
  buildCourseNode,
  buildEventNode,
  buildReviewNode,
  buildGroundedEntityNode,
  buildProSchemaNode,
  type VideoSchemaInput,
  type CourseSchemaInput,
  type EventSchemaInput,
  type ReviewSchemaInput,
  type GroundedEntityInput,
} from "./engine/schema-pro-nodes.js";
export {
  validateSchemaGraph,
  type SchemaValidationIssue,
  type SchemaValidationReport,
} from "./engine/schema-validator.js";
export {
  evaluateKeywordDistribution,
  type KeywordAuditItem,
  type KeywordDistributionReport,
} from "./engine/keyword-distribution.js";
export {
  buildSeoHttpHeaders,
  type SeoHttpHeadersInput,
} from "./engine/http-seo-headers.js";
export {
  auditGeoCitationReadiness,
  type GeoCitationReadinessReport,
} from "./engine/geo-citation-readiness.js";
export {
  buildContentRefreshPlan,
  type RefreshPlanItem,
  type ContentRefreshPlan,
} from "./engine/refresh-planner.js";
export {
  filenameToAlt,
  auditImageSeoAndCwv,
  type ImageSeoIssue,
  type ImageSeoAuditReport,
} from "./engine/image-seo.js";
export {
  auditCrawlBudget,
  type CrawlBudgetIssue,
  type CrawlBudgetAuditReport,
} from "./engine/crawl-budget-auditor.js";
export {
  flattenRedirectChains,
  type FlattenedRedirectChange,
  type RedirectFlattenReport,
} from "./engine/redirect-flattener.js";
export {
  handleAutoSlugRedirect,
  type AutoRedirectResult,
} from "./engine/slug-redirect.js";
export {
  updateLinkAndKeywordIndex,
  auditLinkAndKeywordIndex,
  loadLinkIndex,
  type IndexedSeoEntry,
  type SeoLinkIndexMap,
  type LinkIndexAuditSummary,
} from "./engine/link-index.js";
export { computeWeakEtag } from "./engine/protocol-cache.js";
export {
  handleEditorSeoPanel,
  handleEditorAutofillAction,
} from "./routes/editor-extensions.js";
export {
  handleSearchTelemetry,
  loadTelemetrySnapshot,
  type StrikingDistanceQuery,
  type CoreWebVitalsSnapshot,
  type SearchTelemetrySnapshot,
} from "./routes/api-v1/telemetry.js";
