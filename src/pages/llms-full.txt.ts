import type { APIRoute } from "astro";
import { renderLlmsFullTxt } from "@emdash/plugin-seo";
import { buildSeoEndpointContext, toHeadHandler } from "../utils/seo-endpoint";

export const GET: APIRoute = async ({ request, site, url }) => {
  const { ctx, options } = await buildSeoEndpointContext(request, site, url);
  return renderLlmsFullTxt(ctx, options);
};

export const HEAD = toHeadHandler(GET);
