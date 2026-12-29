/**
 * HTTP-level SEO Header Builder (Link rel="canonical", X-Robots-Tag).
 * Ensures non-HTML resources (Markdown, PDFs, feeds, JSON-LD maps) and preview
 * responses pass canonical attribution and indexing directives directly to crawlers.
 */

export interface SeoHttpHeadersInput {
  canonicalUrl?: string;
  noIndex?: boolean;
  noFollow?: boolean;
  noArchive?: boolean;
  maxImagePreview?: "none" | "standard" | "large";
  maxSnippet?: number;
  alternateMarkdownUrl?: string;
}

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function buildSeoHttpHeaders(
  input: SeoHttpHeadersInput,
): Record<string, string> {
  const headers: Record<string, string> = {};
  const links: string[] = [];

  if (isSafeHttpUrl(input.canonicalUrl)) {
    const safe = input.canonicalUrl!.replace(/[<>,"\r\n]/g, "");
    links.push(`<${safe}>; rel="canonical"`);
  }
  if (isSafeHttpUrl(input.alternateMarkdownUrl)) {
    const safe = input.alternateMarkdownUrl!.replace(/[<>,"\r\n]/g, "");
    links.push(`<${safe}>; rel="alternate"; type="text/markdown"`);
  }
  if (links.length > 0) {
    headers.Link = links.join(", ");
  }

  const robots: string[] = [];
  if (input.noIndex) robots.push("noindex");
  if (input.noFollow) robots.push("nofollow");
  if (input.noArchive) robots.push("noarchive");
  if (!input.noIndex && input.maxImagePreview) {
    robots.push(`max-image-preview:${input.maxImagePreview}`);
  }
  if (!input.noIndex && typeof input.maxSnippet === "number") {
    robots.push(`max-snippet:${Math.floor(input.maxSnippet)}`);
  }
  if (robots.length > 0) {
    headers["X-Robots-Tag"] = robots.join(", ");
  }

  return headers;
}
