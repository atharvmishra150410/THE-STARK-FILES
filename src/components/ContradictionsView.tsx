import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  SearchCheck,
  Loader2,
  CheckCircle2,
  HelpCircle,
  XCircle,
  ShieldAlert,
  ArrowLeftRight,
  ExternalLink,
  Clock3,
  Layers,
  Eye,
  Calendar,
  MapPin,
  Users,
  GitCompareArrows,
  Hash,
  FileQuestion,
  AlertCircle,
} from 'lucide-react';
import type {
  ConfidenceLevel,
  ContradictionCategory,
  ContradictionFinding,
  EvidenceDocument,
  FileType,
  InconsistencyType,
  SourceClaimItem,
  VerificationStatus,
} from '../types';
import { FileTypeEmblem } from './FileTypeEmblem';

interface ContradictionsViewProps {
  documents: EvidenceDocument[];
  contradictions: ContradictionFinding[];
  analyzing: boolean;
  errorMessage: string | null;
  onRunScan: () => Promise<void>;
  onVerifyContradiction: (
    id: string,
    status: VerificationStatus,
    notes: string
  ) => Promise<void>;
  onInspectDocumentByFilename: (filename: string, pageRef?: string) => void;
}

type CanonicalVerificationStatus =
  | 'under_review'
  | 'verified'
  | 'dismissed'
  | 'requires_more_evidence';

const CATEGORY_LABELS: Record<ContradictionCategory, string> = {
  direct_contradiction: 'Direct Contradiction',
  possible_inconsistency: 'Possible Inconsistency',
  missing_information: 'Missing Information',
  unverified_claim: 'Unverified Claim',
};

const CATEGORY_DESCRIPTIONS: Record<ContradictionCategory, string> = {
  direct_contradiction: 'Mutually exclusive claims about the same event across sources',
  possible_inconsistency: 'Divergent details or timing on the same event requiring verification',
  missing_information: 'Referenced record or detail absent from corroborating files',
  unverified_claim: 'Single-source assertion lacking independent corroboration',
};

const INCONSISTENCY_TYPE_LABELS: Record<InconsistencyType, string> = {
  conflicting_dates: 'Conflicting Dates',
  conflicting_times: 'Conflicting Times',
  conflicting_locations: 'Conflicting Locations',
  conflicting_identities: 'Conflicting Identities / Descriptions',
  conflicting_sequence: 'Conflicting Event Sequence',
  inconsistent_numbers: 'Inconsistent Numerical Info',
  missing_detail: 'Missing Detail',
  uncorroborated_claim: 'Uncorroborated Claim',
};

const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  high: 'High Confidence',
  moderate: 'Moderate Confidence',
  low: 'Low Confidence',
};

const VERIFICATION_LABELS: Record<CanonicalVerificationStatus, string> = {
  under_review: 'Under Review',
  verified: 'Verified',
  dismissed: 'Dismissed',
  requires_more_evidence: 'Requires More Evidence',
};

function normalizeStatus(status?: VerificationStatus): CanonicalVerificationStatus {
  switch (status) {
    case 'verified':
    case 'confirmed_conflict':
      return 'verified';
    case 'dismissed':
    case 'false_positive':
      return 'dismissed';
    case 'requires_more_evidence':
    case 'needs_followup':
      return 'requires_more_evidence';
    case 'under_review':
    case 'unreviewed':
    default:
      return 'under_review';
  }
}

function getNormalizedClaims(finding: ContradictionFinding): SourceClaimItem[] {
  if (finding.claims && finding.claims.length > 0) {
    return finding.claims;
  }
  return [
    {
      evidenceId: '',
      sourceFilename: finding.claimASource,
      pageRef: finding.claimAPage,
      originalStatement: finding.claimAText,
    },
    {
      evidenceId: '',
      sourceFilename: finding.claimBSource,
      pageRef: finding.claimBPage,
      originalStatement: finding.claimBText,
    },
  ];
}

function inferFileType(filename: string, docsByFilename: Map<string, EvidenceDocument>): FileType {
  const matched = docsByFilename.get(filename.trim().toLowerCase());
  if (matched) return matched.fileType;
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'DOCX';
  if (lower.endsWith('.png')) return 'PNG';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'JPG';
  return 'TXT';
}

function renderInconsistencyIcon(type?: InconsistencyType) {
  switch (type) {
    case 'conflicting_dates':
      return <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'conflicting_times':
      return <Clock3 className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'conflicting_locations':
      return <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'conflicting_identities':
      return <Users className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'conflicting_sequence':
      return <GitCompareArrows className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'inconsistent_numbers':
      return <Hash className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'missing_detail':
      return <FileQuestion className="w-3.5 h-3.5" strokeWidth={1.75} />;
    case 'uncorroborated_claim':
      return <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.75} />;
    default:
      return <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />;
  }
}

/**
 * Safely renders a verbatim source statement with an inline warm highlight around
 * the extracted conflicting value (using React elements only — no raw HTML injection).
 */
function HighlightedStatement({
  text,
  highlight,
  compact = false,
}: {
  text: string;
  highlight?: string;
  compact?: boolean;
}) {
  const cleanText = text || '';
  const cleanTarget = (highlight || '').trim();

  if (!cleanTarget || cleanTarget.length < 2) {
    return <span>{cleanText}</span>;
  }

  const lowerText = cleanText.toLowerCase();
  const lowerTarget = cleanTarget.toLowerCase();
  const matchIdx = lowerText.indexOf(lowerTarget);

  if (matchIdx === -1) {
    // Fallback: try highlighting a concrete time, date, or numeric expression inside the quote
    const timeMatch = cleanText.match(/\b(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|am|pm)?)\b/);
    if (timeMatch && timeMatch.index !== undefined) {
      const start = timeMatch.index;
      const end = start + timeMatch[0].length;
      return (
        <>
          {cleanText.slice(0, start)}
          <mark
            className={`bg-[#F1E3C3] text-[#302D2A] rounded px-1 py-0.5 font-medium ${
              compact ? '' : 'border border-[#DFC690]/70'
            }`}
          >
            {cleanText.slice(start, end)}
          </mark>
          {cleanText.slice(end)}
        </>
      );
    }
    return <span>{cleanText}</span>;
  }

  const before = cleanText.slice(0, matchIdx);
  const match = cleanText.slice(matchIdx, matchIdx + cleanTarget.length);
  const after = cleanText.slice(matchIdx + cleanTarget.length);

  return (
    <>
      {before}
      <mark
        className={`bg-[#F1E3C3] text-[#302D2A] rounded px-1 py-0.5 font-medium ${
          compact ? '' : 'border border-[#DFC690]/70'
        }`}
      >
        {match}
      </mark>
      {after}
    </>
  );
}

function getRowBadgeStyle(finding: ContradictionFinding): { label: string; dot: string; bg: string } {
  const status = normalizeStatus(finding.verificationStatus);
  if (status === 'dismissed') {
    return {
      label: 'Dismissed',
      dot: 'bg-[#766B60]',
      bg: 'bg-[#F0E8DA] text-[#302D2A] border-[#E8DFD2]',
    };
  }
  if (status === 'verified') {
    return {
      label: 'Verified',
      dot: 'bg-[#711F22]',
      bg: 'bg-[#F9F4EA] text-[#302D2A] border-[#E7D9C3]',
    };
  }
  if (
    finding.category === 'direct_contradiction' ||
    finding.category === 'possible_inconsistency'
  ) {
    return {
      label: finding.category === 'direct_contradiction' ? 'Conflict' : 'Inconsistency',
      dot: 'bg-[#C69A4A]',
      bg: 'bg-[#FBF6EC] text-[#302D2A] border-[#E7D9C3]',
    };
  }
  return {
    label: finding.category === 'missing_information' ? 'Missing Info' : 'Unverified',
    dot: 'bg-[#9F2929]',
    bg: 'bg-[#F9EFEF] text-[#302D2A] border-[#E7CECE]',
  };
}

export function ContradictionsView({
  documents,
  contradictions,
  analyzing,
  errorMessage,
  onRunScan,
  onVerifyContradiction,
  onInspectDocumentByFilename,
}: ContradictionsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ContradictionCategory>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | InconsistencyType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CanonicalVerificationStatus>('all');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const docsByFilename = useMemo(() => {
    const map = new Map<string, EvidenceDocument>();
    for (const d of documents) {
      map.set(d.filename.trim().toLowerCase(), d);
    }
    return map;
  }, [documents]);

  const countsByCategory: Record<ContradictionCategory, number> = {
    direct_contradiction: contradictions.filter((c) => c.category === 'direct_contradiction').length,
    possible_inconsistency: contradictions.filter((c) => c.category === 'possible_inconsistency')
      .length,
    missing_information: contradictions.filter((c) => c.category === 'missing_information').length,
    unverified_claim: contradictions.filter((c) => c.category === 'unverified_claim').length,
  };

  const conflictingDetectedCount =
    countsByCategory.direct_contradiction + countsByCategory.possible_inconsistency;
  const needsAttentionCount = contradictions.filter((c) => {
    const s = normalizeStatus(c.verificationStatus);
    return s === 'under_review' || s === 'requires_more_evidence';
  }).length;
  const reviewedCount = contradictions.filter((c) => {
    const s = normalizeStatus(c.verificationStatus);
    return s === 'verified' || s === 'dismissed';
  }).length;

  const filtered = contradictions.filter((c) => {
    const matchesCat = categoryFilter === 'all' ? true : c.category === categoryFilter;
    const matchesType =
      typeFilter === 'all' ? true : (c.inconsistencyType || 'conflicting_identities') === typeFilter;
    const matchesStatus =
      statusFilter === 'all' ? true : normalizeStatus(c.verificationStatus) === statusFilter;
    return matchesCat && matchesType && matchesStatus;
  });

  const handleStatusChange = async (
    finding: ContradictionFinding,
    status: CanonicalVerificationStatus
  ) => {
    setSavingId(finding.id);
    try {
      const notes =
        draftNotes[finding.id] !== undefined ? draftNotes[finding.id] : finding.humanNotes;
      await onVerifyContradiction(finding.id, status, notes);
    } finally {
      setSavingId(null);
    }
  };

  const scrollToCard = (findingId: string) => {
    setActiveCardId(findingId);
    const el = document.getElementById(`finding-card-${findingId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.setTimeout(() => {
      setActiveCardId((prev) => (prev === findingId ? null : prev));
    }, 2200);
  };

  return (
    <div className="space-y-6">
      {/* Header & Scan Action */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#711F22] mb-1.5">
            Phase 3 · Cross-Document Claim Verification
          </p>
          <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
            Contradiction Detector
          </h1>
          <p className="text-sm text-[#766B60] mt-1 leading-relaxed">
            Compares dates, times, locations, identities, event sequences, and numerical details on matching events across uploaded records while preserving original statements neutrally for human review.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRunScan()}
          disabled={analyzing || documents.length < 2}
          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 shadow-[0_1px_2px_rgba(48,45,42,0.08)]"
        >
          {analyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Comparing {documents.length} Sources...
            </>
          ) : (
            <>
              <SearchCheck className="w-4 h-4" />
              Run Cross-Document Scan
            </>
          )}
        </button>
      </div>

      {/* Top Comparison Status Bar (Inspired by Clean Conflict Ledger Design) */}
      <section
        aria-label="Contradiction summary bar"
        className="bg-white border border-[#E8DFD2] rounded-2xl shadow-[0_1px_3px_rgba(48,45,42,0.04)] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E8DFD2] bg-[#FCF9F4] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#711F22]/45 text-xs font-medium text-[#302D2A] shadow-[0_1px_2px_rgba(48,45,42,0.04)]">
              <span className="w-2 h-2 rounded-full bg-[#C69A4A]" aria-hidden="true" />
              <span>Conflicting Content Detected</span>
              <span className="font-mono font-semibold text-[#302D2A] tabular-nums ml-0.5">
                {conflictingDetectedCount}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#766B60]">
              <span className="w-2 h-2 rounded-full bg-[#9F2929]" aria-hidden="true" />
              <span>Needs Attention</span>
              <span className="font-mono font-semibold text-[#302D2A] tabular-nums">
                {needsAttentionCount}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#766B60]">
              <span className="w-2 h-2 rounded-full bg-[#711F22]" aria-hidden="true" />
              <span>Reviewed</span>
              <span className="font-mono font-semibold text-[#302D2A] tabular-nums">
                {reviewedCount}
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-4 text-[11px] font-mono text-[#766B60] tabular-nums">
            <span>Direct: {countsByCategory.direct_contradiction}</span>
            <span>Possible: {countsByCategory.possible_inconsistency}</span>
            <span>Missing: {countsByCategory.missing_information}</span>
            <span>Unverified: {countsByCategory.unverified_claim}</span>
          </div>
        </div>

        {/* Crisp Document A vs Document B Comparison Rows */}
        {!analyzing && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E8DFD2] bg-white text-[11px] font-semibold tracking-wider text-[#766B60] uppercase">
                  <th className="py-2.5 pl-5 pr-3 w-[104px]">Finding ID</th>
                  <th className="py-2.5 px-3">Document A</th>
                  <th className="py-2.5 px-3">Document B</th>
                  <th className="py-2.5 pl-3 pr-5 text-right w-[148px]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2]">
                {filtered.map((finding, idx) => {
                  const claims = getNormalizedClaims(finding);
                  const claimA = claims[0];
                  const claimB = claims[1];
                  const badge = getRowBadgeStyle(finding);
                  const displayId = finding.findingId || `FND-${String(idx + 1).padStart(3, '0')}`;
                  const extraSources = Math.max(0, claims.length - 2);

                  return (
                    <tr
                      key={`ledger-${finding.id}`}
                      onClick={() => scrollToCard(finding.id)}
                      className="bg-white hover:bg-[#F7F2E9]/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 pl-5 pr-3 align-top">
                        <span className="font-mono text-xs font-semibold text-[#302D2A] tabular-nums">
                          {displayId}
                        </span>
                        {finding.inconsistencyType && (
                          <p className="text-[11px] text-[#766B60] mt-1 leading-tight">
                            {INCONSISTENCY_TYPE_LABELS[finding.inconsistencyType]}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <div className="flex items-start gap-2.5 max-w-[360px]">
                          <FileTypeEmblem
                            fileType={inferFileType(claimA.sourceFilename, docsByFilename)}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#302D2A] truncate group-hover:text-[#711F22] transition-colors">
                              {claimA.sourceFilename}
                              <span className="font-mono font-normal text-[#766B60] ml-1.5">
                                {claimA.pageRef}
                              </span>
                            </p>
                            <p className="text-xs text-[#766B60] mt-1 line-clamp-2 leading-relaxed">
                              <HighlightedStatement
                                text={claimA.originalStatement}
                                highlight={claimA.extractedValue}
                                compact
                              />
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        {claimB ? (
                          <div className="flex items-start gap-2.5 max-w-[360px]">
                            <FileTypeEmblem
                              fileType={inferFileType(claimB.sourceFilename, docsByFilename)}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#302D2A] truncate group-hover:text-[#711F22] transition-colors">
                                {claimB.sourceFilename}
                                <span className="font-mono font-normal text-[#766B60] ml-1.5">
                                  {claimB.pageRef}
                                </span>
                                {extraSources > 0 && (
                                  <span className="ml-1.5 text-[11px] font-medium text-[#C69A4A]">
                                    +{extraSources} more
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#766B60] mt-1 line-clamp-2 leading-relaxed">
                                <HighlightedStatement
                                  text={claimB.originalStatement}
                                  highlight={claimB.extractedValue}
                                  compact
                                />
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-[#766B60] italic max-w-[300px] pt-1">
                            No corroborating statement found across remaining files.
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${badge.bg}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Neutrality & Anti-False-Positive Notice */}
      <div className="bg-[#F0E8DA]/75 border border-[#E8DFD2] rounded-2xl px-5 py-3.5 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-[#C69A4A] shrink-0 mt-0.5" strokeWidth={1.75} />
        <p className="text-xs text-[#302D2A] leading-relaxed">
          <strong className="font-semibold">Same-Event Logic & Neutrality:</strong>{' '}
          Different dates or numbers are only flagged when passages refer to the same event, subject, and context. Original statements remain verbatim, and the system never decides which source or witness is correct — human verification is required.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="bg-[#C69A4A]/10 border border-[#C69A4A]/40 rounded-2xl px-5 py-3.5 text-sm text-[#302D2A]"
        >
          {errorMessage}
        </div>
      )}

      {/* Category, Disagreement Dimension & Verification Status Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `All (${contradictions.length})`],
              ['direct_contradiction', `Direct (${countsByCategory.direct_contradiction})`],
              ['possible_inconsistency', `Possible (${countsByCategory.possible_inconsistency})`],
              ['missing_information', `Missing (${countsByCategory.missing_information})`],
              ['unverified_claim', `Unverified (${countsByCategory.unverified_claim})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === key
                  ? 'bg-[#711F22] text-white'
                  : 'bg-white border border-[#E8DFD2] text-[#766B60] hover:text-[#302D2A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by disagreement dimension"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | InconsistencyType)}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929] cursor-pointer"
          >
            <option value="all">All Disagreement Types</option>
            <option value="conflicting_dates">Conflicting Dates</option>
            <option value="conflicting_times">Conflicting Times</option>
            <option value="conflicting_locations">Conflicting Locations</option>
            <option value="conflicting_identities">Conflicting Identities / Descriptions</option>
            <option value="conflicting_sequence">Conflicting Event Sequence</option>
            <option value="inconsistent_numbers">Inconsistent Numerical Info</option>
            <option value="missing_detail">Missing Detail</option>
            <option value="uncorroborated_claim">Uncorroborated Claim</option>
          </select>

          <select
            aria-label="Filter by investigator verification status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | CanonicalVerificationStatus)
            }
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929] cursor-pointer"
          >
            <option value="all">All Verification Statuses</option>
            <option value="under_review">Under Review</option>
            <option value="verified">Verified</option>
            <option value="requires_more_evidence">Requires More Evidence</option>
            <option value="dismissed">Dismissed</option>
          </select>
        </div>
      </div>

      {/* Loading Skeleton During Scan */}
      {analyzing ? (
        <div className="space-y-5">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white border border-[#E8DFD2] rounded-2xl p-6 space-y-4 animate-pulse"
            >
              <div className="h-4 w-56 bg-[#F0E8DA] rounded" />
              <div className="h-5 w-3/4 bg-[#F0E8DA] rounded" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-32 bg-[#F7F2E9] rounded-xl" />
                <div className="h-32 bg-[#F7F2E9] rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : documents.length < 2 && contradictions.length === 0 ? (
        <div className="bg-white border border-[#E8DFD2] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
          <div className="w-12 h-12 rounded-2xl bg-[#FBF6EC] border border-[#E8DFD2] flex items-center justify-center mx-auto mb-4 text-[#C69A4A]">
            <AlertTriangle className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
            Two or More Evidence Documents Required
          </h2>
          <p className="text-sm text-[#766B60] mt-1.5 max-w-md mx-auto leading-relaxed">
            Upload at least two documents or load the fictional Project Nightfall case on the Dashboard to run a cross-document contradiction scan.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E8DFD2] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
          <p className="font-display-tight text-lg font-semibold text-[#302D2A]">
            No matching findings
          </p>
          <p className="text-xs text-[#766B60] mt-1.5">
            Run a cross-document scan or adjust the category, disagreement type, or status filters above.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((finding, idx) => {
            const noteVal =
              draftNotes[finding.id] !== undefined
                ? draftNotes[finding.id]
                : finding.humanNotes;
            const claims = getNormalizedClaims(finding);
            const isBinaryLayout = claims.length === 2;
            const isThreeColLayout = claims.length === 3;
            const canonicalStatus = normalizeStatus(finding.verificationStatus);
            const displayId = finding.findingId || `FND-${String(idx + 1).padStart(3, '0')}`;
            const confidence: ConfidenceLevel =
              finding.confidenceLevel ||
              (finding.category === 'direct_contradiction'
                ? 'high'
                : finding.category === 'possible_inconsistency'
                  ? 'moderate'
                  : 'low');
            const isHighlighted = activeCardId === finding.id;

            return (
              <article
                id={`finding-card-${finding.id}`}
                key={finding.id}
                className={`bg-white rounded-2xl p-6 sm:p-7 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-5 transition-all scroll-mt-24 ${
                  isHighlighted
                    ? 'border-2 border-[#711F22] ring-4 ring-[#711F22]/10'
                    : 'border border-[#E8DFD2]'
                }`}
              >
                {/* Detailed Finding Header */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-4 border-b border-[#E8DFD2]">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#302D2A] bg-[#F7F2E9] border border-[#E8DFD2] rounded-md px-2 py-0.5 tabular-nums">
                        {displayId}
                      </span>
                      <span
                        className={`font-semibold ${
                          finding.category === 'direct_contradiction' ||
                          finding.category === 'possible_inconsistency'
                            ? 'text-[#C69A4A]'
                            : 'text-[#711F22]'
                        }`}
                      >
                        {CATEGORY_LABELS[finding.category]}
                      </span>
                      {finding.inconsistencyType && (
                        <>
                          <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                          <span className="inline-flex items-center gap-1 text-[#302D2A] font-medium">
                            {renderInconsistencyIcon(finding.inconsistencyType)}
                            {INCONSISTENCY_TYPE_LABELS[finding.inconsistencyType]}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                      <span
                        className={`font-medium ${
                          confidence === 'high'
                            ? 'text-[#711F22]'
                            : confidence === 'moderate'
                              ? 'text-[#C69A4A]'
                              : 'text-[#766B60]'
                        }`}
                      >
                        {CONFIDENCE_LABELS[confidence]}
                      </span>
                      {finding.isDemo && (
                        <>
                          <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                          <span className="text-[#C69A4A] font-medium">
                            Sample Demo
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display-tight text-lg sm:text-xl font-semibold text-[#302D2A]">
                      {finding.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#766B60]">
                      {finding.subjectEvent && (
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-[#9F2929] shrink-0" />
                          <span>
                            Shared Event / Subject:{' '}
                            <strong className="font-medium text-[#302D2A]">
                              {finding.subjectEvent}
                            </strong>
                          </span>
                        </span>
                      )}
                      <span className="text-[#766B60]/85">
                        {CATEGORY_DESCRIPTIONS[finding.category]}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                        canonicalStatus === 'verified'
                          ? 'bg-[#F9F4EA] border-[#E7D9C3] text-[#302D2A]'
                          : canonicalStatus === 'dismissed'
                            ? 'bg-[#F0E8DA] border-[#E8DFD2] text-[#766B60]'
                            : canonicalStatus === 'requires_more_evidence'
                              ? 'bg-[#F9EFEF] border-[#E7CECE] text-[#302D2A]'
                              : 'bg-[#FBF6EC] border-[#E7D9C3] text-[#302D2A]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          canonicalStatus === 'verified'
                            ? 'bg-[#711F22]'
                            : canonicalStatus === 'dismissed'
                              ? 'bg-[#766B60]'
                              : canonicalStatus === 'requires_more_evidence'
                                ? 'bg-[#9F2929]'
                                : 'bg-[#C69A4A]'
                        }`}
                        aria-hidden="true"
                      />
                      {VERIFICATION_LABELS[canonicalStatus]}
                    </span>
                  </div>
                </div>

                {/* Multi-Source Side-by-Side Comparison Panels */}
                {isBinaryLayout ? (
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
                    <ClaimPanel
                      claim={claims[0]}
                      index={0}
                      fileType={inferFileType(claims[0].sourceFilename, docsByFilename)}
                      onInspectDocumentByFilename={onInspectDocumentByFilename}
                    />
                    <div className="flex items-center justify-center">
                      <div className="w-9 h-9 rounded-full bg-[#F0E8DA] border border-[#E8DFD2] flex items-center justify-center text-[#302D2A]">
                        <ArrowLeftRight className="w-4 h-4" />
                      </div>
                    </div>
                    <ClaimPanel
                      claim={claims[1]}
                      index={1}
                      fileType={inferFileType(claims[1].sourceFilename, docsByFilename)}
                      onInspectDocumentByFilename={onInspectDocumentByFilename}
                    />
                  </div>
                ) : claims.length === 1 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    <ClaimPanel
                      claim={claims[0]}
                      index={0}
                      fileType={inferFileType(claims[0].sourceFilename, docsByFilename)}
                      onInspectDocumentByFilename={onInspectDocumentByFilename}
                    />
                    <div className="bg-[#F7F2E9]/70 rounded-xl p-4 sm:p-5 border border-dashed border-[#DDD0BC] flex flex-col justify-center gap-2">
                      <p className="text-xs font-semibold text-[#766B60]">
                        Corroboration Check Across Remaining Sources
                      </p>
                      <p className="text-sm text-[#766B60] leading-relaxed">
                        {finding.claimBText ||
                          'No corroborating or corresponding record was found across the other analyzed evidence files.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 gap-4 items-stretch ${
                      isThreeColLayout
                        ? 'lg:grid-cols-3'
                        : 'md:grid-cols-2 xl:grid-cols-3'
                    }`}
                  >
                    {claims.map((claim, cIdx) => (
                      <ClaimPanel
                        key={`${finding.id}_claim_${cIdx}`}
                        claim={claim}
                        index={cIdx}
                        fileType={inferFileType(claim.sourceFilename, docsByFilename)}
                        onInspectDocumentByFilename={onInspectDocumentByFilename}
                      />
                    ))}
                  </div>
                )}

                {/* Neutral Analytical Explanation */}
                <div className="bg-[#F7F2E9]/65 rounded-xl p-4 sm:p-5 border border-[#E8DFD2]">
                  <p className="text-xs font-semibold text-[#766B60] mb-1">
                    Neutral Explanation of the Disagreement (No Source Assumed Correct)
                  </p>
                  <p className="text-sm text-[#302D2A] leading-relaxed">{finding.explanation}</p>
                </div>

                {/* Investigator Verification Controls (4 Required Statuses) */}
                <div className="pt-4 border-t border-[#E8DFD2] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingId === finding.id}
                      onClick={() => void handleStatusChange(finding, 'under_review')}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        canonicalStatus === 'under_review'
                          ? 'bg-[#8F6A26] text-white border border-[#73541C]'
                          : 'bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Under Review
                    </button>

                    <button
                      type="button"
                      disabled={savingId === finding.id}
                      onClick={() => void handleStatusChange(finding, 'verified')}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        canonicalStatus === 'verified'
                          ? 'bg-[#711F22] text-white'
                          : 'bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified
                    </button>

                    <button
                      type="button"
                      disabled={savingId === finding.id}
                      onClick={() => void handleStatusChange(finding, 'requires_more_evidence')}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        canonicalStatus === 'requires_more_evidence'
                          ? 'bg-[#9F2929] text-white'
                          : 'bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A]'
                      }`}
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      Requires More Evidence
                    </button>

                    <button
                      type="button"
                      disabled={savingId === finding.id}
                      onClick={() => void handleStatusChange(finding, 'dismissed')}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        canonicalStatus === 'dismissed'
                          ? 'bg-[#766B60] text-white'
                          : 'bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A]'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Dismissed
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-1 max-w-md">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [finding.id]: e.target.value }))
                      }
                      placeholder="Add investigator note..."
                      className="w-full px-3.5 py-2 rounded-lg bg-[#F7F2E9] border border-[#E8DFD2] text-xs text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      disabled={savingId === finding.id}
                      onClick={() => void handleStatusChange(finding, canonicalStatus)}
                      className="px-3.5 py-2 rounded-lg bg-[#F0E8DA] hover:bg-[#E8DFD2] text-xs font-medium text-[#302D2A] whitespace-nowrap cursor-pointer"
                    >
                      {savingId === finding.id ? 'Saving...' : 'Save Note'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ClaimPanelProps {
  claim: SourceClaimItem;
  index: number;
  fileType: FileType;
  onInspectDocumentByFilename: (filename: string, pageRef?: string) => void;
}

function ClaimPanel({
  claim,
  index,
  fileType,
  onInspectDocumentByFilename,
}: ClaimPanelProps) {
  const letter = String.fromCharCode(65 + (index % 26));
  const isRealFile =
    Boolean(claim.sourceFilename) && claim.sourceFilename !== 'Other Case Documents';

  return (
    <div className="bg-[#FCF9F4] rounded-xl p-4 sm:p-5 border border-[#E8DFD2] flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E8DFD2] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-[#302D2A]">Source Claim {letter}</span>
            {claim.evidenceId && (
              <span className="font-mono text-[11px] text-[#766B60] tabular-nums">
                {claim.evidenceId}
              </span>
            )}
          </div>
          {isRealFile ? (
            <button
              type="button"
              onClick={() => onInspectDocumentByFilename(claim.sourceFilename, claim.pageRef)}
              className="font-mono text-[#711F22] hover:text-[#302D2A] shrink-0 cursor-pointer underline decoration-[#711F22]/40 underline-offset-2"
            >
              {claim.pageRef || 'Page 1'}
            </button>
          ) : (
            <span className="font-mono text-[#766B60] shrink-0">{claim.pageRef || 'Page 1'}</span>
          )}
        </div>

        {claim.extractedValue && (
          <div className="bg-white border border-[#E8DFD2] rounded-lg px-3 py-2 flex items-start gap-2">
            <span className="w-2 h-2 rounded-full bg-[#C69A4A] shrink-0 mt-1.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#766B60] uppercase tracking-wider">
                Extracted Value Compared
              </p>
              <p className="text-xs font-semibold text-[#302D2A] mt-0.5 break-words">
                <span className="bg-[#F1E3C3] px-1.5 py-0.5 rounded">{claim.extractedValue}</span>
              </p>
            </div>
          </div>
        )}

        <div>
          <p className="text-[10px] font-semibold text-[#766B60] uppercase tracking-wider mb-1">
            Supporting Text (Verbatim)
          </p>
          <p className="text-sm text-[#302D2A] leading-relaxed">
            “
            <HighlightedStatement
              text={claim.originalStatement}
              highlight={claim.extractedValue}
            />
            ”
          </p>
        </div>
      </div>

      <div className="pt-2.5 border-t border-[#E8DFD2]/70 flex items-center justify-between gap-2">
        {isRealFile ? (
          <button
            type="button"
            onClick={() => onInspectDocumentByFilename(claim.sourceFilename, claim.pageRef)}
            className="inline-flex items-center gap-2 text-xs font-mono text-[#711F22] hover:text-[#302D2A] transition-colors min-w-0 cursor-pointer text-left"
          >
            <FileTypeEmblem fileType={fileType} size="sm" />
            <span className="truncate font-sans font-medium">{claim.sourceFilename}</span>
            <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 text-xs text-[#766B60] min-w-0">
            <FileTypeEmblem fileType={fileType} size="sm" />
            <span className="truncate">{claim.sourceFilename}</span>
          </div>
        )}
      </div>
    </div>
  );
}
