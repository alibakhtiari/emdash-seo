import type { SchemaGraphResult, SchemaNode } from "../types.js";

export interface SchemaValidationIssue {
  severity: "error" | "warning";
  nodeType: string;
  nodeId?: string;
  field: string;
  message: string;
}

export interface SchemaValidationReport {
  valid: boolean;
  score: number;
  nodeCount: number;
  errors: number;
  warnings: number;
  issues: SchemaValidationIssue[];
}

const REQUIRED_FIELDS_BY_TYPE: Record<string, string[]> = {
  Article: ["headline", "author"],
  BlogPosting: ["headline", "author"],
  TechArticle: ["headline", "author"],
  NewsArticle: ["headline", "author", "datePublished"],
  Product: ["name", "offers"],
  FAQPage: ["mainEntity"],
  HowTo: ["name", "step"],
  VideoObject: ["name", "thumbnailUrl", "uploadDate"],
  Event: ["name", "startDate", "location"],
  Course: ["name", "provider"],
  Review: ["itemReviewed", "reviewRating", "author"],
  BreadcrumbList: ["itemListElement"],
  Organization: ["name", "url"],
  WebSite: ["name", "url"],
  WebPage: ["url"],
};

const RECOMMENDED_FIELDS_BY_TYPE: Record<string, string[]> = {
  Article: ["image", "datePublished", "dateModified", "publisher"],
  BlogPosting: ["image", "datePublished", "dateModified", "publisher"],
  NewsArticle: ["image", "dateModified", "publisher"],
  Product: ["image", "brand", "sku"],
  VideoObject: ["description", "duration"],
  Event: ["description", "offers"],
};

function hasValue(val: unknown): boolean {
  if (val === undefined || val === null) return false;
  if (typeof val === "string") return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === "object") return Object.keys(val).length > 0;
  return true;
}

/**
 * Google Rich Results Pre-Flight Validator for connected `@graph` JSON-LD.
 * Checks required/recommended properties per Schema.org type and verifies internal `@id` references.
 */
export function validateSchemaGraph(
  graphResult: SchemaGraphResult | { "@graph"?: SchemaNode[] },
): SchemaValidationReport {
  const nodes = Array.isArray(graphResult?.["@graph"])
    ? graphResult["@graph"]
    : [];
  const issues: SchemaValidationIssue[] = [];
  const declaredIds = new Set<string>();

  for (const node of nodes) {
    if (typeof node?.["@id"] === "string" && node["@id"]) {
      declaredIds.add(node["@id"]);
    }
  }

  for (const node of nodes) {
    const rawType = node?.["@type"];
    const types = Array.isArray(rawType)
      ? rawType
      : typeof rawType === "string"
        ? [rawType]
        : [];
    const primaryType = types[0] || "Unknown";
    const nodeId = typeof node?.["@id"] === "string" ? node["@id"] : undefined;

    for (const t of types) {
      const reqs = REQUIRED_FIELDS_BY_TYPE[t] || [];
      for (const field of reqs) {
        if (!hasValue(node[field])) {
          issues.push({
            severity: "error",
            nodeType: t,
            nodeId,
            field,
            message: `${t} is missing Google Rich Results required property "${field}".`,
          });
        }
      }
      const recs = RECOMMENDED_FIELDS_BY_TYPE[t] || [];
      for (const field of recs) {
        if (!hasValue(node[field])) {
          issues.push({
            severity: "warning",
            nodeType: t,
            nodeId,
            field,
            message: `${t} is missing recommended property "${field}".`,
          });
        }
      }
    }

    // Verify internal @id links (isPartOf, publisher, mainEntityOfPage) resolve inside @graph
    for (const refKey of ["isPartOf", "publisher"] as const) {
      const ref = node[refKey] as { "@id"?: string } | undefined;
      if (
        ref &&
        typeof ref === "object" &&
        typeof ref["@id"] === "string" &&
        ref["@id"].includes("#") &&
        !declaredIds.has(ref["@id"])
      ) {
        issues.push({
          severity: "warning",
          nodeType: primaryType,
          nodeId,
          field: refKey,
          message: `${primaryType}.${refKey} references "${ref["@id"]}" which is not declared in @graph.`,
        });
      }
    }
  }

  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const score = Math.max(0, 100 - errors * 20 - warnings * 5);

  return {
    valid: errors === 0 && nodes.length > 0,
    score,
    nodeCount: nodes.length,
    errors,
    warnings,
    issues,
  };
}
