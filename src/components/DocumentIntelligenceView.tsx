import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Eye,
  ShieldCheck,
  BrainCircuit,
  ImageIcon,
  Calendar,
  Users,
  Building2,
  MapPin,
  Hash,
  Package,
  CalendarClock,
  Sparkles,
  Loader2,
  AlertTriangle,
  Quote,
  CheckCircle2,
  HelpCircle,
  MessageSquareQuote,
} from 'lucide-react';
import type {
  ClassifiedEvidenceItem,
  EvidenceClassification,
  EvidenceDocument,
  ExtractedDocumentEvent,
  ExtractedEntity,
} from '../types';
import { FileTypeEmblem } from './FileTypeEmblem';

interface DocumentIntelligenceViewProps {
  documents: EvidenceDocument[];
  selectedDocId: string | null;
  selectedPageRef?: string | null;
  analyzingDocId?: string | null;
  analyzeError?: string | null;
  onAnalyzeDocument?: (docId: string) => void;
  onSelectDoc: (docId: string) => void;
  onGoToUpload: () => void;
}

function parsePages(extractedText: string): Array<{ pageLabel: string; content: string }> {
  const regex = /\[([^\]]+)\]/g;
  const matches = [...extractedText.matchAll(regex)];
  if (matches.length === 0) {
    return [{ pageLabel: 'Page 1', content: extractedText }];
  }

  const pages: Array<{ pageLabel: string; content: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const startIdx = (match.index ?? 0) + match[0].length;
    const endIdx = i + 1 < matches.length ? matches[i + 1].index : extractedText.length;
    const content = extractedText.slice(startIdx, endIdx).trim();
    if (content || matches.length === 1) {
      pages.push({ pageLabel: match[1], content });
    }
  }
  return pages.length > 0 ? pages : [{ pageLabel: 'Page 1', content: extractedText }];
}

const ENTITY_GROUPS: Array<{
  key: ExtractedEntity['category'];
  label: string;
  icon: typeof Users;
}> = [
  { key: 'person', label: 'People & Witnesses', icon: Users },
  { key: 'organization', label: 'Organisations', icon: Building2 },
  { key: 'location', label: 'Locations', icon: MapPin },
  { key: 'date', label: 'Dates & Times', icon: Calendar },
  { key: 'object', label: 'Important Objects', icon: Package },
  { key: 'identifier', label: 'Identifiers & Plates', icon: Hash },
  { key: 'event', label: 'Identified Events', icon: CalendarClock },
];

const CLASSIFICATION_META: Record<
  EvidenceClassification,
  {
    label: string;
    shortLabel: string;
    icon: typeof ShieldCheck;
    border: string;
    bg: string;
    accentText: string;
  }
> = {
  stated_fact: {
    label: 'Directly Stated Fact',
    shortLabel: 'Stated Facts',
    icon: ShieldCheck,
    border: 'border-[#9F2929]/40',
    bg: 'bg-[#C69A4A]/15',
    accentText: 'text-[#5A171A]',
  },
  witness_statement: {
    label: 'Witness Statement',
    shortLabel: 'Witness Statements',
    icon: MessageSquareQuote,
    border: 'border-[#766B60]/35',
    bg: 'bg-[#F0E8DA]/70',
    accentText: 'text-[#302D2A]',
  },
  ai_inference: {
    label: 'AI Inference',
    shortLabel: 'AI Inferences',
    icon: BrainCircuit,
    border: 'border-[#C69A4A]/40',
    bg: 'bg-[#C69A4A]/10',
    accentText: 'text-[#8F6A26]',
  },
  unverified_info: {
    label: 'Unverified Information',
    shortLabel: 'Unverified',
    icon: HelpCircle,
    border: 'border-[#C69A4A]/50',
    bg: 'bg-[#FAF5EC]',
    accentText: 'text-[#8F6A26]',
  },
};

export function DocumentIntelligenceView({
  documents,
  selectedDocId,
  selectedPageRef,
  analyzingDocId,
  analyzeError,
  onAnalyzeDocument,
  onSelectDoc,
  onGoToUpload,
}: DocumentIntelligenceViewProps) {
  const [imgError, setImgError] = useState(false);
  const [leftTab, setLeftTab] = useState<'original' | 'extracted'>('original');
  const [selectedPageIdx, setSelectedPageIdx] = useState<number>(0);
  const [classFilter, setClassFilter] = useState<'all' | EvidenceClassification>('all');

  const activeDoc =
    documents.find((d) => d.id === selectedDocId) || documents[0] || null;

  const parsedPages = useMemo(
    () => (activeDoc ? parsePages(activeDoc.extractedText) : []),
    [activeDoc]
  );

  const jumpToPageRef = (pageRef?: string) => {
    if (!pageRef || parsedPages.length === 0) return;
    const targetLower = pageRef.trim().toLowerCase();
    const matchedIdx = parsedPages.findIndex(
      (pg) =>
        pg.pageLabel.toLowerCase() === targetLower ||
        pg.pageLabel.toLowerCase().includes(targetLower) ||
        targetLower.includes(pg.pageLabel.toLowerCase())
    );
    if (matchedIdx >= 0) {
      setSelectedPageIdx(matchedIdx);
      if (parsedPages.length > 1 || activeDoc?.fileType !== 'PDF') {
        setLeftTab('extracted');
      }
    }
  };

  useEffect(() => {
    setImgError(false);
    setClassFilter('all');
    if (!selectedPageRef || parsedPages.length === 0) {
      setSelectedPageIdx(0);
      return;
    }
    const targetLower = selectedPageRef.trim().toLowerCase();
    const matchedIdx = parsedPages.findIndex(
      (pg) =>
        pg.pageLabel.toLowerCase() === targetLower ||
        pg.pageLabel.toLowerCase().includes(targetLower) ||
        targetLower.includes(pg.pageLabel.toLowerCase())
    );
    if (matchedIdx >= 0) {
      setSelectedPageIdx(matchedIdx);
    } else {
      setSelectedPageIdx(0);
    }
  }, [activeDoc?.id, selectedPageRef, parsedPages]);

  const unifiedClassified = useMemo<ClassifiedEvidenceItem[]>(() => {
    if (!activeDoc) return [];
    if (activeDoc.classifiedEvidence && activeDoc.classifiedEvidence.length > 0) {
      return activeDoc.classifiedEvidence;
    }
    const fromFacts: ClassifiedEvidenceItem[] = (activeDoc.facts || []).map((f) => ({
      classification: f.classification || 'stated_fact',
      statement: f.statement,
      sourceFilename: f.sourceFilename || activeDoc.filename,
      pageRef: f.pageRef,
      supportingQuote: f.sourceQuote,
    }));
    const fromInterps: ClassifiedEvidenceItem[] = (activeDoc.interpretations || []).map((i) => ({
      classification: 'ai_inference',
      statement: i.observation,
      sourceFilename: activeDoc.filename,
      pageRef: activeDoc.fileType === 'JPG' || activeDoc.fileType === 'PNG' ? 'Visual Frame' : 'Page 1',
      supportingQuote: '',
      reasoning: i.reasoning,
    }));
    return [...fromFacts, ...fromInterps];
  }, [activeDoc]);

  const displayedClassified = useMemo(() => {
    if (classFilter === 'all') return unifiedClassified;
    return unifiedClassified.filter((item) => item.classification === classFilter);
  }, [unifiedClassified, classFilter]);

  const displayedEvents = useMemo<ExtractedDocumentEvent[]>(() => {
    if (!activeDoc) return [];
    if (activeDoc.extractedEvents && activeDoc.extractedEvents.length > 0) {
      return activeDoc.extractedEvents;
    }
    return [];
  }, [activeDoc]);

  if (!activeDoc) {
    return (
      <div className="bg-white border border-[#E8DFD2] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
        <div className="w-12 h-12 rounded-2xl bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center mx-auto mb-4 text-[#9F2929]">
          <FileText className="w-6 h-6" strokeWidth={1.6} />
        </div>
        <h2 className="font-display-tight text-xl font-semibold text-[#302D2A]">
          No Documents Indexed for Inspection
        </h2>
        <p className="text-sm text-[#766B60] mt-2 max-w-md mx-auto leading-relaxed">
          Upload a PDF, DOCX, TXT, or photographic exhibit to examine the original record side-by-side with AI summaries, entities, extracted events, and classified source findings.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 px-5 py-2.5 rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors cursor-pointer"
        >
          Upload Evidence
        </button>
      </div>
    );
  }

  const safePageIdx = Math.min(selectedPageIdx, Math.max(0, parsedPages.length - 1));
  const hasEmbeddedPdf = activeDoc.fileType === 'PDF' && Boolean(activeDoc.originalObjectUrl);
  const visualImageSrc = activeDoc.originalObjectUrl || activeDoc.imagePreviewUrl;
  const hasVisualImage =
    (activeDoc.fileType === 'JPG' || activeDoc.fileType === 'PNG') && Boolean(visualImageSrc);

  const isAnalyzingThisDoc = analyzingDocId === activeDoc.id;
  const aiUnavailable = activeDoc.aiEnriched === false;

  const summaryDates =
    activeDoc.summaryDetails?.preservedDates && activeDoc.summaryDetails.preservedDates.length > 0
      ? activeDoc.summaryDetails.preservedDates
      : activeDoc.entities.filter((e) => e.category === 'date').map((e) => e.value);

  const summaryLocations =
    activeDoc.summaryDetails?.preservedLocations && activeDoc.summaryDetails.preservedLocations.length > 0
      ? activeDoc.summaryDetails.preservedLocations
      : activeDoc.entities.filter((e) => e.category === 'location').map((e) => e.value);

  return (
    <div className="space-y-6">
      {/* Header & Document Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#711F22] mb-1.5">Advanced Forensic Extraction</p>
          <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
            Document Intelligence
          </h1>
          <p className="text-sm text-[#766B60] mt-1">
            Inspect original evidence alongside structured AI summaries, entities, timestamped events, and classified source claims.
          </p>
        </div>

        <div className="w-full md:w-80 shrink-0">
          <label htmlFor="doc-selector" className="block text-xs font-semibold text-[#302D2A] mb-1.5">
            Active Evidence Record
          </label>
          <select
            id="doc-selector"
            value={activeDoc.id}
            onChange={(e) => {
              setImgError(false);
              setSelectedPageIdx(0);
              setLeftTab('original');
              onSelectDoc(e.target.value);
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929]"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.evidenceId}] {d.filename} {d.isDemo ? '(Demo)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Document Provenance Banner + AI Intelligence Trigger */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-5 sm:p-6 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <FileTypeEmblem fileType={activeDoc.fileType} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#766B60]">
                <span className="font-mono font-semibold text-[#302D2A]">{activeDoc.evidenceId}</span>
                <span aria-hidden="true">·</span>
                <span>{activeDoc.fileType}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeDoc.pageCount} page(s)</span>
                <span aria-hidden="true">·</span>
                <span>{activeDoc.sourceLabel}</span>
                {activeDoc.extractionMethod && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#711F22]">{activeDoc.extractionMethod}</span>
                  </>
                )}
                {activeDoc.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#8F6A26] font-medium">Sample Demo Data (Project Nightfall)</span>
                  </>
                )}
              </div>
              <h2 className="font-display-tight text-xl font-semibold text-[#302D2A] mt-1 break-words">
                {activeDoc.filename}
              </h2>
            </div>
          </div>

          {onAnalyzeDocument && (
            <button
              type="button"
              disabled={isAnalyzingThisDoc}
              onClick={() => onAnalyzeDocument(activeDoc.id)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#711F22] hover:bg-[#5A171A] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors shrink-0 cursor-pointer"
            >
              {isAnalyzingThisDoc ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running AI Intelligence...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {aiUnavailable ? 'Run AI Intelligence' : 'Re-Analyze Intelligence'}
                </>
              )}
            </button>
          )}
        </div>

        {aiUnavailable && (
          <div className="rounded-xl bg-[#C69A4A]/10 border border-[#C69A4A]/40 px-4 py-3 flex items-start gap-2.5 text-xs text-[#302D2A]">
            <AlertTriangle className="w-4 h-4 text-[#C69A4A] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Direct Text Extracted — AI Intelligence Pending</p>
              <p className="text-[#766B60] mt-0.5 leading-relaxed">
                {activeDoc.aiStatusNote ||
                  'The AI summarisation service did not respond in time during upload, so direct local extraction is displayed without fabricated claims. Click "Run AI Intelligence" to generate full AI analysis.'}
              </p>
            </div>
          </div>
        )}

        {!aiUnavailable && activeDoc.aiEnriched !== undefined && (
          <div className="rounded-xl bg-[#C69A4A]/15 border border-[#9F2929]/35 px-4 py-2.5 flex items-center gap-2 text-xs text-[#302D2A]">
            <CheckCircle2 className="w-4 h-4 text-[#711F22] shrink-0" />
            <span>
              <strong>Source-Verified Intelligence Active:</strong> Findings, extracted events, and classifications are grounded against verbatim text in{' '}
              <span className="font-mono">{activeDoc.filename}</span>.
            </span>
          </div>
        )}

        {analyzeError && (
          <div className="rounded-xl bg-[#C69A4A]/10 border border-[#C69A4A]/45 px-4 py-3 text-xs text-[#302D2A]">
            <strong className="text-[#8F6A26] mr-1.5">Analysis Notice:</strong>
            {analyzeError}
          </div>
        )}
      </section>

      {/* SIDE-BY-SIDE PRIMARY WORKBENCH: Original Document (Left) vs Extracted Intelligence (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Original Document / Preserved Pages */}
        <section className="xl:col-span-6 bg-white border border-[#E8DFD2] rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4 xl:sticky xl:top-20">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E8DFD2]">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#711F22]" />
              <h3 className="font-display-tight text-base font-semibold text-[#302D2A]">
                Original Document & Page Transcript
              </h3>
            </div>

            {(hasEmbeddedPdf || hasVisualImage) && (
              <div className="flex items-center gap-1 p-1 bg-[#F0E8DA] rounded-lg border border-[#E8DFD2]">
                <button
                  type="button"
                  onClick={() => setLeftTab('original')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    leftTab === 'original' ? 'bg-white text-[#302D2A] shadow-sm' : 'text-[#766B60]'
                  }`}
                >
                  Original View
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('extracted')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    leftTab === 'extracted' ? 'bg-white text-[#302D2A] shadow-sm' : 'text-[#766B60]'
                  }`}
                >
                  Extracted Text / OCR
                </button>
              </div>
            )}
          </div>

          {leftTab === 'original' && hasEmbeddedPdf ? (
            <div className="rounded-xl overflow-hidden border border-[#E8DFD2] bg-[#F7F2E9]">
              <iframe
                src={`${activeDoc.originalObjectUrl}#page=${Math.max(1, safePageIdx + 1)}`}
                title={`Original PDF preview of ${activeDoc.filename}`}
                className="w-full h-[640px]"
              />
            </div>
          ) : leftTab === 'original' && hasVisualImage ? (
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden border border-[#E8DFD2] bg-[#F7F2E9]">
                {!imgError ? (
                  <img
                    src={visualImageSrc}
                    alt={`Original visual evidence ${activeDoc.filename}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full max-h-[460px] object-contain mx-auto"
                  />
                ) : (
                  <div className="w-full h-64 flex flex-col items-center justify-center p-4 text-center">
                    <ImageIcon className="w-7 h-7 text-[#9F2929] mb-2" />
                    <span className="text-xs text-[#766B60]">{activeDoc.filename}</span>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-[#711F22] mb-1.5">
                  OCR & Visual Transcription
                </p>
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#302D2A] bg-[#FCF9F4] p-4 rounded-xl border border-[#E8DFD2] max-h-[260px] overflow-y-auto">
                  {activeDoc.extractedText}
                </pre>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {parsedPages.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {parsedPages.map((pg, idx) => (
                    <button
                      key={pg.pageLabel + idx}
                      type="button"
                      onClick={() => setSelectedPageIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                        safePageIdx === idx
                          ? 'bg-[#711F22] text-white'
                          : 'bg-[#F7F2E9] text-[#766B60] hover:text-[#302D2A] border border-[#E8DFD2]'
                      }`}
                    >
                      {pg.pageLabel}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedPageIdx(-1)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      selectedPageIdx === -1
                        ? 'bg-[#711F22] text-white'
                        : 'bg-[#F7F2E9] text-[#766B60] hover:text-[#302D2A] border border-[#E8DFD2]'
                    }`}
                  >
                    All Pages
                  </button>
                </div>
              )}

              <div className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-5 max-h-[640px] overflow-y-auto space-y-4">
                {selectedPageIdx === -1 ? (
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#302D2A]">
                    {activeDoc.extractedText}
                  </pre>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs font-mono text-[#711F22] pb-2 border-b border-[#E8DFD2]">
                      <span>{parsedPages[safePageIdx]?.pageLabel}</span>
                      <span className="tabular-nums">
                        {parsedPages[safePageIdx]?.content.length.toLocaleString()} chars
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#302D2A]">
                      {parsedPages[safePageIdx]?.content || activeDoc.extractedText}
                    </pre>
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Phase 2 Evidence Intelligence Cards */}
        <div className="xl:col-span-6 space-y-6">
          {/* CARD 1: AI DOCUMENT SUMMARISATION */}
          <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8DFD2]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#711F22]" />
                <h3 className="font-display-tight text-base font-semibold text-[#302D2A]">
                  AI Document Summarisation
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#711F22]">
                {aiUnavailable ? 'Local Preview' : 'Content-Grounded'}
              </span>
            </div>

            <p className="text-sm sm:text-[15px] text-[#302D2A] leading-relaxed">
              {activeDoc.summary}
            </p>

            {(activeDoc.summaryDetails || summaryDates.length > 0 || summaryLocations.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {activeDoc.summaryDetails?.mainSubject && (
                  <div className="sm:col-span-2 bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-3.5">
                    <p className="text-[11px] font-semibold text-[#711F22] mb-1">Main Subject</p>
                    <p className="text-xs sm:text-sm text-[#302D2A] font-medium leading-relaxed">
                      {activeDoc.summaryDetails.mainSubject}
                    </p>
                  </div>
                )}

                {activeDoc.summaryDetails?.keyFindings &&
                  activeDoc.summaryDetails.keyFindings.length > 0 && (
                    <div className="sm:col-span-2 bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-[#711F22] mb-1.5">
                        Key Findings & Statements
                      </p>
                      <ul className="space-y-1.5 text-xs text-[#302D2A]">
                        {activeDoc.summaryDetails.keyFindings.map((finding, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-[#711F22] font-bold mt-0.5">•</span>
                            <span className="leading-relaxed">{finding}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {summaryDates.length > 0 && (
                  <div className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-3.5">
                    <p className="text-[11px] font-semibold text-[#711F22] mb-1.5">
                      Preserved Dates & Times
                    </p>
                    <div className="space-y-1">
                      {summaryDates.slice(0, 6).map((dt, idx) => (
                        <p key={idx} className="text-xs font-mono text-[#302D2A]">
                          {dt}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {summaryLocations.length > 0 && (
                  <div className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-3.5">
                    <p className="text-[11px] font-semibold text-[#711F22] mb-1.5">
                      Preserved Locations
                    </p>
                    <div className="space-y-1">
                      {summaryLocations.slice(0, 6).map((loc, idx) => (
                        <p key={idx} className="text-xs text-[#302D2A]">
                          {loc}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* CARD 2: STRUCTURED ENTITY EXTRACTION */}
          <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4">
            <h3 className="font-display-tight text-base font-semibold text-[#302D2A] pb-3 border-b border-[#E8DFD2]">
              Extracted Entities ({activeDoc.entities.length})
            </h3>

            {activeDoc.entities.length === 0 ? (
              <p className="text-sm text-[#766B60]">No named entities extracted.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {ENTITY_GROUPS.map((group) => {
                  const items = activeDoc.entities.filter((e) => e.category === group.key);
                  if (items.length === 0) return null;
                  const GroupIcon = group.icon;
                  return (
                    <div
                      key={group.key}
                      className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-3.5 space-y-2"
                    >
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#711F22]">
                        <GroupIcon className="w-3.5 h-3.5" />
                        {group.label} ({items.length})
                      </p>
                      <ul className="divide-y divide-[#E8DFD2]">
                        {items.map((ent, i) => (
                          <li
                            key={i}
                            className="py-1.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-2 text-xs"
                          >
                            <span className="text-[#302D2A] font-medium">{ent.value}</span>
                            <button
                              type="button"
                              onClick={() => jumpToPageRef(ent.pageRef)}
                              title={`Jump to ${ent.pageRef}`}
                              className="font-mono text-[11px] text-[#711F22] hover:underline shrink-0 cursor-pointer"
                            >
                              {ent.pageRef}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* CARD 3: STRUCTURED EVENT EXTRACTION */}
          <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8DFD2]">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#711F22]" />
                <h3 className="font-display-tight text-base font-semibold text-[#302D2A]">
                  Extracted Document Events ({displayedEvents.length})
                </h3>
              </div>
              <span className="text-[11px] text-[#766B60]">With Supporting Citations</span>
            </div>

            {displayedEvents.length === 0 ? (
              <p className="text-sm text-[#766B60]">
                No structured timestamped events extracted from this document yet.
              </p>
            ) : (
              <div className="space-y-3">
                {displayedEvents.map((ev, idx) => (
                  <article
                    key={idx}
                    className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-4 space-y-2.5"
                  >
                    <p className="text-sm font-semibold text-[#302D2A] leading-snug">
                      {ev.description}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="bg-white border border-[#E8DFD2] rounded-lg px-2.5 py-1.5">
                        <span className="text-[#766B60]">Date: </span>
                        <span className="font-mono font-medium text-[#302D2A]">
                          {ev.date || 'Unspecified'}
                        </span>
                      </div>
                      <div className="bg-white border border-[#E8DFD2] rounded-lg px-2.5 py-1.5">
                        <span className="text-[#766B60]">Time: </span>
                        <span className="font-mono font-medium text-[#302D2A]">
                          {ev.time || 'Not specified'}
                        </span>
                      </div>
                      <div className="bg-white border border-[#E8DFD2] rounded-lg px-2.5 py-1.5">
                        <span className="text-[#766B60]">Location: </span>
                        <span className="font-medium text-[#302D2A]">
                          {ev.location || 'Not specified'}
                        </span>
                      </div>
                      <div className="bg-white border border-[#E8DFD2] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[#766B60]">
                          Source:{' '}
                          <span className="text-[#302D2A] font-medium">
                            {ev.sourceFilename || activeDoc.filename}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => jumpToPageRef(ev.pageRef)}
                          className="font-mono text-[#711F22] hover:underline shrink-0 cursor-pointer"
                        >
                          {ev.pageRef}
                        </button>
                      </div>
                    </div>

                    {ev.supportingText && (
                      <blockquote className="text-xs text-[#766B60] italic bg-white px-3 py-2 rounded-lg border border-[#E8DFD2] flex items-start gap-2">
                        <Quote className="w-3.5 h-3.5 text-[#9F2929] shrink-0 mt-0.5" />
                        <span>“{ev.supportingText}”</span>
                      </blockquote>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* CARD 4: EVIDENCE CLASSIFICATION & SOURCE VERIFICATION */}
          <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DFD2]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#711F22]" />
                <h3 className="font-display-tight text-base font-semibold text-[#302D2A]">
                  Evidence Classification & Source Verification ({unifiedClassified.length})
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setClassFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  classFilter === 'all'
                    ? 'bg-[#711F22] text-white'
                    : 'bg-[#F7F2E9] text-[#766B60] hover:text-[#302D2A] border border-[#E8DFD2]'
                }`}
              >
                All ({unifiedClassified.length})
              </button>
              {(['stated_fact', 'witness_statement', 'ai_inference', 'unverified_info'] as EvidenceClassification[]).map(
                (cls) => {
                  const count = unifiedClassified.filter((i) => i.classification === cls).length;
                  const meta = CLASSIFICATION_META[cls];
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setClassFilter(cls)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        classFilter === cls
                          ? 'bg-[#711F22] text-white'
                          : 'bg-[#F7F2E9] text-[#766B60] hover:text-[#302D2A] border border-[#E8DFD2]'
                      }`}
                    >
                      {meta.shortLabel} ({count})
                    </button>
                  );
                }
              )}
            </div>

            {displayedClassified.length === 0 ? (
              <p className="text-sm text-[#766B60]">
                No evidence items in this classification category.
              </p>
            ) : (
              <div className="space-y-3">
                {displayedClassified.map((item, idx) => {
                  const meta = CLASSIFICATION_META[item.classification];
                  const Icon = meta.icon;
                  return (
                    <article
                      key={idx}
                      className={`rounded-xl border p-4 space-y-2 ${meta.border} ${meta.bg}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.accentText}`}>
                          <Icon className="w-3.5 h-3.5" />
                          {meta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => jumpToPageRef(item.pageRef)}
                          className="font-mono text-[#711F22] hover:underline cursor-pointer"
                        >
                          {item.sourceFilename || activeDoc.filename} · {item.pageRef}
                        </button>
                      </div>

                      <p className="text-sm font-medium text-[#302D2A] leading-relaxed">
                        {item.statement}
                      </p>

                      {item.reasoning && (
                        <p className="text-xs text-[#766B60] leading-relaxed">
                          <strong className="text-[#302D2A]">Analytical Basis:</strong> {item.reasoning}
                        </p>
                      )}

                      {item.supportingQuote && (
                        <blockquote className="text-xs text-[#766B60] italic bg-white/90 px-3 py-2 rounded-lg border border-[#E8DFD2]">
                          “{item.supportingQuote}”
                        </blockquote>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
