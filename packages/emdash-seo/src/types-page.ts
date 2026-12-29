/**
 * Commerce, Merchant Center, and Page Metadata Event Types for @emdash/plugin-seo
 */

import type {
  AuthorProfile,
  BreadcrumbItem,
  FaqItem,
  HowToStep,
} from "./types.js";

export interface ProductShippingDetails {
  shippingRate?: string | number;
  currency?: string;
  shippingDestinationCountry?: string;
  deliveryMinDays?: number;
  deliveryMaxDays?: number;
}

export interface ProductReturnPolicy {
  applicableCountry?: string;
  returnPolicyCategory?: string;
  merchantReturnDays?: number;
  returnMethod?: string;
  returnFees?: string;
}

export type PageMetadataContribution =
  | { kind: "meta"; name: string; content: string }
  | { kind: "property"; property: string; content: string }
  | { kind: "link"; rel: string; href: string; hreflang?: string; key?: string }
  | { kind: "jsonld"; id: string; graph: Record<string, unknown> };

export interface PageMetadataEvent {
  page: {
    url: string;
    path?: string;
    title?: string;
    description?: string;
    image?: string;
    canonical?: string;
    siteName?: string;
    locale?: string;
    kind?: "content" | "index" | "archive" | "custom";
    preview?: boolean;
    breadcrumbs?: BreadcrumbItem[];
    siteUrl?: string;
    seo?: {
      metaTitle?: string;
      metaDescription?: string;
      title?: string;
      description?: string;
      canonical?: string;
      ogDescription?: string;
      ogTitle?: string;
      ogImage?: string;
      ogType?: "website" | "article" | "service" | "product";
      robots?: string;
      noIndex?: boolean;
      noFollow?: boolean;
      noArchive?: boolean;
      noSnippet?: boolean;
      maxSnippet?: number | string;
      noImageIndex?: boolean;
      noTranslate?: boolean;
      maxImagePreview?: "none" | "standard" | "large";
      author?: AuthorProfile | string;
      reviewedBy?: AuthorProfile | string;
      speakableSelectors?: string[];
      howToSteps?: HowToStep[];
      faqs?: FaqItem[];
      breadcrumbs?: BreadcrumbItem[];
      toc?: Array<{ id: string; text: string; level: 2 | 3 }>;
    };
    content?: {
      id: string;
      collection: string;
      slug?: string | null;
      data?: Record<string, unknown>;
      seo?: {
        title?: string | null;
        description?: string | null;
        image?: string | null;
        canonical?: string | null;
        noIndex?: boolean;
      };
    };
    articleMeta?: {
      publishedTime?: string;
      modifiedTime?: string;
      author?: string;
    };
  };
}
