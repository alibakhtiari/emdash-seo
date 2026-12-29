/**
 * Strict TypeScript types for @emdash/plugin-seo
 */

import type {
  ProductReturnPolicy,
  ProductShippingDetails,
} from "./types-page.js";
export * from "./types-page.js";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface AuthorProfile {
  name: string;
  jobTitle?: string;
  worksFor?: string;
  url?: string;
  image?: string;
  sameAs?: string[];
  knowsAbout?: string[];
  alumniOf?: string;
  description?: string;
  email?: string;
}

export interface HowToStep {
  position?: number;
  name: string;
  text: string;
  image?: string;
  url?: string;
}

export interface GeoMetrics {
  geoScore: number;
  quotableSnippetsCount: number;
  statisticsCount: number;
  experienceSignalsCount: number;
  comparativeTablesCount: number;
  quotableSnippets: string[];
  statistics: string[];
  experienceSignals: string[];
}

export interface AeoMetrics {
  aeoScore: number;
  questionHeadingsCount: number;
  directAnswersCount: number;
  howToStepsCount: number;
  faqCandidatesCount: number;
  questionHeadings: string[];
  directAnswers: Array<{ question: string; answer: string }>;
  howToSteps: HowToStep[];
  speakableCandidate?: string;
}

export interface GeoAeoRecommendation {
  category: "GEO" | "AEO";
  dimension: "GEO" | "AEO";
  type: "critical" | "improvement" | "good";
  title: string;
  message: string;
}

export interface GeoAeoReport {
  geoScore: number;
  aeoScore: number;
  overallAiScore: number;
  geo: {
    score: number;
    quotableQuotes: string[];
    hasQuotableDefinitions: boolean;
    statisticalEvidenceScore: number;
    firstPartyExperienceScore: number;
  };
  aeo: {
    score: number;
    questionHeadingsCount: number;
    directAnswersCount: number;
    directAnswerCandidate?: string;
    speakableCandidate?: string;
    hasVoiceSearchReadiness: boolean;
  };
  geoMetrics: GeoMetrics;
  aeoMetrics: AeoMetrics;
  faqCandidates: FaqItem[];
  recommendations: GeoAeoRecommendation[];
}

export interface EntrySeoMetadata {
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  focusKeywords: string[];
  noIndex: boolean;
  noFollow: boolean;
  noArchive?: boolean;
  noSnippet?: boolean;
  maxSnippet?: number | string;
  noImageIndex?: boolean;
  noTranslate?: boolean;
  maxImagePreview?: "none" | "standard" | "large";
  maxVideoPreview?: number | string;
  indexIfEmbedded?: boolean;
  unavailableAfter?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: "website" | "article" | "service" | "product";
  twitterCard?: "summary" | "summary_large_image";
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  schemaType?:
    | "CleaningService"
    | "LocalBusiness"
    | "Service"
    | "Article"
    | "BlogPosting"
    | "TechArticle"
    | "NewsArticle"
    | "FAQPage"
    | "HowTo"
    | "AboutPage"
    | "ContactPage"
    | "ProfilePage"
    | "Product"
    | "SoftwareApplication"
    | "WebApplication"
    | "Dataset"
    | "Review"
    | "Event"
    | "Recipe"
    | "VideoObject"
    | "Course"
    | "JobPosting"
    | "CollectionPage"
    | "SearchResultsPage"
    | "MedicalWebPage"
    | "None"
    | (string & {});
  schemaOverrides?: Record<string, unknown>;
  aggregateRating?: {
    ratingValue: string | number;
    reviewCount: string | number;
  };
  sku?: string;
  gtin?: string;
  mpn?: string;
  brand?: string;
  price?: string | number;
  priceCurrency?: string;
  priceValidUntil?: string;
  itemCondition?: string;
  availability?: string;
  shippingDetails?: ProductShippingDetails;
  hasMerchantReturnPolicy?: ProductReturnPolicy;
  detectedEntities?: string[];
  wordCount?: number;
  readingTimeMinutes?: number;
  citations?: string[];
  hasToc?: boolean;
  blogDeliveryScore?: number;
  compositeGeoScore?: number;
  antiSlopScore?: number;
  faqs?: FaqItem[];
  author?: AuthorProfile;
  reviewedBy?: AuthorProfile;
  speakableSelectors?: string[];
  howToSteps?: HowToStep[];
  primaryCategory?: string;
  cornerstone?: boolean;
  geoOptimization?: Record<string, unknown>;
  aeoOptimization?: Record<string, unknown>;
  _cachedHead?: string;
  _cachedSchemaGraph?: string;
  _cachedAt?: string;
  _cachedHash?: string;
}

export interface LocalBusinessInfo {
  name: string;
  legalName?: string;
  description?: string;
  businessType?: string;
  url: string;
  logo: string;
  image?: string;
  telephone: string;
  email: string;
  priceRange?: string;
  address: {
    streetAddress: string;
    addressLocality: string;
    postalCode: string;
    addressCountry: string;
  };
  geoCoordinates?: { latitude: string | number; longitude: string | number };
  geoRadiusMeters?: string | number;
  openingHours?: string[];
  sameAs?: string[];
  aggregateRating?: {
    ratingValue: string | number;
    reviewCount: string | number;
  };
  locations?: LocalBusinessBranch[];
}

export interface LocalBusinessBranch {
  name?: string;
  telephone?: string;
  address?: {
    streetAddress?: string;
    addressLocality?: string;
    postalCode?: string;
    addressCountry?: string;
  };
  geoCoordinates?: { latitude: string | number; longitude: string | number };
  openingHours?: string[];
}

export interface NavigationItem {
  name: string;
  url: string;
}

export interface SeoPluginModules {
  sitemaps?: boolean;
  robots?: boolean;
  redirects?: boolean;
  llmsTxt?: boolean;
  schemaMap?: boolean;
  auditApi?: boolean;
  indexNow?: boolean;
  fuzzyRedirects?: boolean;
  agentManifest?: boolean;
  markdownEndpoint?: boolean;
  embeddedSkillsApi?: boolean;
  dynamicOgCard?: boolean;
}

export type SeoTemplateKey =
  | "post"
  | "page"
  | "product"
  | "category"
  | "tag"
  | "authorArchive"
  | "dateArchive"
  | "archive"
  | "search"
  | "404"
  | "paginated";

export interface SeoSiteVerification {
  google?: string;
  bing?: string;
  yandex?: string;
  pinterest?: string;
}

export interface SeoArchiveNoindex {
  author?: boolean;
  date?: boolean;
  category?: boolean;
  tag?: boolean;
  search?: boolean;
  paginated?: boolean;
}

export interface SeoSitemapOptions {
  includeImages?: boolean;
  excludeCollections?: string[];
  maxUrlsPerFile?: number;
}

export interface SeoPluginOptions {
  siteUrl: string;
  siteName: string;
  defaultTitleTemplate?: string;
  defaultSeparator?: string;
  defaultOgImage?: string;
  defaultDescription?: string;
  titleTemplates?: Partial<Record<SeoTemplateKey, string>>;
  descriptionTemplates?: Partial<Record<SeoTemplateKey, string>>;
  archiveNoindex?: SeoArchiveNoindex;
  twitterSite?: string;
  twitterCreator?: string;
  fbAppId?: string;
  verification?: SeoSiteVerification;
  sitemapOptions?: SeoSitemapOptions;
  llmsTxtDescription?: string;
  breadcrumbLabels?: Record<string, string>;
  breadcrumbRules?: Record<string, unknown>;
  enableLlmsTxt?: boolean;
  enableSitemap?: boolean;
  enableRobots?: boolean;
  blockAiBots?: boolean;
  aiCrawlerPolicy?: "allow-all" | "search-only" | "block-all";
  enableRedirects?: boolean;
  enableIndexNow?: boolean;
  indexnowKey?: string;
  enableSchemaMap?: boolean;
  nlwebEndpoint?: string;
  publishingPrinciples?: string;
  copyrightYear?: number | null;
  licenseUrl?: string;
  blogUrl?: string;
  blogName?: string;
  navigationItems?: NavigationItem[];
  business?: LocalBusinessInfo;
  defaultAuthor?: AuthorProfile;
  defaultSpeakableSelectors?: string[];
  enableGeoOptimization?: boolean;
  enableAeoOptimization?: boolean;
  enableDynamicOgFallback?: boolean;
  enableAgentManifest?: boolean;
  enableMarkdownEndpoint?: boolean;
  modules?: SeoPluginModules;
}

export * from "./types-analysis.js";
export * from "./types-runtime.js";
