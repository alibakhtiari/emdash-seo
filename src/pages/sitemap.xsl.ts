import type { APIRoute } from "astro";
import { renderSitemapXsl } from "../../packages/emdash-seo/src/routes/sitemap.js";
import { toHeadHandler } from "../utils/seo-endpoint";

export const GET: APIRoute = async () => renderSitemapXsl();

export const HEAD = toHeadHandler(GET);
