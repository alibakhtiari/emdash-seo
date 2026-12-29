import type { LocalBusinessInfo } from "../types.js";

const BUSINESS_SUBTYPE_HINTS: Array<[RegExp, string]> = [
  [/restaurant|pizzeria|\bcafe\b|coffee ?shop|bistro/i, "Restaurant"],
  [/hotel|guest ?house|bed ?and ?breakfast|\binn\b/i, "Hotel"],
  [/dentist|dental/i, "Dentist"],
  [/plumber|plumbing/i, "Plumber"],
  [/electrician|electrical/i, "Electrician"],
  [/hair|salon|barber/i, "HairSalon"],
  [/\bgym\b|fitness|personal train/i, "ExerciseGym"],
  [/bakery|butcher|grocery|\bstore\b|\bshop\b/i, "Store"],
  [/lawyer|law ?firm|solicitor/i, "Attorney"],
  [/estate ?agent|realtor/i, "RealEstateAgent"],
];

export function isValidRating(
  rating?: {
    ratingValue?: string | number;
    reviewCount?: string | number;
  } | null,
): boolean {
  if (!rating) return false;
  const rv = Number(rating.ratingValue);
  const rc = Number(rating.reviewCount);
  return (
    Number.isFinite(rv) && rv > 0 && rv <= 5 && Number.isFinite(rc) && rc > 0
  );
}

export function buildSiteAndOrgNodes(params: {
  cleanSiteUrl: string;
  siteName: string;
  title: string;
  business: LocalBusinessInfo;
  publishingPrinciples?: string;
}): {
  websiteNode: Record<string, unknown>;
  organizationNode: Record<string, unknown>;
} {
  const { cleanSiteUrl, siteName, title, business, publishingPrinciples } =
    params;

  const haystack =
    `${business.name} ${business.legalName || ""} ${title}`.toLowerCase();
  const inferredSubtype =
    business.businessType ||
    BUSINESS_SUBTYPE_HINTS.find(([re]) => re.test(haystack))?.[1] ||
    null;

  const websiteNode: Record<string, unknown> = {
    "@type": "WebSite",
    "@id": `${cleanSiteUrl}/#website`,
    url: cleanSiteUrl,
    name: siteName,
    alternateName: business.legalName || siteName,
    publisher: { "@id": `${cleanSiteUrl}/#organization` },
    inLanguage: "en-GB",
    potentialAction: {
      "@type": "SearchAction",
      target: `${cleanSiteUrl}/?s={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const organizationNode: Record<string, unknown> = {
    "@type": inferredSubtype
      ? ["LocalBusiness", "Organization", inferredSubtype]
      : ["LocalBusiness", "Organization"],
    "@id": `${cleanSiteUrl}/#organization`,
    name: business.name,
    legalName: business.legalName,
    url: cleanSiteUrl,
    logo: {
      "@type": "ImageObject",
      "@id": `${cleanSiteUrl}/#logo`,
      url: business.logo,
      contentUrl: business.logo,
      caption: business.name,
      inLanguage: "en-GB",
      width: 600,
      height: 60,
    },
    image: { "@id": `${cleanSiteUrl}/#logo` },
    telephone: business.telephone,
    email: business.email,
    priceRange: business.priceRange || "££",
    address: {
      "@type": "PostalAddress",
      streetAddress: business.address.streetAddress,
      addressLocality: business.address.addressLocality,
      postalCode: business.address.postalCode,
      addressCountry: business.address.addressCountry,
    },
    ...(business.geoCoordinates
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: business.geoCoordinates.latitude,
            longitude: business.geoCoordinates.longitude,
          },
          areaServed: {
            "@type": "GeoCircle",
            geoMidpoint: {
              "@type": "GeoCoordinates",
              latitude: business.geoCoordinates.latitude,
              longitude: business.geoCoordinates.longitude,
            },
            geoRadius: business.geoRadiusMeters || "30000",
          },
        }
      : {}),
    ...(business.openingHours ? { openingHours: business.openingHours } : {}),
    ...(business.sameAs ? { sameAs: business.sameAs } : {}),
    ...(publishingPrinciples ? { publishingPrinciples } : {}),
    ...((business.locations || []).length > 0
      ? {
          department: (business.locations || [])
            .slice(0, 5)
            .map((_, i) => ({ "@id": `${cleanSiteUrl}/#location-${i + 1}` })),
        }
      : {}),
    ...(isValidRating(business.aggregateRating)
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: String(business.aggregateRating?.ratingValue),
            reviewCount: String(business.aggregateRating?.reviewCount),
          },
        }
      : {}),
  };

  return { websiteNode, organizationNode };
}
