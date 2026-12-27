import type {
  EntrySeoMetadata,
  LocalBusinessInfo,
  FaqItem,
  AuthorProfile,
  HowToStep,
} from "../types.js";
import { DEFAULT_LOCAL_BUSINESS } from "../config.js";
import { generateAutoBreadcrumbs, type BreadcrumbItem } from "./breadcrumbs.js";
import type { TocItem } from "./toc-extractor.js";
import {
  buildAuthorNode,
  buildHowToNode,
  buildLocationNodes,
  buildMerchantOffer,
  buildPlaceNode,
  inferSchemaType,
} from "./schema-nodes.js";

export interface BuildSchemaGraphOptions {
  siteUrl: string;
  siteName: string;
  canonicalUrl: string;
  title: string;
  description: string;
  imageUrl?: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  author?: AuthorProfile;
  reviewedBy?: AuthorProfile;
  speakableSelectors?: string[];
  howToSteps?: HowToStep[];
  breadcrumbs?: BreadcrumbItem[];
  pathname?: string;
  category?: string;
  toc?: TocItem[];
  seo?: EntrySeoMetadata;
  business?: LocalBusinessInfo;
  faqs?: FaqItem[];
  publishingPrinciples?: string;
  copyrightYear?: number | null;
  licenseUrl?: string;
  blogUrl?: string;
  blogName?: string;
  navigationItems?: Array<{ name: string; url: string }>;
  keywords?: string[];
  detectedEntities?: string[];
  wordCount?: number;
  readingTimeMinutes?: number;
  citations?: string[];
  articleSection?: string;
  customGraphNodes?: Record<string, any>[];
}

function isValidRating(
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

export function buildConnectedSchemaGraph(
  options: BuildSchemaGraphOptions,
): Record<string, any> {
  const {
    siteUrl,
    siteName,
    canonicalUrl,
    title,
    description,
    imageUrl,
    datePublished,
    dateModified,
    authorName = "Editorial Team",
    author,
    reviewedBy,
    speakableSelectors,
    howToSteps,
    pathname = "",
    category,
    toc = [],
    seo = { focusKeywords: [], noIndex: false, noFollow: false },
    business = DEFAULT_LOCAL_BUSINESS,
    faqs: explicitFaqs,
    publishingPrinciples,
    copyrightYear,
    licenseUrl,
    blogUrl,
    blogName,
    navigationItems,
    keywords = [],
    detectedEntities,
    wordCount,
    readingTimeMinutes,
    citations,
    articleSection,
    customGraphNodes = [],
  } = options;

  const cleanSiteUrl = siteUrl.replace(/\/+$/, "");
  const cleanCanonical = canonicalUrl.replace(/\/+$/, "");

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
  const haystack =
    `${business.name} ${business.legalName || ""} ${title}`.toLowerCase();
  const inferredSubtype =
    business.businessType ||
    BUSINESS_SUBTYPE_HINTS.find(([re]) => re.test(haystack))?.[1] ||
    null;

  const schemaType = inferSchemaType(
    pathname,
    seo.schemaType || options.seo?.schemaType,
  );
  const effectiveAuthor: AuthorProfile =
    author ||
    seo.author ||
    (authorName ? { name: authorName } : { name: "Editorial Team" });
  const authorNode = buildAuthorNode(effectiveAuthor, cleanSiteUrl);

  const effectiveReviewer = reviewedBy || seo.reviewedBy;
  const reviewerNode = effectiveReviewer
    ? buildAuthorNode(effectiveReviewer, cleanSiteUrl, "reviewer")
    : undefined;

  const effectiveSpeakable = speakableSelectors || seo.speakableSelectors;
  const speakableSpec =
    effectiveSpeakable && effectiveSpeakable.length > 0
      ? {
          speakable: {
            "@type": "SpeakableSpecification",
            cssSelector: effectiveSpeakable,
          },
        }
      : {};

  const rawEntities = [
    ...(detectedEntities || seo.detectedEntities || []),
    ...keywords,
  ];
  const uniqueEntities = Array.from(
    new Map(
      rawEntities
        .filter(Boolean)
        .map((e) => [e.trim().toLowerCase(), e.trim()]),
    ).values(),
  ).slice(0, 6);
  const primaryTopic = keywords[0] || uniqueEntities[0];
  const mentionEntities = uniqueEntities
    .filter((e) => e.toLowerCase() !== (primaryTopic || "").toLowerCase())
    .slice(0, 5);

  const websiteNode: Record<string, any> = {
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

  const organizationNode: Record<string, any> = {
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
            ratingValue: String(business.aggregateRating!.ratingValue),
            reviewCount: String(business.aggregateRating!.reviewCount),
          },
        }
      : {}),
  };

  const isPageSpecific =
    schemaType !== null &&
    ["AboutPage", "ContactPage", "ProfilePage"].includes(schemaType);
  const mentionNodes = mentionEntities.map((name) => ({
    "@type": "Thing",
    name,
  }));
  const webPageNode: Record<string, any> = {
    "@type": isPageSpecific ? ["WebPage", schemaType] : "WebPage",
    "@id": `${cleanCanonical}#webpage`,
    url: cleanCanonical,
    name: title,
    description,
    isPartOf: { "@id": `${cleanSiteUrl}/#website` },
    about: primaryTopic
      ? [
          { "@id": `${cleanSiteUrl}/#organization` },
          { "@type": "Thing", name: primaryTopic },
        ]
      : { "@id": `${cleanSiteUrl}/#organization` },
    ...(mentionNodes.length > 0 ? { mentions: mentionNodes } : {}),
    inLanguage: "en-GB",
    ...speakableSpec,
    ...(copyrightYear ? { copyrightYear } : {}),
    ...(licenseUrl ? { license: licenseUrl } : {}),
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(imageUrl
      ? {
          primaryImageOfPage: {
            "@type": "ImageObject",
            "@id": `${cleanCanonical}#primaryimage`,
            url: imageUrl,
            contentUrl: imageUrl,
            inLanguage: "en-GB",
          },
        }
      : {}),
    ...(toc && toc.length > 0
      ? { hasPart: { "@id": `${cleanCanonical}#toc` } }
      : {}),
  };

  const graph: Record<string, any>[] = [
    websiteNode,
    organizationNode,
    webPageNode,
    authorNode,
  ];

  for (const node of buildLocationNodes(business, cleanSiteUrl)) {
    graph.push(node);
  }
  if (reviewerNode) graph.push(reviewerNode);

  if (navigationItems && navigationItems.length > 0) {
    graph.push({
      "@type": "SiteNavigationElement",
      "@id": `${cleanSiteUrl}/#navigation`,
      name: "Main Navigation",
      isPartOf: { "@id": `${cleanSiteUrl}/#website` },
      itemListElement: navigationItems.map((item, idx) => ({
        "@type": "SiteNavigationElement",
        position: idx + 1,
        name: item.name,
        url: item.url,
      })),
    });
  }

  if (blogUrl) {
    const cleanBlogUrl = blogUrl.replace(/\/+$/, "");
    graph.push({
      "@type": "Blog",
      "@id": `${cleanBlogUrl}/#blog`,
      name: blogName || "Blog",
      url: cleanBlogUrl,
      publisher: { "@id": `${cleanSiteUrl}/#organization` },
      inLanguage: "en-GB",
    });
  }

  const effectiveBreadcrumbs: BreadcrumbItem[] =
    options.breadcrumbs && options.breadcrumbs.length > 0
      ? options.breadcrumbs
      : generateAutoBreadcrumbs(
          pathname || new URL(canonicalUrl).pathname,
          siteUrl,
          title,
          category,
        );

  if (effectiveBreadcrumbs.length > 0) {
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${cleanCanonical}#breadcrumb`,
      itemListElement: effectiveBreadcrumbs.map((crumb, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: crumb.name,
        item: crumb.url || crumb.item,
      })),
    });
  }

  if (toc && toc.length > 0) {
    graph.push({
      "@type": "ItemList",
      "@id": `${cleanCanonical}#toc`,
      name: "Table of Contents",
      description: `Sections and outline for ${title}`,
      itemListElement: toc.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.text,
        url: `${cleanCanonical}#${item.id}`,
      })),
    });
  }

  const isArticleKind =
    schemaType !== null &&
    [
      "Article",
      "BlogPosting",
      "TechArticle",
      "NewsArticle",
      "MedicalWebPage",
    ].includes(schemaType);
  const effWordCount = wordCount ?? seo.wordCount;
  const effReadMin =
    readingTimeMinutes ??
    seo.readingTimeMinutes ??
    (effWordCount ? Math.max(1, Math.ceil(effWordCount / 220)) : undefined);
  const effCitations = (citations || seo.citations || [])
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 10);

  if (schemaType === "CleaningService" || schemaType === "Service") {
    graph.push({
      "@type": "Service",
      "@id": `${cleanCanonical}#service`,
      name: title,
      description,
      serviceType: category || "Professional Service",
      provider: { "@id": `${cleanSiteUrl}/#organization` },
      mainEntityOfPage: { "@id": `${cleanCanonical}#webpage` },
      offers: {
        "@type": "Offer",
        price: business.priceRange || "££",
        priceCurrency: "GBP",
        availability: "https://schema.org/InStock",
      },
      ...(imageUrl ? { image: imageUrl } : {}),
      ...(seo.schemaOverrides || {}),
    });
  } else if (isArticleKind) {
    const pageRating = seo.aggregateRating || business.aggregateRating;
    graph.push({
      "@type": schemaType,
      "@id": `${cleanCanonical}#${schemaType.toLowerCase()}`,
      isPartOf: { "@id": `${cleanCanonical}#webpage` },
      headline: title,
      description,
      mainEntityOfPage: cleanCanonical,
      publisher: { "@id": `${cleanSiteUrl}/#organization` },
      author: {
        "@type": "Person",
        "@id": authorNode["@id"],
        name: effectiveAuthor.name,
        ...(effectiveAuthor.url || authorNode.url
          ? { url: effectiveAuthor.url || authorNode.url }
          : {}),
      },
      ...(reviewerNode
        ? {
            reviewedBy: {
              "@type": "Person",
              "@id": reviewerNode["@id"],
              name: effectiveReviewer?.name,
              ...(effectiveReviewer?.url || reviewerNode.url
                ? { url: effectiveReviewer?.url || reviewerNode.url }
                : {}),
            },
          }
        : {}),
      ...speakableSpec,
      ...(articleSection || category
        ? { articleSection: articleSection || category }
        : {}),
      ...(keywords && keywords.length > 0
        ? { keywords: keywords.join(", ") }
        : {}),
      ...(mentionNodes.length > 0 ? { mentions: mentionNodes } : {}),
      ...(effWordCount && effWordCount > 0 ? { wordCount: effWordCount } : {}),
      ...(effReadMin && effReadMin > 0
        ? { timeRequired: `PT${effReadMin}M` }
        : {}),
      ...(effCitations.length > 0 ? { citation: effCitations } : {}),
      ...(datePublished ? { datePublished } : {}),
      ...(dateModified ? { dateModified } : {}),
      ...(isValidRating(pageRating)
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: String(pageRating!.ratingValue),
              reviewCount: String(pageRating!.reviewCount),
            },
          }
        : {}),
      ...(imageUrl ? { image: imageUrl } : {}),
      ...(seo.schemaOverrides || {}),
    });
  } else if (schemaType === "Product") {
    const productOverrides = seo.schemaOverrides || {};
    const productRating = seo.aggregateRating || business.aggregateRating;
    const pick = (k: string) => (seo as any)[k] ?? productOverrides[k];
    graph.push({
      "@type": "Product",
      "@id": `${cleanCanonical}#product`,
      name: title,
      description,
      ...(pick("sku") ? { sku: String(pick("sku")) } : {}),
      ...(pick("gtin") ? { gtin: String(pick("gtin")) } : {}),
      ...(pick("mpn") ? { mpn: String(pick("mpn")) } : {}),
      brand: { "@type": "Brand", name: String(pick("brand") || business.name) },
      offers: buildMerchantOffer(seo),
      ...(isValidRating(productRating)
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: String(productRating!.ratingValue),
              reviewCount: String(productRating!.reviewCount),
            },
          }
        : {}),
      ...(imageUrl ? { image: imageUrl } : {}),
      ...(seo.schemaOverrides || {}),
    });
  } else if (schemaType) {
    const node = buildPlaceNode(schemaType, {
      title,
      description,
      cleanCanonical,
      cleanSiteUrl,
      businessName: business.name,
      authorId: authorNode["@id"],
      authorName: effectiveAuthor.name,
      imageUrl,
      datePublished,
      overrides: seo.schemaOverrides || {},
    });
    if (node) graph.push(node);
  }

  const effectiveSteps = howToSteps || seo.howToSteps || [];
  if (
    schemaType !== null &&
    (schemaType === "HowTo" || effectiveSteps.length > 0)
  ) {
    graph.push(
      buildHowToNode(
        effectiveSteps,
        cleanCanonical,
        title,
        description,
        imageUrl,
      ),
    );
  }

  const validFaqs: FaqItem[] = (explicitFaqs || seo.faqs || []).filter(
    (f) =>
      f &&
      typeof f.question === "string" &&
      f.question.trim() &&
      typeof f.answer === "string" &&
      f.answer.trim(),
  );
  if (validFaqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${cleanCanonical}#faq`,
      isPartOf: { "@id": `${cleanCanonical}#webpage` },
      mainEntity: validFaqs.map((faq) => ({
        "@type": "Question",
        name: faq.question.trim(),
        acceptedAnswer: { "@type": "Answer", text: faq.answer.trim() },
      })),
    });
  }

  for (const node of customGraphNodes) {
    graph.push(node);
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
