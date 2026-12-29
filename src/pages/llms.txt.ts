import type { APIRoute } from "astro";
import { renderLlmsTxt } from "@emdash/plugin-seo";
import { buildSeoEndpointContext, toHeadHandler } from "../utils/seo-endpoint";

export const GET: APIRoute = async ({ request, site, url }) => {
  const { ctx, options } = await buildSeoEndpointContext(request, site, url);
  return renderLlmsTxt(ctx, options);
};

export const HEAD = toHeadHandler(GET);
