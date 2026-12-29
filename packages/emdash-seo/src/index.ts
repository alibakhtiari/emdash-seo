import { fileURLToPath } from "node:url";
import {
  DEFAULT_OPTIONS,
  DEFAULT_LOCAL_BUSINESS,
  resolveSeoVariables,
} from "./config.js";
import type {
  SeoHookEvent,
  SeoPluginContext,
  SeoPluginOptions,
  SeoRouteHandler,
  FaqItem,
} from "./types.js";
import { renderSitemap } from "./routes/sitemap.js";
import { renderRobots } from "./routes/robots.js";
import {
  renderLlmsTxt,
  renderLlmsFullTxt,
  buildLlmsTxt,
  generateLlmsTxtBody,
} from "./routes/llms-txt.js";
import {
  renderSchemaMap,
  listPublishedSchemaUrls,
} from "./routes/schema-map.js";
import { handleFuzzyRedirects } from "./routes/api-fuzzy-redirects.js";
import { analyzeContent } from "./engine/content-analyzer.js";
import { buildConnectedSchemaGraph } from "./engine/schema-builder.js";
import {
  extractLinksFromContent,
  findInternalLinkOpportunities,
  detectOrphanPages,
  auditLinkAnchorQuality,
  type LinkQualityAuditResult,
} from "./engine/link-analyzer.js";
import {
  parseRankMathMeta,
  parseRankMathTitlesOptions,
  parseRankMathGeneralOptions,
  convertRankMathVariables,
  extractFaqsFromContent,
  detectRankMathToc,
  stripRankMathTocBlock,
} from "./importers/rankmath-importer.js";
import { parseYoastMeta } from "./importers/yoast-importer.js";
import { parseAioseoMeta } from "./importers/aioseo-importer.js";
import { parseSeopressMeta } from "./importers/seopress-importer.js";
import { parseTsfMeta } from "./importers/tsf-importer.js";
import { parseSeoCsv, type SeoCsvRow } from "./importers/csv-importer.js";
import { matchRedirect, createRedirectResponse } from "./routes/redirects.js";
import {
  generateAutoBreadcrumbs,
  shouldSkipSegment,
  formatSlugToLabel,
  type BreadcrumbItem,
  type BreadcrumbRule,
  type BreadcrumbRuleCrumb,
  type BreadcrumbOptions,
} from "./engine/breadcrumbs.js";
import {
  extractTableOfContents,
  slugifyHeading,
  type TocItem,
} from "./engine/toc-extractor.js";
import {
  scoreSlugMatch,
  rankCandidates,
  levenshtein,
  lastSegmentKey,
  normalizePath,
  type RankedMatch,
  type FuzzyMatchOptions,
} from "./engine/fuzzy-matcher.js";
import {
  handleIndexNowPublished,
  handleIndexNowTransition,
  handleIndexNowDelete,
  isIndexNowEnabled,
  getOrCreateIndexNowKey,
  submitToIndexNow,
  validateIndexNowKey,
  generateIndexNowKey,
  getIndexNowKeyFileContent,
} from "./engine/indexnow.js";
import {
  buildAlternateLinks,
  normalizeBcp47,
  type HreflangEntry,
  type AlternateLink,
} from "./engine/hreflang.js";
import {
  cleanOgTitle,
  normalizeOgLocale,
  generateRobotsDirective,
  extractTaxonomyTerms,
} from "./engine/metadata-utils.js";
import {
  compilePrecomputedHead,
  compilePrecomputedSchemaGraph,
  computeContentHash,
  isCacheValid,
  escapeHtml,
} from "./engine/head-compiler.js";
import { handlePageMetadata } from "./engine/metadata-handler.js";
import { buildPageUrl, type BuildPageUrlInput } from "./engine/urls.js";
import {
  extractTopicalNgrams,
  calculateBm25Salience,
  calculateEntityCoverage,
  calculateFleschReadingEase,
  countSyllables,
  getReadingEaseLevel,
  getWorkersAiEmbeddings,
  cosineSimilarity,
  ENGLISH_STOPWORDS,
  TOPIC_ENTITY_CLUSTERS,
} from "./engine/semantic-analyzer.js";
import {
  handlePluginUninstall,
  type UninstallResult,
} from "./engine/uninstaller.js";
import {
  handleSeoMetaGet,
  handleSeoMetaPut,
  handleSeoMetaPatch,
  handleStatelessAnalyze,
  handleSeoAnswers,
  handleIndexNowFanout,
  handleLinkOpportunities,
  handleV1AuditRun,
  handleV1AuditLatest,
  handleV1Redirects,
  handleV1404s,
  resetApiV1State,
  record404Hit,
  prune404Logs,
  MAX_404_ENTRIES,
  type DetectedEntity,
  type EntityGap,
  type ReadabilityMetrics,
  type TechnicalChecks,
  type StatelessAnalyzeResponse,
  type NotFoundEntry,
} from "./routes/api-v1.js";
import {
  auditReadability,
  segmentSentences,
  TRANSITION_WORDS,
  COMPLEX_WORD_ALTERNATIVES,
  IRREGULAR_PAST_PARTICIPLES,
} from "./engine/readability-auditor.js";
import {
  auditImageAlts,
  type AltAuditorOptions,
} from "./engine/alt-auditor.js";
import {
  auditGeoAeo,
  extractAutoFaqs,
  extractAutoHowTo,
  extractSpeakableText,
  scorePassages,
} from "./engine/geo-aeo-analyzer.js";
import {
  buildAuthorNode,
  buildHowToNode,
  buildMerchantOffer,
  inferSchemaType,
} from "./engine/schema-nodes.js";
import {
  SerpPreviewPage,
  LiveSentenceHighlighter,
  ImageAltAuditorWidget,
} from "./admin-preview.js";
import {
  ContentEditorSeoPanel,
  contentEditorPanels,
  FocusKeywordFieldWidget,
  SeoSuiteFieldWidget,
  BlogGeoStudioTab,
  fields,
} from "./admin.js";
import { updateAltInContent } from "./components/ImageAltAuditorWidget.js";
import {
  getSentenceHighlightStyle,
  generateSentenceSuggestion,
  tokenizeSentence,
} from "./components/LiveSentenceHighlighter.js";
import { defineHook } from "./hooks/define-hook.js";
import {
  runSeoDigest,
  ensureSeoSchedules,
  DIGEST_TASK_WEEKLY,
  FANOUT_TASK_DAILY,
} from "./engine/digest.js";
import {
  handleContentBeforeSave,
  handleContentAfterPublish,
  handleContentAfterSave,
  handleContentAfterUnpublish,
  handleContentAfterDelete,
  handleContentAfterRestore,
  handleMediaAfterUpload,
} from "./hooks/content-hooks.js";
import { createPluginRoutes } from "./routes/plugin-routes.js";
import {
  EMDASH_SEO_VERSION,
  EMDASH_SEO_ALLOWED_HOSTS,
  EMDASH_SEO_CAPABILITIES,
  EMDASH_SEO_ADMIN_PAGES,
  EMDASH_SEO_FIELD_WIDGETS,
  EMDASH_SEO_EDITOR_PANELS,
  EMDASH_SEO_EDITOR_ACTIONS,
  EMDASH_SEO_SETTINGS_SCHEMA,
  EMDASH_SEO_MCP_TOOLS,
} from "./plugin-manifest.js";
import {
  hasSeoRole,
  SEO_MODULE_PERMISSIONS,
  type SeoRoleInput,
} from "./engine/auth.js";

async function handleSeoCron(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<void> {
  const name = event?.name || event?.task || "";
  if (name === DIGEST_TASK_WEEKLY) {
    await runSeoDigest(ctx, options);
  } else if (name === FANOUT_TASK_DAILY) {
    await handleIndexNowFanout(ctx, options);
  }
}

export * from "./types.js";
export * from "./engine/antislop-linter.js";
export * from "./engine/blog-skill-engine.js";
export * from "./engine/seo-geo-skill.js";
export * from "./routes/agentic-endpoints.js";

export {
  LiveSentenceHighlighter,
  ImageAltAuditorWidget,
  updateAltInContent,
  getSentenceHighlightStyle,
  generateSentenceSuggestion,
  tokenizeSentence,
  auditReadability,
  segmentSentences,
  TRANSITION_WORDS,
  COMPLEX_WORD_ALTERNATIVES,
  IRREGULAR_PAST_PARTICIPLES,
  auditImageAlts,
  auditGeoAeo,
  extractAutoFaqs,
  extractAutoHowTo,
  extractSpeakableText,
  scorePassages,
  buildAuthorNode,
  buildHowToNode,
  buildMerchantOffer,
  inferSchemaType,
  analyzeContent,
  buildConnectedSchemaGraph,
  extractLinksFromContent,
  findInternalLinkOpportunities,
  detectOrphanPages,
  auditLinkAnchorQuality,
  parseRankMathMeta,
  parseRankMathTitlesOptions,
  parseRankMathGeneralOptions,
  convertRankMathVariables,
  extractFaqsFromContent,
  detectRankMathToc,
  stripRankMathTocBlock,
  parseYoastMeta,
  parseAioseoMeta,
  parseSeopressMeta,
  parseTsfMeta,
  parseSeoCsv,
  matchRedirect,
  createRedirectResponse,
  resolveSeoVariables,
  generateAutoBreadcrumbs,
  extractTableOfContents,
  slugifyHeading,
  renderLlmsTxt,
  renderLlmsFullTxt,
  renderSitemap,
  renderRobots,
  renderSchemaMap,
  listPublishedSchemaUrls,
  handleFuzzyRedirects,
  scoreSlugMatch,
  rankCandidates,
  levenshtein,
  lastSegmentKey,
  normalizePath,
  handleIndexNowPublished,
  handleIndexNowTransition,
  handleIndexNowDelete,
  runSeoDigest,
  ensureSeoSchedules,
  DIGEST_TASK_WEEKLY,
  FANOUT_TASK_DAILY,
  getOrCreateIndexNowKey,
  submitToIndexNow,
  validateIndexNowKey,
  generateIndexNowKey,
  buildAlternateLinks,
  normalizeBcp47,
  cleanOgTitle,
  normalizeOgLocale,
  generateRobotsDirective,
  extractTaxonomyTerms,
  handlePageMetadata,
  buildPageUrl,
  getIndexNowKeyFileContent,
  buildLlmsTxt,
  generateLlmsTxtBody,
  shouldSkipSegment,
  formatSlugToLabel,
  handleSeoMetaGet,
  handleSeoMetaPut,
  handleSeoMetaPatch,
  handleStatelessAnalyze,
  handleSeoAnswers,
  handleIndexNowFanout,
  handleLinkOpportunities,
  handleV1AuditRun,
  handleV1AuditLatest,
  handleV1Redirects,
  handleV1404s,
  resetApiV1State,
  record404Hit,
  prune404Logs,
  MAX_404_ENTRIES,
  handlePluginUninstall,
  extractTopicalNgrams,
  calculateBm25Salience,
  calculateEntityCoverage,
  calculateFleschReadingEase,
  countSyllables,
  getReadingEaseLevel,
  getWorkersAiEmbeddings,
  cosineSimilarity,
  ENGLISH_STOPWORDS,
  TOPIC_ENTITY_CLUSTERS,
  compilePrecomputedHead,
  compilePrecomputedSchemaGraph,
  computeContentHash,
  isCacheValid,
  escapeHtml,
  SerpPreviewPage,
  ContentEditorSeoPanel,
  contentEditorPanels,
  FocusKeywordFieldWidget,
  SeoSuiteFieldWidget,
  BlogGeoStudioTab,
  fields,
  DEFAULT_OPTIONS,
  DEFAULT_LOCAL_BUSINESS,
};
export type {
  BreadcrumbItem,
  BreadcrumbRule,
  BreadcrumbRuleCrumb,
  BreadcrumbOptions,
  TocItem,
  FaqItem,
  RankedMatch,
  FuzzyMatchOptions,
  HreflangEntry,
  AlternateLink,
  BuildPageUrlInput,
  DetectedEntity,
  EntityGap,
  ReadabilityMetrics,
  TechnicalChecks,
  StatelessAnalyzeResponse,
  NotFoundEntry,
  UninstallResult,
  AltAuditorOptions,
  SeoCsvRow,
  LinkQualityAuditResult,
};

export function hasSeoCap(role?: SeoRoleInput): boolean {
  return hasSeoRole(role);
}

export {
  requireSeoCap,
  requireSeoCapFor,
  hasSeoRole,
  normalizeRole,
  canManageModule,
  ROLE_CAPS_KEY,
  SEO_MODULE_PERMISSIONS,
  type SeoManageModule,
  type SeoRoleInput,
  type SeoHostPermission,
  type RoleCapsMap,
} from "./engine/auth.js";

export const SEO_MANAGE_PERMISSION = SEO_MODULE_PERMISSIONS.audit;

export function createPlugin(userOptions: Partial<SeoPluginOptions> = {}) {
  const options: SeoPluginOptions = { ...DEFAULT_OPTIONS, ...userOptions };
  const modIndexNow = isIndexNowEnabled(options);
  const routes = createPluginRoutes(options);
  for (const route of Object.values(routes)) {
    const r: SeoRouteHandler = route;
    if (r && !r.public && !r.permission) r.permission = SEO_MANAGE_PERMISSION;
  }

  const cont = { priority: 50, errorPolicy: "continue" as const };
  return {
    id: "emdash-seo",
    version: EMDASH_SEO_VERSION,
    capabilities: [...EMDASH_SEO_CAPABILITIES],
    allowedHosts: [...EMDASH_SEO_ALLOWED_HOSTS],
    storage: {},
    admin: {
      pages: EMDASH_SEO_ADMIN_PAGES,
      fieldWidgets: EMDASH_SEO_FIELD_WIDGETS,
      editorPanels: EMDASH_SEO_EDITOR_PANELS,
      editorActions: EMDASH_SEO_EDITOR_ACTIONS,
      settingsSchema: EMDASH_SEO_SETTINGS_SCHEMA,
    },
    mcp: { tools: EMDASH_SEO_MCP_TOOLS },
    hooks: {
      "page:metadata": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handlePageMetadata(e as import("./types.js").PageMetadataEvent, c, options), { priority: 10, errorPolicy: "continue" }),
      "plugin:uninstall": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handlePluginUninstall(e, c), { priority: 100 }),
      "content:beforeSave": defineHook((e: SeoHookEvent) => handleContentBeforeSave(e, options), { priority: 100 }),
      "content:afterPublish": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleContentAfterPublish(e, c, options, modIndexNow), { priority: 100 }),
      "content:afterSave": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleContentAfterSave(e, c, options, modIndexNow), cont),
      "content:afterUnpublish": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleContentAfterUnpublish(e, c, options, modIndexNow), cont),
      "content:afterDelete": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleContentAfterDelete(e, c, options, modIndexNow), cont),
      "content:afterRestore": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleContentAfterRestore(e, c, options, modIndexNow), cont),
      "media:afterUpload": defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleMediaAfterUpload(e, c), cont),
      "plugin:activate": defineHook((_e: SeoHookEvent, c: SeoPluginContext) => ensureSeoSchedules(c), cont),
      cron: defineHook((e: SeoHookEvent, c: SeoPluginContext) => handleSeoCron(e, c, options), cont),
    },
    routes,
  };
}

export function seoPlugin(userOptions: Partial<SeoPluginOptions> = {}) {
  const options: SeoPluginOptions = { ...DEFAULT_OPTIONS, ...userOptions };

  return {
    id: "emdash-seo",
    version: EMDASH_SEO_VERSION,
    entrypoint: "@emdash/plugin-seo",
    format: "native" as const,
    capabilities: [...EMDASH_SEO_CAPABILITIES],
    allowedHosts: [...EMDASH_SEO_ALLOWED_HOSTS],
    adminEntry: fileURLToPath(new URL("./admin.tsx", import.meta.url)).replace(
      /\\/g,
      "/",
    ),
    adminPages: EMDASH_SEO_ADMIN_PAGES,
    fieldWidgets: EMDASH_SEO_FIELD_WIDGETS,
    editorPanels: EMDASH_SEO_EDITOR_PANELS,
    editorActions: EMDASH_SEO_EDITOR_ACTIONS,
    settingsSchema: EMDASH_SEO_SETTINGS_SCHEMA,
    storage: {},
    options,
  };
}

export const webabcSeoPlugin = seoPlugin;
export const webabcPlugin = seoPlugin;
export * from "./exports-pro.js";

export default seoPlugin;
