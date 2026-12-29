import type { APIRoute } from "astro";
import { renderIndexNowKeyFile } from "@emdash/plugin-seo/indexnow";

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Root IndexNow ownership verification endpoint (`https://<host>/<key>.txt`).
 * Returns 200 text/plain only when `params.key` matches the configured IndexNow key.
 */
export const GET: APIRoute = async ({ params }) => {
  const activeKey = (process.env.INDEXNOW_KEY || "").trim();
  const requested = (params.key || "").trim();
  if (!activeKey || !requested || !constantTimeEquals(requested, activeKey)) {
    return new Response("Not Found", { status: 404 });
  }
  return renderIndexNowKeyFile(activeKey);
};

export const HEAD: APIRoute = async (context) => {
  const res = await GET(context);
  return new Response(null, { status: res.status, headers: res.headers });
};
