export interface BreadcrumbItem {
  name: string;
  url?: string;
  item?: string;
}

export interface ContentCheck {
  id: string;
  label: string;
  passed: boolean;
  severity: "error" | "warning" | "info";
  message: string;
}

export type SentenceDifficulty = "normal" | "hard" | "very-hard";

export interface SentenceComplexWord {
  word: string;
  syllables: number;
  alternative?: string;
}

export interface SentenceAnalysis {
  text: string;
  startIndex: number;
  endIndex: number;
  wordCount: number;
  syllableCount: number;
  avgSyllablesPerWord: number;
  difficulty: SentenceDifficulty;
  isPassive: boolean;
  passivePhrases?: string[];
  hasTransition: boolean;
  transitionWords?: string[];
  complexWords?: SentenceComplexWord[];
  starterWord?: string;
  consecutiveStarterWarning?: boolean;
}

export interface ConsecutiveSentenceStarter {
  word: string;
  count: number;
  sentenceIndices: number[];
}

export interface ComplexWordMetric {
  word: string;
  count: number;
  syllables: number;
  alternative?: string;
}

export interface DetailedReadabilityReport {
  score: number;
  readingEase: number;
  gradeLevel: number;
  readingEaseLevel: string;
  sentenceCount: number;
  wordCount: number;
  hardSentencesCount: number;
  veryHardSentencesCount: number;
  hardSentencesPercentage: number;
  passiveVoiceCount: number;
  passiveVoicePercentage: number;
  transitionWordsCount: number;
  transitionPercentage: number;
  complexWordsCount: number;
  complexWords: ComplexWordMetric[];
  consecutiveSentenceStarters: ConsecutiveSentenceStarter[];
  longParagraphsCount: number;
  longSectionsCount: number;
  sentences: SentenceAnalysis[];
  issues: string[];
}

export type AltIssueType =
  | "alt_missing"
  | "alt_empty"
  | "alt_filename"
  | "alt_redundant"
  | "alt_length"
  | "alt_kw_stuffing";

export interface ImageAltAuditItem {
  src: string;
  alt: string;
  charCount: number;
  isDecorative: boolean;
  issues: AltIssueType[];
  suggestions: string[];
  status: "good" | "warning" | "critical";
}

export interface AltAuditReport {
  score: number;
  totalImages: number;
  missingAltCount: number;
  emptyAltCount: number;
  decorativeCount: number;
  goodCount: number;
  warningCount: number;
  criticalCount: number;
  images: ImageAltAuditItem[];
  issues: string[];
}

export interface AnalysisReport {
  score: number;
  grade: "Good" | "OK" | "Needs Improvement";
  checks: ContentCheck[];
  metrics: {
    wordCount: number;
    keywordDensity: number;
    keywordMatches: number;
    h1Count: number;
    h2Count: number;
    h3Count: number;
    internalLinkCount: number;
    externalLinkCount: number;
    imageCount: number;
    imagesWithoutAlt: number;
  };
  keywordInTitle: boolean;
  keywordInSlug: boolean;
  keywordInDescription: boolean;
  keywordInFirstParagraph: boolean;
  keywordInSubheadings: boolean;
  hasImagesWithAlt: boolean;
  recommendations: string[];
  eciScore: number;
  detectedEntities: string[];
  topicalGaps: string[];
  readability: {
    score: number;
    level: string;
    fleschReadingEase?: number;
    sentenceCount?: number;
    avgWordsPerSentence?: number;
    hardSentencesCount?: number;
  };
  detailedReadability?: DetailedReadabilityReport;
  altAudit?: AltAuditReport;
}

export interface RedirectRule {
  id?: string;
  pattern?: string;
  from?: string;
  destination?: string;
  to?: string;
  comparison?: "exact" | "prefix" | "regex";
  matchType?: "exact" | "prefix" | "regex";
  statusCode?: 301 | 302 | 307 | 308 | 410 | number;
  status?: "active" | "inactive";
}

export interface LinkGraphEntry {
  id: string;
  sourceCollection: string;
  sourceId: string;
  targetUrl: string;
  targetCollection?: string;
  targetId?: string;
  anchorText?: string;
  isExternal: boolean;
}

export interface AuditSnapshot {
  id: string;
  healthScore: number;
  totalPages: number;
  issuesCritical: number;
  issuesWarning: number;
  issuesNotice: number;
  startedAt: string;
  completedAt?: string;
  report: {
    url: string;
    title: string;
    score: number;
    issues: string[];
  }[];
}
