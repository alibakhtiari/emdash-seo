import type { SchemaNode } from "../types.js";

export interface VideoSchemaInput {
  name: string;
  description: string;
  thumbnailUrl: string;
  uploadDate: string;
  duration?: string; // ISO 8601 e.g. "PT4M30S"
  embedUrl?: string;
  contentUrl?: string;
}

export interface CourseSchemaInput {
  name: string;
  description: string;
  providerName: string;
  providerUrl?: string;
  courseMode?: string; // e.g. "online"
  price?: string | number;
  priceCurrency?: string;
}

export interface EventSchemaInput {
  name: string;
  startDate: string;
  endDate?: string;
  description?: string;
  locationName?: string;
  locationUrl?: string;
  attendanceMode?: "online" | "offline" | "mixed";
  price?: string | number;
  priceCurrency?: string;
  organizerName?: string;
}

export interface ReviewSchemaInput {
  itemName: string;
  ratingValue: number;
  bestRating?: number;
  worstRating?: number;
  authorName: string;
  reviewBody?: string;
  datePublished?: string;
}

export interface GroundedEntityInput {
  name: string;
  sameAs?: string | string[];
  type?: string;
}

function isHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Rank Math PRO / Google Video Rich Results `VideoObject` node. */
export function buildVideoObjectNode(
  input: VideoSchemaInput,
  canonicalUrl: string,
  siteUrl: string,
): SchemaNode {
  const cleanCanonical = canonicalUrl.replace(/\/+$/, "");
  const cleanSite = siteUrl.replace(/\/+$/, "");
  return {
    "@type": "VideoObject",
    "@id": `${cleanCanonical}#video`,
    name: input.name,
    description: input.description,
    thumbnailUrl: isHttpUrl(input.thumbnailUrl) ? [input.thumbnailUrl] : [],
    uploadDate: input.uploadDate,
    ...(input.duration ? { duration: input.duration } : {}),
    ...(isHttpUrl(input.embedUrl) ? { embedUrl: input.embedUrl } : {}),
    ...(isHttpUrl(input.contentUrl) ? { contentUrl: input.contentUrl } : {}),
    publisher: { "@id": `${cleanSite}/#organization` },
  };
}

/** Google Course Rich Results `Course` node. */
export function buildCourseNode(
  input: CourseSchemaInput,
  canonicalUrl: string,
  siteUrl: string,
): SchemaNode {
  const cleanCanonical = canonicalUrl.replace(/\/+$/, "");
  const cleanSite = siteUrl.replace(/\/+$/, "");
  return {
    "@type": "Course",
    "@id": `${cleanCanonical}#course`,
    name: input.name,
    description: input.description,
    provider: {
      "@type": "Organization",
      name: input.providerName,
      url: isHttpUrl(input.providerUrl) ? input.providerUrl : cleanSite,
    },
    ...(input.courseMode
      ? {
          hasCourseInstance: {
            "@type": "CourseInstance",
            courseMode: input.courseMode,
          },
        }
      : {}),
    ...(input.price !== undefined
      ? {
          offers: {
            "@type": "Offer",
            price: String(input.price),
            priceCurrency: input.priceCurrency || "USD",
            category: "Paid",
          },
        }
      : {}),
  };
}

/** Google Event Rich Results `Event` node. */
export function buildEventNode(
  input: EventSchemaInput,
  canonicalUrl: string,
  siteUrl: string,
): SchemaNode {
  const cleanCanonical = canonicalUrl.replace(/\/+$/, "");
  const cleanSite = siteUrl.replace(/\/+$/, "");
  const modeMap = {
    online: "https://schema.org/OnlineEventAttendanceMode",
    offline: "https://schema.org/OfflineEventAttendanceMode",
    mixed: "https://schema.org/MixedEventAttendanceMode",
  } as const;
  return {
    "@type": "Event",
    "@id": `${cleanCanonical}#event`,
    name: input.name,
    startDate: input.startDate,
    ...(input.endDate ? { endDate: input.endDate } : {}),
    ...(input.description ? { description: input.description } : {}),
    eventAttendanceMode: modeMap[input.attendanceMode || "online"],
    eventStatus: "https://schema.org/EventScheduled",
    location:
      input.attendanceMode === "offline"
        ? { "@type": "Place", name: input.locationName || "Venue" }
        : {
            "@type": "VirtualLocation",
            url: isHttpUrl(input.locationUrl)
              ? input.locationUrl
              : cleanCanonical,
          },
    organizer: input.organizerName
      ? { "@type": "Organization", name: input.organizerName, url: cleanSite }
      : { "@id": `${cleanSite}/#organization` },
    ...(input.price !== undefined
      ? {
          offers: {
            "@type": "Offer",
            price: String(input.price),
            priceCurrency: input.priceCurrency || "USD",
            url: cleanCanonical,
          },
        }
      : {}),
  };
}

/** Standalone `Review` node with bounded rating scale. */
export function buildReviewNode(
  input: ReviewSchemaInput,
  canonicalUrl: string,
): SchemaNode {
  const cleanCanonical = canonicalUrl.replace(/\/+$/, "");
  return {
    "@type": "Review",
    "@id": `${cleanCanonical}#review`,
    itemReviewed: { "@type": "Thing", name: input.itemName },
    reviewRating: {
      "@type": "Rating",
      ratingValue: input.ratingValue,
      bestRating: input.bestRating ?? 5,
      worstRating: input.worstRating ?? 1,
    },
    author: { "@type": "Person", name: input.authorName },
    ...(input.reviewBody ? { reviewBody: input.reviewBody } : {}),
    ...(input.datePublished ? { datePublished: input.datePublished } : {}),
  };
}

/** 2026 GEO Entity Disambiguation node (`Thing` + verified `sameAs` authority URLs). */
export function buildGroundedEntityNode(
  input: GroundedEntityInput,
): SchemaNode {
  const rawSameAs = Array.isArray(input.sameAs)
    ? input.sameAs
    : input.sameAs
      ? [input.sameAs]
      : [];
  const verifiedSameAs = rawSameAs.filter((u) => isHttpUrl(u));
  return {
    "@type": input.type || "Thing",
    name: input.name,
    ...(verifiedSameAs.length === 1
      ? { sameAs: verifiedSameAs[0] }
      : verifiedSameAs.length > 1
        ? { sameAs: verifiedSameAs }
        : {}),
  };
}

/** Dispatches Course, Event, VideoObject, and Review PRO schema types for schema-builder.ts. */
export function buildProSchemaNode(
  schemaType: string,
  ctx: {
    title: string;
    description: string;
    cleanCanonical: string;
    cleanSiteUrl: string;
    businessName: string;
    authorName: string;
    imageUrl?: string;
    datePublished?: string;
    ratingValue?: number | string;
    overrides: Record<string, unknown>;
  },
): SchemaNode | null {
  const {
    title,
    description,
    cleanCanonical,
    cleanSiteUrl,
    businessName,
    authorName,
    imageUrl,
    datePublished,
    ratingValue,
    overrides: ov,
  } = ctx;

  if (schemaType === "Course") {
    return buildCourseNode(
      {
        name: title,
        description,
        providerName: String(ov.providerName || businessName),
        providerUrl:
          typeof ov.providerUrl === "string" ? ov.providerUrl : cleanSiteUrl,
        courseMode:
          typeof ov.courseMode === "string" ? ov.courseMode : "online",
        price: ov.price as string | number | undefined,
        priceCurrency:
          typeof ov.priceCurrency === "string" ? ov.priceCurrency : undefined,
      },
      cleanCanonical,
      cleanSiteUrl,
    );
  }
  if (schemaType === "Event") {
    return buildEventNode(
      {
        name: title,
        description,
        startDate: String(
          ov.startDate || datePublished || new Date().toISOString(),
        ),
        endDate: typeof ov.endDate === "string" ? ov.endDate : undefined,
        attendanceMode:
          (ov.attendanceMode as "online" | "offline" | "mixed" | undefined) ||
          "online",
        locationName:
          typeof ov.locationName === "string" ? ov.locationName : undefined,
        locationUrl:
          typeof ov.locationUrl === "string" ? ov.locationUrl : undefined,
        price: ov.price as string | number | undefined,
        priceCurrency:
          typeof ov.priceCurrency === "string" ? ov.priceCurrency : undefined,
      },
      cleanCanonical,
      cleanSiteUrl,
    );
  }
  if (schemaType === "VideoObject") {
    return buildVideoObjectNode(
      {
        name: title,
        description,
        thumbnailUrl: String(ov.thumbnailUrl || imageUrl || ""),
        uploadDate: String(
          ov.uploadDate || datePublished || new Date().toISOString(),
        ),
        duration: typeof ov.duration === "string" ? ov.duration : undefined,
        embedUrl: typeof ov.embedUrl === "string" ? ov.embedUrl : undefined,
        contentUrl:
          typeof ov.contentUrl === "string" ? ov.contentUrl : undefined,
      },
      cleanCanonical,
      cleanSiteUrl,
    );
  }
  if (schemaType === "Review") {
    return buildReviewNode(
      {
        itemName: String(ov.itemName || title),
        ratingValue: Number(ov.ratingValue ?? ratingValue ?? 5),
        authorName,
        reviewBody:
          typeof ov.reviewBody === "string" ? ov.reviewBody : description,
        datePublished,
      },
      cleanCanonical,
    );
  }
  return null;
}
