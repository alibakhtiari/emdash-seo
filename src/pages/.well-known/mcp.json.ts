import type { APIRoute } from "astro";
import { handleAgentManifest } from "@emdash/plugin-seo/agentic";
import {
  buildSeoEndpointContext,
  toHeadHandler,
} from "../../utils/seo-endpoint";

export const GET: APIRoute = async ({ request, site, url }) => {
  const { ctx, options } = await buildSeoEndpointContext(request, site, url);
  return handleAgentManifest(ctx, options);
};

export const HEAD = toHeadHandler(GET);
