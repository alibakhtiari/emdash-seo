import {
  DEFAULT_OPTIONS,
  DEFAULT_LOCAL_BUSINESS,
  resolveSeoVariables,
} from "./config.js";
import type { SeoPluginOptions, FaqItem } from "./types.js";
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
} from "./hooks/content-hooks.js";
import { createPluginRoutes } from "./routes/plugin-routes.js";

async function handleSeoCron(
  event: any,
  ctx: any,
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

export function hasSeoCap(role?: string | null): boolean {
  return role === "admin" || role === "editor";
}

export {
  requireSeoCap,
  requireSeoCapFor,
  hasSeoRole,
  canManageModule,
  ROLE_CAPS_KEY,
  type SeoManageModule,
  type RoleCapsMap,
} from "./engine/auth.js";

export const SEO_MANAGE_PERMISSION = "seo:manage";

export function createPlugin(userOptions: Partial<SeoPluginOptions> = {}) {
  const options: SeoPluginOptions = { ...DEFAULT_OPTIONS, ...userOptions };
  const modIndexNow =
    options.modules?.indexNow ?? options.enableIndexNow ?? false;
  const routes = createPluginRoutes(options);
  for (const route of Object.values(routes)) {
    const r = route as any;
    if (r && !r.public && !r.permission) r.permission = SEO_MANAGE_PERMISSION;
  }

  return {
    id: "emdash-seo",
    version: "1.5.0",
    capabilities: [
      "content:read",
      "content:write",
      "page:inject",
      "network:fetch",
      "email:send",
    ],
    allowedHosts: ["api.indexnow.org"],
    storage: {},
    admin: {
      pages: [{ path: "/settings", label: "WebABC SEO", icon: "globe" }],
    },
    hooks: {
      "page:metadata": defineHook(
        async (event: any, ctx: any) => handlePageMetadata(event, ctx, options),
        { priority: 10, errorPolicy: "continue" },
      ),
      "plugin:uninstall": defineHook(
        async (event: any, ctx: any) => handlePluginUninstall(event, ctx),
        { priority: 100 },
      ),
      "content:beforeSave": defineHook(
        async (event: any) => handleContentBeforeSave(event, options),
        { priority: 100 },
      ),
      "content:afterPublish": defineHook(
        async (event: any, ctx: any) =>
          handleContentAfterPublish(event, ctx, options, modIndexNow),
        { priority: 100 },
      ),
      "content:afterSave": defineHook(
        async (event: any, ctx: any) =>
          handleContentAfterSave(event, ctx, options, modIndexNow),
        { priority: 50, errorPolicy: "continue" },
      ),
      "content:afterUnpublish": defineHook(
        async (event: any, ctx: any) =>
          handleContentAfterUnpublish(event, ctx, options, modIndexNow),
        { priority: 50, errorPolicy: "continue" },
      ),
      "content:afterDelete": defineHook(
        async (event: any, ctx: any) =>
          handleContentAfterDelete(event, ctx, options, modIndexNow),
        { priority: 50, errorPolicy: "continue" },
      ),
      "plugin:activate": defineHook(
        async (_event: any, ctx: any) => ensureSeoSchedules(ctx),
        { priority: 50, errorPolicy: "continue" },
      ),
      cron: defineHook(
        async (event: any, ctx: any) => handleSeoCron(event, ctx, options),
        { priority: 50, errorPolicy: "continue" },
      ),
    },
    routes,
  };
}

export function seoPlugin(userOptions: Partial<SeoPluginOptions> = {}) {
  const options: SeoPluginOptions = { ...DEFAULT_OPTIONS, ...userOptions };

  return {
    id: "emdash-seo",
    version: "1.5.0",
    entrypoint: "@emdash/plugin-seo",
    format: "native" as const,
    capabilities: [
      "content:read",
      "content:write",
      "page:inject",
      "network:fetch",
      "email:send",
    ],
    adminEntry: new URL("./admin.tsx", import.meta.url).pathname,
    adminPages: [{ path: "/settings", label: "WebABC SEO", icon: "globe" }],
    storage: {},
    options,
  };
}

export const webabcSeoPlugin = seoPlugin;
export const webabcPlugin = seoPlugin;

export default seoPlugin;
