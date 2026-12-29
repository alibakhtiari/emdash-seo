import type {
  SeoHookEvent,
  SeoPluginContext,
  SeoPluginOptions,
} from "../types.js";
import {
  handleIndexNowPublished,
  handleIndexNowTransition,
  handleIndexNowDelete,
} from "../engine/indexnow.js";
import { purgeProtocolCache } from "../engine/protocol-cache.js";
import { handleAutoSlugRedirect } from "../engine/slug-redirect.js";
import { updateLinkAndKeywordIndex } from "../engine/link-index.js";

export async function handleContentAfterPublish(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  if (ctx?.log?.info) {
    ctx.log.info("SEO Suite: Indexed published entry", {
      id: event.id,
      collection: event.collection,
    });
  }
  await Promise.allSettled([
    purgeProtocolCache(ctx),
    handleAutoSlugRedirect(event, ctx, options),
    updateLinkAndKeywordIndex(event, ctx, options),
  ]);
  if (modIndexNow) {
    await handleIndexNowPublished(event, ctx, options);
  }
}

export async function handleContentAfterSave(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  await Promise.allSettled([
    purgeProtocolCache(ctx),
    handleAutoSlugRedirect(event, ctx, options),
    updateLinkAndKeywordIndex(event, ctx, options),
  ]);
  if (modIndexNow) {
    await handleIndexNowPublished(event, ctx, options);
  }
}

export async function handleContentAfterUnpublish(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  await purgeProtocolCache(ctx);
  if (modIndexNow) {
    await handleIndexNowTransition(event, ctx, options);
  }
}

export async function handleContentAfterDelete(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  await purgeProtocolCache(ctx);
  if (modIndexNow) {
    await handleIndexNowDelete(event, ctx, options);
  }
}

export async function handleContentAfterRestore(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
  modIndexNow: boolean,
) {
  await purgeProtocolCache(ctx);
  if (modIndexNow) {
    await handleIndexNowPublished(event, ctx, options);
  }
}

export async function handleMediaAfterUpload(
  event: SeoHookEvent,
  ctx: SeoPluginContext,
) {
  const media = (event?.media ?? event) as Record<string, unknown> | undefined;
  const alt = typeof media?.alt === "string" ? media.alt.trim() : "";
  const mime = typeof media?.mimeType === "string" ? media.mimeType : "";
  if (mime.startsWith("image/") && !alt) {
    ctx?.log?.warn?.("SEO Suite: Uploaded image is missing alt text", {
      id: media?.id,
      filename: media?.filename,
    });
  }
}
