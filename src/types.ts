export type FileType = 'PDF' | 'DOCX' | 'TXT' | 'JPG' | 'PNG';

export type NavSection =
  | 'dashboard'
  | 'upload'
  | 'intelligence'
  | 'library'
  | 'timeline'
  | 'contradictions'
  | 'ask'
  | 'report'
  | 'about';

export type EntityCategory =
  | 'person'
  | 'organization'
  | 'location'
  | 'date'
  | 'object'
  | 'identifier'
  | 'event';

export interface ExtractedEntity {
  category: EntityCategory;
  value: string;
  pageRef: string;
}

export type EvidenceClassification =
  | 'stated_fact'
  | 'witness_statement'
  | 'ai_inference'
  | 'unverified_info';

export interface ClassifiedEvidenceItem {
  classification: EvidenceClassification;
  statement: string;
  sourceFilename: string;
  pageRef: string;
  supportingQuote: string;
  reasoning?: string;
}

export interface SummaryDetails {
  mainSubject: string;
  keyFindings: string[];
  preservedDates: string[];
  preservedLocations: string[];
}

export interface ExtractedDocumentEvent {
  description: string;
  date: string;
  time: string;
  location: string;
  sourceFilename: string;
  pageRef: string;
  supportingText: string;
  isoSortKey?: string;
  dateCertainty?: 'exact' | 'approximate' | 'uncertain';
}

export interface ExtractedFact {
  statement: string;
  pageRef: string;
  sourceQuote: string;
  classification?: EvidenceClassification;
  sourceFilename?: string;
}

export interface AiInterpretation {
  observation: string;
  reasoning: string;
  confidence: 'high' | 'moderate' | 'tentative';
}

export interface EvidenceDocument {
  id: string;
  evidenceId: string;
  filename: string;
  fileType: FileType;
  sizeBytes: number;
  sourceLabel: string;
  caseName: string;
  isDemo: boolean;
  status: 'processing' | 'processed' | 'error';
  pageCount: number;
  extractedText: string;
  summary: string;
  summaryDetails?: SummaryDetails;
  entities: ExtractedEntity[];
  facts: ExtractedFact[];
  interpretations: AiInterpretation[];
  classifiedEvidence?: ClassifiedEvidenceItem[];
  extractedEvents?: ExtractedDocumentEvent[];
  aiEnriched?: boolean;
  aiStatusNote?: string;
  imagePreviewUrl: string;
  originalObjectUrl?: string;
  extractionMethod?: string;
  createdAt: string;
  updatedAt: string;
}

export type TimelineEventCategory =
  | 'delivery_arrival'
  | 'witness_report'
  | 'security_log'
  | 'transit_movement'
  | 'site_condition'
  | 'investigation_note';

export type TimelineClaimType = 'document_content' | 'ai_interpretation';

export interface TimelineEvent {
  id: string;
  documentId: string;
  evidenceId: string;
  sourceFilename: string;
  pageRef: string;
  dateRaw: string;
  time?: string;
  location?: string;
  category?: TimelineEventCategory;
  claimType?: TimelineClaimType;
  isoSortKey: string;
  dateCertainty: 'exact' | 'approximate' | 'uncertain';
  title: string;
  description: string;
  claimQuote: string;
  isDemo: boolean;
  createdAt: string;
}

export type ContradictionCategory =
  | 'direct_contradiction'
  | 'possible_inconsistency'
  | 'missing_information'
  | 'unverified_claim';

export type InconsistencyType =
  | 'conflicting_dates'
  | 'conflicting_times'
  | 'conflicting_locations'
  | 'conflicting_identities'
  | 'conflicting_sequence'
  | 'inconsistent_numbers'
  | 'missing_detail'
  | 'uncorroborated_claim';

export type ConfidenceLevel = 'high' | 'moderate' | 'low';

export type VerificationStatus =
  | 'under_review'
  | 'verified'
  | 'dismissed'
  | 'requires_more_evidence'
  | 'unreviewed'
  | 'confirmed_conflict'
  | 'false_positive'
  | 'needs_followup';

export interface SourceClaimItem {
  evidenceId: string;
  sourceFilename: string;
  pageRef: string;
  originalStatement: string;
  extractedValue?: string;
}

export interface ContradictionFinding {
  id: string;
  findingId?: string;
  category: ContradictionCategory;
  inconsistencyType?: InconsistencyType;
  confidenceLevel?: ConfidenceLevel;
  title: string;
  subjectEvent?: string;
  claims?: SourceClaimItem[];
  claimAText: string;
  claimASource: string;
  claimAPage: string;
  claimBText: string;
  claimBSource: string;
  claimBPage: string;
  explanation: string;
  requiresHumanVerification?: boolean;
  verificationStatus: VerificationStatus;
  humanNotes: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface CitationItem {
  filename: string;
  evidenceId: string;
  pageRef: string;
  excerpt: string;
}

export interface GroundedSourceClaim {
  claim: string;
  filename: string;
  evidenceId: string;
  pageRef: string;
  excerpt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: CitationItem[];
  sourceClaims?: GroundedSourceClaim[];
  aiInterpretation?: string;
  retrievedPassagesCount?: number;
  retrievalMode?: 'hybrid' | 'keyword';
  insufficientEvidence: boolean;
  createdAt: string;
}

export interface StructuredReport {
  id: string;
  title: string;
  caseName: string;
  generatedAt: string;
  executiveSummary: string;
  methodologyNote: string;
  keyFindings: Array<{
    finding: string;
    citations: string;
    distinction: 'verified_fact' | 'ai_synthesis';
  }>;
  timelineOverview: Array<{
    dateRaw: string;
    certainty: string;
    event: string;
    source: string;
  }>;
  unresolvedInconsistencies: Array<{
    title: string;
    category: string;
    verificationStatus: string;
    summary: string;
    sources: string;
  }>;
  sourceReferences: Array<{
    evidenceId: string;
    filename: string;
    fileType: string;
    sourceLabel: string;
    pageCount: number;
    isDemo: boolean;
  }>;
  recommendedNextSteps: string[];
}

export interface SearchPassageMatch {
  documentId: string;
  evidenceId: string;
  filename: string;
  fileType: string;
  sourceLabel: string;
  pageRef: string;
  excerpt: string;
  matchType: 'keyword' | 'semantic' | 'hybrid';
  score: number;
}
