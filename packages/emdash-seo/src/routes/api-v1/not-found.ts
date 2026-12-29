import type { SeoPluginContext, SeoPluginOptions } from "../../types.js";
import type { NotFoundEntry } from "./types.js";
import { jsonResponse } from "./helpers.js";
import { load404Logs } from "./state.js";
import { requireSeoCapFor } from "../../engine/auth.js";

export async function handleV1404s(
  ctx: SeoPluginContext,
  _options: SeoPluginOptions,
): Promise<Response> {
  const denied = await requireSeoCapFor(ctx, "redirects");
  if (denied)
    return jsonResponse(
      { error: "Forbidden: seo:manage capability required." },
      denied.status,
    );
  const req = ctx?.request || ctx?.req;
  const url = req?.url ? new URL(req.url, "http://localhost") : null;
  const limit = Math.max(
    1,
    Math.min(200, parseInt(url?.searchParams.get("limit") || "50", 10)),
  );
  const orderBy = url?.searchParams.get("orderBy") || "count";

  const logs: NotFoundEntry[] = [...(await load404Logs(ctx))];

  if (orderBy === "lastSeen") {
    logs.sort(
      (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime(),
    );
  } else {
    logs.sort((a, b) => b.count - a.count);
  }

  const items = logs.slice(0, limit);

  return jsonResponse({
    success: true,
    total: logs.length,
    items,
  });
}
