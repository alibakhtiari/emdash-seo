import type { APIRoute } from "astro";
import { renderSitemapXsl } from "@emdash/plugin-seo";
import { toHeadHandler } from "../utils/seo-endpoint";

export const GET: APIRoute = async () => renderSitemapXsl();

export const HEAD = toHeadHandler(GET);
