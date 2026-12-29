import type { APIRoute } from "astro";
import { renderSitemapNews } from "../../packages/emdash-seo/src/routes/sitemap.js";
import { buildSeoEndpointContext, toHeadHandler } from "../utils/seo-endpoint";

export const GET: APIRoute = async ({ request, site, url }) => {
  const { ctx, options } = await buildSeoEndpointContext(request, site, url);
  return renderSitemapNews(ctx, options);
};

export const HEAD = toHeadHandler(GET);
