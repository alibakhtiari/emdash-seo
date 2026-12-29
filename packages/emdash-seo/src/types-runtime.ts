import type {
  EntrySeoMetadata,
  FaqItem,
  RedirectRule,
  SeoPluginOptions,
} from "./types.js";
import type { BreadcrumbItem } from "./types-analysis.js";
import type { TocItem } from "./engine/toc-extractor.js";
import type { AlternateLink } from "./engine/hreflang.js";

export type UnknownRecord = Record<string, unknown>;

export interface SeoKvStore {
  get(key: string): Promise<unknown>;
  set(key: string, val: unknown): Promise<unknown>;
  delete?(key: string): Promise<unknown>;
  list?(
    prefix?: string | { prefix?: string },
  ): Promise<
    | Array<{ key: string; value: unknown }>
    | { keys?: Array<string | { name?: string; key?: string }> }
  >;
}

export interface SeoSettingsStore {
  get?(key: string): Promise<unknown>;
  set?(key: string, val: unknown): Promise<unknown>;
  list?(): Promise<Array<{ key: string; value: unknown }>>;
}

export interface SeoContentListResult {
  items?: SeoContentEntry[];
  cursor?: string;
  nextCursor?: string | null;
  hasMore?: boolean;
}

export interface SeoContentStore {
  get?(
    collection: string,
    id: string,
  ): Promise<SeoContentEntry | null | undefined>;
  list?(
    collection: string,
    opts?: {
      limit?: number;
      cursor?: string;
      offset?: number;
      where?: UnknownRecord;
    },
  ): Promise<SeoContentListResult | null | undefined>;
  update?(
    collection: string,
    id: string,
    patch: { data?: UnknownRecord; seo?: UnknownRecord },
  ): Promise<SeoContentEntry>;
  getPublicUrl?(collection: string, id: string): Promise<string | null>;
  getTranslations?(
    collection: string,
    id: string,
  ): Promise<{ translations?: Array<Record<string, unknown>> } | null>;
  collections?: Array<{
    slug: string;
    label?: string;
    urlPattern?: string;
    hasSeo?: boolean;
  }>;
}

export interface SeoHostRedirects {
  list?(
    opts?: UnknownRecord,
  ): Promise<
    | RedirectRule[]
    | { items?: UnknownRecord[]; cursor?: string; hasMore?: boolean }
  >;
  get?(id: string): Promise<UnknownRecord | null | undefined>;
  create?(input: UnknownRecord): Promise<UnknownRecord>;
  update?(id: string, input: UnknownRecord): Promise<UnknownRecord>;
  delete?(id: string, opts?: UnknownRecord): Promise<unknown>;
  get404s?(): Promise<UnknownRecord[]>;
}

export interface SeoContentEntry {
  id?: string;
  _id?: string;
  slug?: string;
  collection?: string;
  status?: string;
  title?: string;
  content?: unknown;
  contentHtml?: string;
  excerpt?: string;
  description?: string;
  locale?: string;
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
  publishedTime?: string;
  modifiedTime?: string;
  author?: string | { name?: string; [k: string]: unknown };
  reviewed_by?: string | { name?: string; [k: string]: unknown };
  category?: string;
  canonicalUrl?: string;
  url?: string;
  type?: string;
  image?: string;
  featured_image?: string;
  metaTitle?: string;
  metaDescription?: string;
  focusKeywords?: string[];
  noIndex?: boolean;
  schemaType?: string;
  cornerstone?: boolean;
  meta?: UnknownRecord & {
    _rankmath?: UnknownRecord;
    _yoast?: UnknownRecord;
    _tsf?: UnknownRecord;
  };
  seo?: Partial<EntrySeoMetadata> &
    UnknownRecord & {
      title?: string | null;
      description?: string | null;
      image?: string | null;
      canonical?: string | null;
      noIndex?: boolean;
    };
  toc?: TocItem[];
  faqs?: FaqItem[];
  breadcrumbs?: BreadcrumbItem[];
  alternateLinks?: AlternateLink[];
  customGraphNodes?: UnknownRecord[];
  data?: UnknownRecord & {
    title?: string;
    name?: string;
    slug?: string;
    collection?: string;
    status?: string;
    content?: unknown;
    excerpt?: string;
    description?: string;
    locale?: string;
    createdAt?: string;
    updatedAt?: string;
    publishedTime?: string;
    modifiedTime?: string;
    author?: string | { name?: string; [k: string]: unknown };
    reviewed_by?: string | { name?: string; [k: string]: unknown };
    category?: string;
    canonicalUrl?: string;
    url?: string;
    type?: string;
    image?: string;
    featured_image?: string;
    focus_keyword?: string;
    schema_type?: string;
    cornerstone?: boolean;
    noIndex?: boolean;
    product_sku?: string;
    product_gtin?: string;
    product_mpn?: string;
    product_brand?: string;
    product_price?: string | number;
    product_price_currency?: string;
    product_price_valid_until?: string;
    product_condition?: string;
    product_availability?: string;
    rawMeta?: UnknownRecord;
    meta?: UnknownRecord & {
      _rankmath?: UnknownRecord;
      _yoast?: UnknownRecord;
      _tsf?: UnknownRecord;
    };
    seo?: Partial<EntrySeoMetadata> &
    UnknownRecord & {
      title?: string | null;
      description?: string | null;
      image?: string | null;
      canonical?: string | null;
      noIndex?: boolean;
    };
    toc?: TocItem[];
    faqs?: FaqItem[];
    breadcrumbs?: BreadcrumbItem[];
    alternateLinks?: AlternateLink[];
    customGraphNodes?: UnknownRecord[];
  };
  [k: string]: unknown;
}

export interface SeoPluginContext {
  kv?: SeoKvStore;
  settings?: SeoSettingsStore;
  content?: SeoContentStore;
  redirects?: RedirectRule[] | SeoHostRedirects;
  collections?: Array<{ slug: string; label?: string; urlPattern?: string }>;
  entries?: SeoContentEntry[];
  notFoundLog?: Array<{
    path: string;
    count: number;
    lastSeen: string;
    topReferrer: string | null;
  }>;
  currentEntry?: SeoContentEntry | null;
  candidates?: Array<{
    id: string;
    collection: string;
    title: string;
    slug: string;
    focusKeywords: string[];
  }>;
  allowCreate?: boolean;
  request?: Request;
  req?: Request;
  params?: Record<string, string | undefined>;
  input?: UnknownRecord;
  method?: string;
  collection?: string;
  user?: {
    id?: string;
    role?: string | number | null;
    [k: string]: unknown;
  } | null;
  actor?: {
    id?: string;
    role?: string | number | null;
    [k: string]: unknown;
  } | null;
  role?: string | number | null;
  auth?: { role?: string | number | null; [k: string]: unknown } | null;
  http?: {
    fetch: typeof fetch;
  };
  schema?: {
    listCollections?: () => Promise<
      Array<{
        slug: string;
        label?: string;
        urlPattern?: string;
        hasSeo?: boolean;
      }>
    >;
    getCollection?: (slug: string) => Promise<{
      slug: string;
      label?: string;
      urlPattern?: string;
      hasSeo?: boolean;
    } | null>;
  };
  site?: {
    url?: string;
    name?: string;
    trailingSlash?: "always" | "never" | "ignore";
    [k: string]: unknown;
  };
  url?: (path: string) => string;
  log?: {
    info?: (msg: string, meta?: UnknownRecord) => void;
    warn?: (msg: string, meta?: UnknownRecord) => void;
    error?: (msg: string, meta?: UnknownRecord) => void;
  };
  env?: {
    AI?: { run: (model: string, input: UnknownRecord) => Promise<unknown> };
    [k: string]: unknown;
  };
  embedTexts?: (texts: string[]) => Promise<number[][]>;
  email?: {
    send?: (msg: UnknownRecord) => Promise<unknown>;
  };
  cron?: {
    list?: () => Promise<Array<{ name?: string; [k: string]: unknown }>>;
    register?: (task: UnknownRecord) => Promise<unknown>;
    schedule?: (
      name: string,
      opts: { schedule: string; data?: UnknownRecord },
    ) => Promise<unknown>;
    cancel?: (name: string) => Promise<unknown>;
  };
  scheduler?: {
    register?: (task: UnknownRecord) => Promise<unknown>;
    schedule?: (task: UnknownRecord) => Promise<unknown>;
  };
  db?: {
    batch?: (stmts: unknown[]) => Promise<unknown>;
    prepare?: (sql: string) => {
      run?: () => Promise<unknown>;
      [k: string]: unknown;
    };
    exec?: (sql: string) => Promise<unknown>;
  };
  [k: string]: unknown;
}

export interface SeoHookEvent {
  id?: string;
  collection?: string;
  slug?: string;
  page?: import("./types.js").PageMetadataEvent["page"];
  content?: SeoContentEntry;
  entry?: SeoContentEntry;
  media?: UnknownRecord;
  name?: string;
  task?: string;
  status?: string;
  previousStatus?: string;
  deleteData?: boolean;
  data?: UnknownRecord;
  [k: string]: unknown;
}

export type SeoRouteHandler = {
  (ctx: SeoPluginContext): Promise<unknown>;
  handler: (ctx: SeoPluginContext) => Promise<unknown>;
  public: boolean;
  permission?: string;
  response?: "raw" | "json";
  cacheControl?: string;
  methods?: Array<"GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE">;
};

export type SeoCronHandler = (
  event: SeoHookEvent,
  ctx: SeoPluginContext,
  options: SeoPluginOptions,
) => Promise<void>;

export interface SchemaNode {
  "@type"?: string | string[];
  "@id"?: string;
  name?: string;
  url?: string;
  step?: SchemaNode[];
  isPartOf?: SchemaNode;
  author?: SchemaNode;
  reviewedBy?: SchemaNode;
  speakable?: SchemaNode;
  worksFor?: SchemaNode;
  offers?: SchemaNode;
  aggregateRating?: SchemaNode;
  department?: SchemaNode[];
  mainEntity?: SchemaNode[];
  itemListElement?: SchemaNode[];
  [k: string]: unknown;
}

export interface SchemaGraphResult {
  "@context": string;
  "@graph": SchemaNode[];
  [k: string]: unknown;
}

export type ProcessedSeoContent = SeoContentEntry & {
  data: NonNullable<SeoContentEntry["data"]> & {
    seo: EntrySeoMetadata & Record<string, unknown>;
  };
};
