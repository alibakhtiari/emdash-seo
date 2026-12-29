import type { SeoPluginContext, SeoPluginOptions } from "../types.js";
import {
  renderSitemap,
  renderSitemapIndex,
  renderSitemapCollection,
  renderSitemapNews,
  renderSitemapXsl,
} from "./sitemap.js";
import { renderRobotsAsync } from "./robots.js";
import {
  renderLlmsTxtAsync,
  renderLlmsFullTxtAsync,
  generateLlmsTxtBody,
} from "./llms-txt.js";
import { renderSchemaMap, listPublishedSchemaUrls } from "./schema-map.js";
import {
  handleMarkdownRepresentation,
  handleAgentManifest,
  handleDynamicOgCardSvg,
} from "./agentic-endpoints.js";
import type { RegisterRouteFn } from "./settings-routes.js";

export const PROTOCOL_CACHE = "public, max-age=300, s-maxage=3600";
export const STATIC_ASSET_CACHE = "public, max-age=86400";

const RAW_PROTOCOL = {
  public: true,
  response: "raw" as const,
  cacheControl: PROTOCOL_CACHE,
  methods: ["GET" as const, "HEAD" as const],
};

const RAW_STATIC = {
  public: true,
  response: "raw" as const,
  cacheControl: STATIC_ASSET_CACHE,
  methods: ["GET" as const, "HEAD" as const],
};

export function registerProtocolRoutes(
  registerRoute: RegisterRouteFn,
  options: SeoPluginOptions,
): void {
  const modSitemaps =
    options.modules?.sitemaps ?? options.enableSitemap ?? true;
  const modRobots = options.modules?.robots ?? options.enableRobots ?? true;
  const modLlmsTxt = options.modules?.llmsTxt ?? options.enableLlmsTxt ?? true;
  const modSchemaMap =
    options.modules?.schemaMap ?? options.enableSchemaMap ?? true;
  const modAgentManifest =
    options.modules?.agentManifest ?? options.enableAgentManifest ?? true;
  const modMarkdown =
    options.modules?.markdownEndpoint ?? options.enableMarkdownEndpoint ?? true;
  const modDynamicOg = options.modules?.dynamicOgCard ?? true;

  if (modSitemaps) {
    registerRoute(
      "sitemap.xml",
      (ctx: SeoPluginContext) => renderSitemap(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "sitemap_index.xml",
      (ctx: SeoPluginContext) => renderSitemap(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "sitemap-index.xml",
      (ctx: SeoPluginContext) => renderSitemapIndex(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute("sitemap.xsl", async () => renderSitemapXsl(), RAW_STATIC);
    registerRoute(
      "sitemap-news.xml",
      (ctx: SeoPluginContext) => renderSitemapNews(ctx, options),
      RAW_PROTOCOL,
    );
    for (const col of ["services", "posts", "pages"]) {
      registerRoute(
        `sitemap-${col}.xml`,
        (ctx: SeoPluginContext) => renderSitemapCollection(ctx, options, col),
        RAW_PROTOCOL,
      );
    }
  }

  if (modRobots) {
    registerRoute(
      "robots.txt",
      (ctx: SeoPluginContext) => renderRobotsAsync(ctx, options),
      RAW_PROTOCOL,
    );
  }

  if (modLlmsTxt) {
    registerRoute(
      "llms.txt",
      (ctx: SeoPluginContext) => renderLlmsTxtAsync(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "llms-full.txt",
      (ctx: SeoPluginContext) => renderLlmsFullTxtAsync(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "llms/txt",
      async (ctx: SeoPluginContext) => ({
        enabled: true,
        body: await generateLlmsTxtBody(ctx, options),
      }),
      { public: true, cacheControl: PROTOCOL_CACHE, methods: ["GET", "POST"] },
    );
  }

  if (modAgentManifest) {
    registerRoute(
      ".well-known/mcp.json",
      (ctx: SeoPluginContext) => handleAgentManifest(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "_emdash/api/seo/v1/agent-manifest",
      (ctx: SeoPluginContext) => handleAgentManifest(ctx, options),
      RAW_PROTOCOL,
    );
  }

  if (modMarkdown) {
    registerRoute(
      "_emdash/api/seo/v1/markdown",
      (ctx: SeoPluginContext) => handleMarkdownRepresentation(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "llms-entry.md",
      (ctx: SeoPluginContext) => handleMarkdownRepresentation(ctx, options),
      RAW_PROTOCOL,
    );
  }

  if (modDynamicOg) {
    registerRoute(
      "_emdash/api/seo/v1/og-card.svg",
      async (ctx: SeoPluginContext) => handleDynamicOgCardSvg(ctx, options),
      RAW_STATIC,
    );
  }

  if (modSchemaMap) {
    registerRoute(
      "schemamap.xml",
      (ctx: SeoPluginContext) => renderSchemaMap(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "_emdash/api/seo/schema-map",
      (ctx: SeoPluginContext) => renderSchemaMap(ctx, options),
      RAW_PROTOCOL,
    );
    registerRoute(
      "schema/map",
      async (ctx: SeoPluginContext) => ({
        items: await listPublishedSchemaUrls(ctx, options),
      }),
      { public: true, cacheControl: PROTOCOL_CACHE, methods: ["GET", "POST"] },
    );
  }
}
