import type { SeoPluginContext, SeoPluginOptions } from "../types.js";
import { analyzeContent } from "../engine/content-analyzer.js";
import { auditGeoAeo } from "../engine/geo-aeo-analyzer.js";
import { inferSchemaType } from "../engine/schema-nodes.js";
import { requireSeoCapFor } from "../engine/auth.js";

interface EditorDraftInput {
  collection?: string;
  entryId?: string;
  draft?: {
    fields?: Record<string, unknown>;
    version?: string;
  };
  fields?: Record<string, unknown>;
}

function readDraftFields(ctx: SeoPluginContext): {
  collection: string;
  title: string;
  excerpt: string;
  content: string;
  slug: string;
  focusKeyword: string;
} {
  const input = (ctx?.input || {}) as EditorDraftInput;
  const fields = input.draft?.fields || input.fields || {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return {
    collection: str(input.collection) || "posts",
    title: str(fields.title),
    excerpt: str(fields.excerpt) || str(fields.description),
    content: str(fields.content),
    slug: str(fields.slug),
    focusKeyword: str(fields.focus_keyword) || str(fields.focusKeyword),
  };
}

/**
 * EmDash 1.8.0 `admin.editorPanels` handler (`editor/panel`).
 * Evaluates the live unsaved draft snapshot via `PluginEditorDraftAccess`
 * without requiring client-side DOM scraping.
 */
export async function handleEditorSeoPanel(
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<Record<string, unknown>> {
  const denied = await requireSeoCapFor(ctx, "audit");
  if (denied) {
    return { ok: false, error: "Forbidden: content:edit_any required." };
  }
  const d = readDraftFields(ctx);
  const analysis = analyzeContent({
    title: d.title,
    slug: d.slug,
    content: d.content,
    metaDescription: d.excerpt,
    focusKeywords: d.focusKeyword ? [d.focusKeyword] : [],
    siteUrl: options.siteUrl,
  });
  const geo = auditGeoAeo(d.content, {
    title: d.title,
    focusKeyword: d.focusKeyword,
    excerpt: d.excerpt,
  });

  const failedChecks = analysis.checks
    .filter((c) => !c.passed)
    .slice(0, 6)
    .map((c) => ({ id: c.id, severity: c.severity, message: c.message }));

  return {
    ok: true,
    seoScore: analysis.score,
    seoGrade: analysis.grade,
    geoScore: geo.geo.score,
    aeoScore: geo.aeo.score,
    wordCount: analysis.metrics.wordCount,
    schemaType: inferSchemaType(`/${d.collection}/${d.slug}`),
    issues: failedChecks,
  };
}

/**
 * EmDash 1.8.0 `admin.editorActions` handler (`editor/autofill`).
 * Synthesizes clean SEO meta title, description, and schema type from the
 * live draft snapshot and returns an EditorDraftPatchEffect-compatible patch.
 */
export async function handleEditorAutofillAction(
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
): Promise<Record<string, unknown>> {
  const denied = await requireSeoCapFor(ctx, "meta");
  if (denied) {
    return { ok: false, error: "Forbidden: content:edit_any required." };
  }
  const d = readDraftFields(ctx);
  const plain = d.content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const sep = options.defaultSeparator || " | ";
  const baseTitle = d.title || "Untitled";
  const maxBase = Math.max(20, 60 - sep.length - options.siteName.length);
  const metaTitle =
    baseTitle.length <= maxBase
      ? `${baseTitle}${sep}${options.siteName}`
      : `${baseTitle.slice(0, 57).trim()}...`;

  const rawDesc = d.excerpt || plain.slice(0, 160);
  const metaDescription =
    rawDesc.length > 158 ? `${rawDesc.slice(0, 155).trim()}...` : rawDesc;

  const schemaType = inferSchemaType(`/${d.collection}/${d.slug}`);

  return {
    ok: true,
    effect: {
      type: "patch-draft",
      fields: {
        ...(d.excerpt ? {} : metaDescription ? { excerpt: metaDescription } : {}),
        schema_type: schemaType,
      },
    },
    suggestedSeo: {
      metaTitle,
      metaDescription,
      schemaType,
      focusKeyword: d.focusKeyword || undefined,
    },
  };
}
