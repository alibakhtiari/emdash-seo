/**
 * Schema Nodes Builder for Author E-E-A-T, HowTo, Software, Dataset, Merchant Product, and Page Types
 */

import type {
  AuthorProfile,
  EntrySeoMetadata,
  HowToStep,
  LocalBusinessBranch,
  SchemaNode,
} from "../types.js";

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function buildAuthorNode(
  author: AuthorProfile,
  siteUrl: string,
  suffix = "author",
): SchemaNode {
  const cleanSiteUrl = siteUrl.replace(/\/+$/, "");
  const authorSlug = slugify(author.name || "editorial-team");
  const authorId = `${cleanSiteUrl}/author/${authorSlug}#${suffix}`;
  const authorUrl = author.url || `${cleanSiteUrl}/author/${authorSlug}/`;

  return {
    "@type": "Person",
    "@id": authorId,
    name: author.name,
    url: authorUrl,
    ...(author.jobTitle ? { jobTitle: author.jobTitle } : {}),
    ...(author.worksFor
      ? { worksFor: { "@type": "Organization", name: author.worksFor } }
      : { worksFor: { "@id": `${cleanSiteUrl}/#organization` } }),
    ...(author.image
      ? {
          image: {
            "@type": "ImageObject",
            "@id": `${authorId}-image`,
            url: author.image,
            caption: author.name,
          },
        }
      : {}),
    ...(author.sameAs && author.sameAs.length > 0
      ? { sameAs: author.sameAs }
      : {}),
    ...(author.knowsAbout && author.knowsAbout.length > 0
      ? { knowsAbout: author.knowsAbout }
      : {}),
    ...(author.alumniOf ? { alumniOf: author.alumniOf } : {}),
    ...(author.description ? { description: author.description } : {}),
    ...(author.email ? { email: author.email } : {}),
  };
}

export function buildHowToNode(
  steps: HowToStep[],
  canonicalUrl: string,
  title: string,
  description: string,
  imageUrl?: string,
): SchemaNode {
  const cleanCanonical = canonicalUrl.replace(/\/+$/, "");
  return {
    "@type": "HowTo",
    "@id": `${cleanCanonical}#howto`,
    name: title,
    description: description,
    ...(imageUrl ? { image: imageUrl } : {}),
    step: steps.map((s, idx) => ({
      "@type": "HowToStep",
      position: s.position || idx + 1,
      name: s.name || `Step ${idx + 1}`,
      text: s.text,
      ...(s.image ? { image: s.image } : {}),
      ...(s.url ? { url: s.url } : {}),
    })),
  };
}

export function inferSchemaType(
  pathname: string,
  explicitType?: string | null,
): string | null {
  if (explicitType === "None" || explicitType === "none") return null;
  if (explicitType) return explicitType;

  const p = pathname.toLowerCase().replace(/\/+$/, "");
  if (p === "/about" || p.startsWith("/about-") || p.startsWith("/about/"))
    return "AboutPage";
  if (
    p === "/contact" ||
    p.startsWith("/contact-") ||
    p.startsWith("/contact/")
  )
    return "ContactPage";
  if (p === "/profile" || p.startsWith("/author/")) return "ProfilePage";
  if (p.startsWith("/product") || p === "/shop" || p.startsWith("/shop/"))
    return "Product";
  if (
    p.startsWith("/app/") ||
    p.startsWith("/apps/") ||
    p.startsWith("/tools/") ||
    p.startsWith("/plugins/")
  ) {
    return "SoftwareApplication";
  }
  if (p.startsWith("/dataset/") || p.startsWith("/datasets/")) return "Dataset";
  if (p.includes("/faq")) return "FAQPage";
  if (
    p === "/how-to" ||
    p.startsWith("/how-to/") ||
    p === "/howto" ||
    p.startsWith("/howto/")
  )
    return "HowTo";
  if (p.startsWith("/event")) return "Event";
  if (p.startsWith("/recipe")) return "Recipe";
  if (
    p.startsWith("/jobs") ||
    p.startsWith("/careers") ||
    p.startsWith("/job/")
  )
    return "JobPosting";
  if (p === "/search" || p.startsWith("/search/")) return "SearchResultsPage";
  if (p.startsWith("/categor") || p.startsWith("/tag/") || p === "/tags")
    return "CollectionPage";
  if (p.startsWith("/services") || p.includes("/service/")) return "Service";
  if (
    p.startsWith("/blog") ||
    p.startsWith("/guides") ||
    p.startsWith("/posts") ||
    p.startsWith("/how-to") ||
    p.startsWith("/guide")
  ) {
    return "BlogPosting";
  }
  return "Article";
}

export function buildLocationNodes(
  business: { name: string; locations?: LocalBusinessBranch[] },
  cleanSiteUrl: string,
): SchemaNode[] {
  return (business.locations || []).slice(0, 5).map((loc, i) => ({
    "@type": "LocalBusiness",
    "@id": `${cleanSiteUrl}/#location-${i + 1}`,
    ...(loc.name
      ? { name: loc.name }
      : { name: `${business.name} - Location ${i + 1}` }),
    ...(loc.telephone ? { telephone: loc.telephone } : {}),
    ...(loc.address
      ? {
          address: {
            "@type": "PostalAddress",
            ...(loc.address.streetAddress
              ? { streetAddress: loc.address.streetAddress }
              : {}),
            ...(loc.address.addressLocality
              ? { addressLocality: loc.address.addressLocality }
              : {}),
            ...(loc.address.postalCode
              ? { postalCode: loc.address.postalCode }
              : {}),
            ...(loc.address.addressCountry
              ? { addressCountry: loc.address.addressCountry }
              : {}),
          },
        }
      : {}),
    ...(loc.geoCoordinates
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: loc.geoCoordinates.latitude,
            longitude: loc.geoCoordinates.longitude,
          },
        }
      : {}),
    ...(loc.openingHours ? { openingHours: loc.openingHours } : {}),
    parentOrganization: { "@id": `${cleanSiteUrl}/#organization` },
  }));
}

export interface PlaceNodeContext {
  title: string;
  description: string;
  cleanCanonical: string;
  cleanSiteUrl: string;
  businessName?: string;
  authorId?: string;
  authorName?: string;
  imageUrl?: string;
  datePublished?: string;
  overrides: Record<string, unknown>;
}

/**
 * Builds secondary contextual nodes (JobPosting, CollectionPage, SearchResultsPage,
 * SoftwareApplication, WebApplication, Dataset, Review, Event, Recipe, VideoObject, Course).
 */
export function buildPlaceNode(
  schemaType: string,
  ctx: PlaceNodeContext,
): SchemaNode | null {
  const {
    title,
    description,
    cleanCanonical,
    cleanSiteUrl,
    businessName,
    authorId,
    authorName,
    imageUrl,
    datePublished,
    overrides,
  } = ctx;
  if (schemaType === "JobPosting") {
    return {
      "@type": "JobPosting",
      "@id": `${cleanCanonical}#jobposting`,
      title: title,
      description: description,
      hiringOrganization: { "@id": `${cleanSiteUrl}/#organization` },
      ...(datePublished ? { datePosted: datePublished } : {}),
      ...(overrides.employmentType
        ? { employmentType: overrides.employmentType }
        : {}),
      ...(overrides.jobLocation ? { jobLocation: overrides.jobLocation } : {}),
      ...(imageUrl ? { image: imageUrl } : {}),
      ...overrides,
    };
  }
  if (schemaType === "SoftwareApplication" || schemaType === "WebApplication") {
    return {
      "@type": schemaType,
      "@id": `${cleanCanonical}#software`,
      name: title,
      description: description,
      applicationCategory:
        overrides.applicationCategory || "DeveloperApplication",
      operatingSystem: overrides.operatingSystem || "Web, All",
      publisher: { "@id": `${cleanSiteUrl}/#organization` },
      offers: (overrides.offers as SchemaNode | undefined) || {
        "@type": "Offer",
        price: String(overrides.price ?? "0"),
        priceCurrency: String(overrides.priceCurrency || "USD"),
      },
      ...(overrides.softwareVersion
        ? { softwareVersion: overrides.softwareVersion }
        : {}),
      ...(imageUrl ? { image: imageUrl } : {}),
      ...overrides,
    };
  }
  if (schemaType === "Dataset") {
    return {
      "@type": "Dataset",
      "@id": `${cleanCanonical}#dataset`,
      name: title,
      description: description,
      url: cleanCanonical,
      creator: { "@id": `${cleanSiteUrl}/#organization` },
      ...(overrides.license ? { license: overrides.license } : {}),
      ...(datePublished ? { datePublished: datePublished } : {}),
      ...(overrides.distribution
        ? { distribution: overrides.distribution }
        : {}),
      ...overrides,
    };
  }
  if (schemaType === "Review") {
    return {
      "@type": "Review",
      "@id": `${cleanCanonical}#review`,
      itemReviewed: { "@type": "Thing", name: title },
      author: {
        "@type": "Person",
        "@id": authorId,
        name: authorName || "Editorial Team",
      },
      reviewRating: {
        "@type": "Rating",
        ratingValue: String(overrides.ratingValue ?? "5"),
        bestRating: "5",
      },
      reviewBody: description,
      ...overrides,
    };
  }
  if (schemaType === "Event") {
    return {
      "@type": "Event",
      "@id": `${cleanCanonical}#event`,
      name: title,
      description: description,
      eventStatus: "https://schema.org/EventScheduled",
      location: overrides.location || {
        "@type": "Place",
        name: businessName || cleanSiteUrl,
      },
      ...(overrides.startDate ? { startDate: overrides.startDate } : {}),
      ...(overrides.endDate ? { endDate: overrides.endDate } : {}),
      ...(imageUrl ? { image: imageUrl } : {}),
      ...overrides,
    };
  }
  if (schemaType === "Recipe") {
    return {
      "@type": "Recipe",
      "@id": `${cleanCanonical}#recipe`,
      name: title,
      description: description,
      ...(imageUrl ? { image: imageUrl } : {}),
      ...(overrides.recipeIngredient
        ? { recipeIngredient: overrides.recipeIngredient }
        : {}),
      ...(overrides.recipeInstructions
        ? { recipeInstructions: overrides.recipeInstructions }
        : {}),
      ...overrides,
    };
  }
  if (schemaType === "VideoObject") {
    return {
      "@type": "VideoObject",
      "@id": `${cleanCanonical}#video`,
      name: title,
      description: description,
      ...(imageUrl ? { thumbnailUrl: imageUrl } : {}),
      ...(datePublished ? { uploadDate: datePublished } : {}),
      ...(overrides.duration ? { duration: overrides.duration } : {}),
      ...(overrides.contentUrl ? { contentUrl: overrides.contentUrl } : {}),
      ...(overrides.embedUrl ? { embedUrl: overrides.embedUrl } : {}),
      ...overrides,
    };
  }
  if (schemaType === "Course") {
    return {
      "@type": "Course",
      "@id": `${cleanCanonical}#course`,
      name: title,
      description: description,
      provider: { "@id": `${cleanSiteUrl}/#organization` },
      ...overrides,
    };
  }
  if (schemaType === "CollectionPage" || schemaType === "SearchResultsPage") {
    return {
      "@type": schemaType,
      "@id": `${cleanCanonical}#${schemaType.toLowerCase()}`,
      name: title,
      description: description,
      isPartOf: { "@id": `${cleanCanonical}#webpage` },
      ...overrides,
    };
  }
  return null;
}

export function buildMerchantOffer(seo: EntrySeoMetadata): SchemaNode {
  const overrides = seo.schemaOverrides || {};
  const pick = (k: string) =>
    (seo as unknown as Record<string, unknown>)[k] ?? overrides[k];
  const ship = pick("shippingDetails") as
    EntrySeoMetadata["shippingDetails"] | undefined;
  const ret = pick("hasMerchantReturnPolicy") as
    EntrySeoMetadata["hasMerchantReturnPolicy"] | undefined;

  return {
    "@type": "Offer",
    priceCurrency: String(pick("priceCurrency") || "GBP"),
    availability: String(pick("availability") || "https://schema.org/InStock"),
    ...(pick("price") !== undefined ? { price: String(pick("price")) } : {}),
    ...(pick("priceValidUntil")
      ? { priceValidUntil: String(pick("priceValidUntil")) }
      : {}),
    ...(pick("itemCondition")
      ? { itemCondition: String(pick("itemCondition")) }
      : {}),
    ...(ship
      ? {
          shippingDetails: {
            "@type": "OfferShippingDetails",
            ...(ship.shippingRate !== undefined
              ? {
                  shippingRate: {
                    "@type": "MonetaryAmount",
                    value: String(ship.shippingRate),
                    currency: String(
                      ship.currency || pick("priceCurrency") || "GBP",
                    ),
                  },
                }
              : {}),
            ...(ship.shippingDestinationCountry
              ? {
                  shippingDestination: {
                    "@type": "DefinedRegion",
                    addressCountry: ship.shippingDestinationCountry,
                  },
                }
              : {}),
            ...(ship.deliveryMinDays !== undefined ||
            ship.deliveryMaxDays !== undefined
              ? {
                  deliveryTime: {
                    "@type": "ShippingDeliveryTime",
                    transitTime: {
                      "@type": "QuantitativeValue",
                      minValue: ship.deliveryMinDays ?? 1,
                      maxValue: ship.deliveryMaxDays ?? 5,
                      unitCode: "DAY",
                    },
                  },
                }
              : {}),
          },
        }
      : {}),
    ...(ret
      ? {
          hasMerchantReturnPolicy: {
            "@type": "MerchantReturnPolicy",
            applicableCountry: ret.applicableCountry || "GB",
            returnPolicyCategory:
              ret.returnPolicyCategory ||
              "https://schema.org/MerchantReturnFiniteReturnWindow",
            ...(ret.merchantReturnDays !== undefined
              ? { merchantReturnDays: ret.merchantReturnDays }
              : {}),
            ...(ret.returnMethod ? { returnMethod: ret.returnMethod } : {}),
            ...(ret.returnFees ? { returnFees: ret.returnFees } : {}),
          },
        }
      : {}),
  };
}
