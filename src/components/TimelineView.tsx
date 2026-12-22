import { useMemo, useRef, useState } from 'react';
import {
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  FileText,
  CheckCircle2,
  CircleDot,
  RefreshCw,
  Loader2,
  ExternalLink,
  Truck,
  Eye,
  ShieldCheck,
  TrainFront,
  Lightbulb,
  StickyNote,
  LayoutGrid,
  ArrowRight,
  MapPin,
  Scale,
  Quote,
} from 'lucide-react';
import type {
  ContradictionFinding,
  EvidenceDocument,
  TimelineEvent,
  TimelineEventCategory,
} from '../types';
import { FileTypeEmblem } from './FileTypeEmblem';

interface TimelineViewProps {
  documents: EvidenceDocument[];
  events: TimelineEvent[];
  contradictions?: ContradictionFinding[];
  rebuilding: boolean;
  errorMessage: string | null;
  onRebuildTimeline: () => Promise<void>;
  onInspectDocument: (docId: string, pageRef?: string) => void;
}

const CATEGORY_META: Record<
  TimelineEventCategory,
  { label: string; iconBg: string; iconColor: string; barColor: string; dotColor: string }
> = {
  delivery_arrival: {
    label: 'Delivery / Arrival',
    iconBg: 'bg-[#F9F4EA]',
    iconColor: 'text-[#5A171A]',
    barColor: 'bg-[#711F22]',
    dotColor: 'bg-[#711F22]',
  },
  witness_report: {
    label: 'Witness Report',
    iconBg: 'bg-[#FBF6EC]',
    iconColor: 'text-[#9F2929]',
    barColor: 'bg-[#C69A4A]',
    dotColor: 'bg-[#C69A4A]',
  },
  security_log: {
    label: 'Security / Access Log',
    iconBg: 'bg-[#FBF6EC]',
    iconColor: 'text-[#4F1417]',
    barColor: 'bg-[#711F22]',
    dotColor: 'bg-[#711F22]',
  },
  transit_movement: {
    label: 'Transit / Movement',
    iconBg: 'bg-[#F2EBDE]',
    iconColor: 'text-[#433E39]',
    barColor: 'bg-[#9F2929]',
    dotColor: 'bg-[#9F2929]',
  },
  site_condition: {
    label: 'Site Condition',
    iconBg: 'bg-[#F9EFEF]',
    iconColor: 'text-[#9F2929]',
    barColor: 'bg-[#9F2929]',
    dotColor: 'bg-[#9F2929]',
  },
  investigation_note: {
    label: 'Investigation Note',
    iconBg: 'bg-[#F0E8DA]',
    iconColor: 'text-[#766B60]',
    barColor: 'bg-[#867A6E]',
    dotColor: 'bg-[#867A6E]',
  },
};

function inferCategory(ev: TimelineEvent): TimelineEventCategory {
  if (ev.category && ev.category in CATEGORY_META) {
    return ev.category;
  }
  const text = `${ev.title} ${ev.description} ${ev.claimQuote}`.toLowerCase();
  if (/\b(deliver|arrived|arrival|cargo|shipment|gate b)\b/.test(text)) {
    return 'delivery_arrival';
  }
  if (/\b(witness|saw|observed|recalled|keller|states)\b/.test(text)) {
    return 'witness_report';
  }
  if (/\b(transit|turnstile|rail|station|departed|exit)\b/.test(text)) {
    return 'transit_movement';
  }
  if (/\b(lamp|light|blackout|dark|transformer|camera)\b/.test(text)) {
    return 'site_condition';
  }
  if (/\b(log|checkpoint|audit|badge|security|officer)\b/.test(text)) {
    return 'security_log';
  }
  return 'investigation_note';
}

function renderCategoryIcon(category: TimelineEventCategory) {
  switch (category) {
    case 'delivery_arrival':
      return <Truck className="w-4 h-4" strokeWidth={1.8} />;
    case 'witness_report':
      return <Eye className="w-4 h-4" strokeWidth={1.8} />;
    case 'security_log':
      return <ShieldCheck className="w-4 h-4" strokeWidth={1.8} />;
    case 'transit_movement':
      return <TrainFront className="w-4 h-4" strokeWidth={1.8} />;
    case 'site_condition':
      return <Lightbulb className="w-4 h-4" strokeWidth={1.8} />;
    default:
      return <StickyNote className="w-4 h-4" strokeWidth={1.8} />;
  }
}

function getDateFilterKey(ev: TimelineEvent): string {
  const m = (ev.isoSortKey || '').match(/^(\d{4}-\d{2}-\d{2})/);
  if (m && !m[1].startsWith('9999')) return m[1];
  return 'UNDATED';
}

function formatNormalizedTimestamp(
  isoSortKey: string,
  dateCertainty: TimelineEvent['dateCertainty'],
  dateRaw?: string
): string {
  if (!isoSortKey || isoSortKey.startsWith('9999')) {
    return dateRaw || 'Undated / Unspecified';
  }
  const match = isoSortKey.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  if (!match) return isoSortKey;
  const [, year, month, day, timePart] = match;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = monthNames[Math.max(0, Math.min(11, parseInt(month, 10) - 1))] || month;
  const dateLabel = `${monthLabel} ${parseInt(day, 10)}, ${year}`;
  if (dateCertainty === 'uncertain' && timePart === '00:00') {
    return `${dateLabel} (Partial)`;
  }
  if (timePart === '00:00') return dateLabel;
  return `${dateLabel} at ${timePart}`;
}

/**
 * Checks dynamically whether a timeline event overlaps with any real cross-document
 * contradiction finding (zero hardcoded results).
 */
function findLinkedContradictions(
  ev: TimelineEvent,
  contradictions: ContradictionFinding[]
): ContradictionFinding[] {
  const quoteLower = (ev.claimQuote || '').toLowerCase();
  const fnLower = (ev.sourceFilename || '').toLowerCase();
  const timeMatch = (ev.time || ev.dateRaw || ev.claimQuote || '').match(/\d{1,2}:\d{2}/);
  const evTime = timeMatch ? timeMatch[0] : null;

  return contradictions.filter((c) => {
    if (c.category !== 'direct_contradiction' && c.category !== 'possible_inconsistency') {
      return false;
    }
    const claims = c.claims && c.claims.length > 0
      ? c.claims
      : [
          { sourceFilename: c.claimASource, originalStatement: c.claimAText, extractedValue: '' },
          { sourceFilename: c.claimBSource, originalStatement: c.claimBText, extractedValue: '' },
        ];
    return claims.some((cl) => {
      if ((cl.sourceFilename || '').toLowerCase() !== fnLower) return false;
      const clQuote = (cl.originalStatement || '').toLowerCase();
      if (clQuote && quoteLower) {
        const snippet = quoteLower.slice(0, 32);
        const clSnippet = clQuote.slice(0, 32);
        if (clQuote.includes(snippet) || quoteLower.includes(clSnippet)) return true;
      }
      if (evTime && clQuote.includes(evTime)) return true;
      return false;
    });
  });
}

export function TimelineView({
  documents,
  events,
  contradictions = [],
  rebuilding,
  errorMessage,
  onRebuildTimeline,
  onInspectDocument,
}: TimelineViewProps) {
  const [viewMode, setViewMode] = useState<'timeline' | 'overview'>('timeline');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TimelineEventCategory>('ALL');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);

  const docsById = useMemo(() => {
    const map = new Map<string, EvidenceDocument>();
    for (const d of documents) map.set(d.id, d);
    return map;
  }, [documents]);

  const uniqueDates = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => set.add(getDateFilterKey(e)));
    return Array.from(set).sort();
  }, [events]);

  const uniqueSourceFiles = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => {
      if (e.sourceFilename) set.add(e.sourceFilename);
    });
    return Array.from(set);
  }, [events]);

  const enrichedEvents = useMemo(() => {
    return events.map((ev) => ({
      event: ev,
      category: inferCategory(ev),
      linkedConflicts: findLinkedContradictions(ev, contradictions),
    }));
  }, [events, contradictions]);

  const filteredItems = useMemo(() => {
    return enrichedEvents.filter(({ event, category }) => {
      const matchDate = dateFilter === 'ALL' ? true : getDateFilterKey(event) === dateFilter;
      const matchSource = sourceFilter === 'ALL' ? true : event.sourceFilename === sourceFilter;
      const matchCategory = categoryFilter === 'ALL' ? true : category === categoryFilter;
      return matchDate && matchSource && matchCategory;
    });
  }, [enrichedEvents, dateFilter, sourceFilter, categoryFilter]);

  const chronologicalItems = useMemo(() => {
    return filteredItems
      .filter(
        ({ event }) =>
          event.dateCertainty !== 'uncertain' && !event.isoSortKey.startsWith('9999')
      )
      .sort((a, b) => a.event.isoSortKey.localeCompare(b.event.isoSortKey));
  }, [filteredItems]);

  const uncertainItems = useMemo(() => {
    return filteredItems
      .filter(
        ({ event }) =>
          event.dateCertainty === 'uncertain' || event.isoSortKey.startsWith('9999')
      )
      .sort((a, b) => a.event.isoSortKey.localeCompare(b.event.isoSortKey));
  }, [filteredItems]);

  const selectedItem = useMemo(() => {
    if (!selectedEventId) return chronologicalItems[0] || uncertainItems[0] || null;
    return (
      filteredItems.find(({ event }) => event.id === selectedEventId) ||
      chronologicalItems[0] ||
      uncertainItems[0] ||
      null
    );
  }, [selectedEventId, filteredItems, chronologicalItems, uncertainItems]);

  const totalCount = filteredItems.length;
  const confirmedDocsCount = filteredItems.filter(
    ({ event }) =>
      (event.claimType || 'document_content') === 'document_content' &&
      event.dateCertainty === 'exact'
  ).length;
  const conflictingOrUncertainCount = filteredItems.filter(
    ({ event, linkedConflicts }) =>
      event.dateCertainty === 'uncertain' || linkedConflicts.length > 0
  ).length;
  const activeCategoriesCount = new Set(filteredItems.map((i) => i.category)).size;

  const scrollTrack = (direction: 'left' | 'right') => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({
      left: direction === 'left' ? -360 : 360,
      behavior: 'smooth',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header matching clean Investigation Timeline layout */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-[#711F22] mb-1">
            <Clock className="w-3.5 h-3.5" strokeWidth={1.9} />
            <span>Phase 4 · Chronological Reconstruction</span>
          </div>
          <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
            Investigation Timeline
          </h1>
          <p className="text-sm text-[#766B60] mt-1 leading-relaxed">
            Chronological sequence of events extracted strictly from uploaded evidence. Conflicting reported times remain separate so no claim is silently overwritten.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Segmented Overview | Timeline Switcher */}
          <div
            role="tablist"
            aria-label="Timeline display mode"
            className="inline-flex items-center p-1 rounded-xl bg-[#F0E8DA] border border-[#E8DFD2]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'overview'}
              onClick={() => setViewMode('overview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'overview'
                  ? 'bg-white text-[#302D2A] shadow-sm'
                  : 'text-[#766B60] hover:text-[#302D2A]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'timeline'}
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'timeline'
                  ? 'bg-white text-[#302D2A] shadow-sm'
                  : 'text-[#766B60] hover:text-[#302D2A]'
              }`}
            >
              <ArrowRight className="w-3.5 h-3.5" />
              Timeline
            </button>
          </div>

          <button
            type="button"
            disabled={rebuilding || documents.length === 0}
            onClick={() => void onRebuildTimeline()}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 shadow-[0_1px_2px_rgba(48,45,42,0.08)]"
          >
            {rebuilding ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Extracting...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                Re-Extract Timeline ({documents.length})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Filters Bar: Date, Source Document, Event Category */}
      <div className="bg-white border border-[#E8DFD2] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter timeline by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929] cursor-pointer"
          >
            <option value="ALL">All Dates ({events.length})</option>
            {uniqueDates.map((dk) => (
              <option key={dk} value={dk}>
                {dk === 'UNDATED' ? 'Undated / Unspecified' : dk}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter timeline by source document"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929] cursor-pointer"
          >
            <option value="ALL">All Source Documents</option>
            {uniqueSourceFiles.map((fname) => (
              <option key={fname} value={fname}>
                {fname}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter timeline by event category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | TimelineEventCategory)}
            className="px-3.5 py-2 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929] cursor-pointer"
          >
            <option value="ALL">All Event Categories</option>
            {(Object.keys(CATEGORY_META) as TimelineEventCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#766B60]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#711F22]" />
            Document Content
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#C69A4A]" />
            Conflicting / Uncertain
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#867A6E]" />
            AI Interpretation
          </span>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="bg-[#C69A4A]/10 border border-[#C69A4A]/40 rounded-2xl px-5 py-3.5 text-sm text-[#302D2A]"
        >
          {errorMessage}
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E8DFD2] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
          <div className="w-12 h-12 rounded-2xl bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center mx-auto mb-4 text-[#9F2929]">
            <Clock className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
            {events.length === 0 ? 'No Chronological Events Indexed' : 'No Events Match Current Filters'}
          </h2>
          <p className="text-sm text-[#766B60] mt-1.5 max-w-md mx-auto leading-relaxed">
            Upload reports or load the Project Nightfall sample case to extract chronological events with source citations. Missing dates are never fabricated.
          </p>
        </div>
      ) : (
        <>
          {/* HORIZONTAL TIMELINE TRACK MODE (Inspired by Reference Screenshot) */}
          {viewMode === 'timeline' && (
            <div className="space-y-6">
              {chronologicalItems.length > 0 && (
                <section className="bg-white border border-[#E8DFD2] rounded-2xl p-5 sm:p-6 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display-tight text-base font-semibold text-[#302D2A]">
                        Chronological Event Track ({chronologicalItems.length})
                      </h2>
                      <p className="text-xs text-[#766B60] mt-0.5">
                        Click any event card to inspect its verbatim quote, source reference, and open the original document.
                      </p>
                    </div>

                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label="Scroll timeline left"
                        onClick={() => scrollTrack('left')}
                        className="w-8 h-8 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] flex items-center justify-center text-[#302D2A] cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Scroll timeline right"
                        onClick={() => scrollTrack('right')}
                        className="w-8 h-8 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] flex items-center justify-center text-[#302D2A] cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Horizontal Axis + Cards */}
                  <div
                    ref={trackRef}
                    className="overflow-x-auto pb-3 -mx-2 px-2 scroll-smooth"
                  >
                    <div className="relative flex gap-5 min-w-max pt-6">
                      {/* Horizontal Connecting Line */}
                      <div
                        aria-hidden="true"
                        className="absolute top-[9px] left-0 right-0 h-[2px] bg-[#E2D6C5]"
                      />

                      {chronologicalItems.map(({ event, category, linkedConflicts }) => {
                        const meta = CATEGORY_META[category];
                        const isSelected = selectedItem?.event.id === event.id;
                        const hasConflict = linkedConflicts.length > 0;
                        const isAi = event.claimType === 'ai_interpretation';
                        const isApprox = event.dateCertainty === 'approximate';
                        const topBarColor = hasConflict
                          ? 'bg-[#C69A4A]'
                          : isAi
                            ? 'bg-[#867A6E]'
                            : meta.barColor;
                        const nodeDotColor = hasConflict
                          ? 'bg-[#C69A4A]'
                          : isAi
                            ? 'bg-[#867A6E]'
                            : meta.dotColor;

                        return (
                          <div
                            key={event.id}
                            className="relative w-[300px] sm:w-[320px] shrink-0 flex flex-col"
                          >
                            {/* Circular Node on the Horizontal Axis */}
                            <span
                              aria-hidden="true"
                              className={`w-3.5 h-3.5 rounded-full border-2 border-white ring-2 absolute -top-[21px] left-1/2 -translate-x-1/2 z-10 ${nodeDotColor} ${
                                isSelected ? 'ring-[#302D2A]/35 scale-110' : 'ring-[#E8DFD2]'
                              }`}
                            />

                            <button
                              type="button"
                              onClick={() => setSelectedEventId(event.id)}
                              className={`text-left w-full flex-1 rounded-xl bg-white border transition-all overflow-hidden flex flex-col justify-between cursor-pointer ${
                                isSelected
                                  ? 'border-[#711F22] shadow-[0_6px_18px_rgba(48,45,42,0.1)] ring-2 ring-[#711F22]/15'
                                  : 'border-[#E8DFD2] hover:border-[#D6C3A1] shadow-[0_2px_6px_rgba(48,45,42,0.04)]'
                              }`}
                            >
                              {/* Thin Top Accent Bar matching Screenshot */}
                              <div className={`h-[3px] w-full ${topBarColor}`} />

                              <div className="p-4 flex flex-col flex-1 justify-between gap-3.5">
                                <div className="space-y-2.5">
                                  <div className="flex items-start gap-3">
                                    <div
                                      className={`w-9 h-9 rounded-lg ${meta.iconBg} ${meta.iconColor} flex items-center justify-center shrink-0`}
                                    >
                                      {renderCategoryIcon(category)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <h3 className="text-sm font-semibold text-[#302D2A] leading-snug line-clamp-2">
                                        {event.title}
                                      </h3>
                                      <p className="text-xs font-mono text-[#766B60] mt-0.5 tabular-nums">
                                        {formatNormalizedTimestamp(
                                          event.isoSortKey,
                                          event.dateCertainty,
                                          event.dateRaw
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  <p className="text-xs text-[#766B60] leading-relaxed line-clamp-2">
                                    {event.description}
                                  </p>
                                </div>

                                <div className="space-y-2.5 pt-1">
                                  {/* Bottom Tags echoing Screenshot */}
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="px-2 py-0.5 rounded-md bg-[#F7F2E9] border border-[#E8DFD2] text-[#302D2A] font-medium">
                                      {meta.label}
                                    </span>

                                    <span
                                      className={`px-2 py-0.5 rounded-md font-medium ${
                                        event.dateCertainty === 'exact'
                                          ? 'bg-[#F9F4EA] text-[#4F1417]'
                                          : 'bg-[#FBF6EC] text-[#8F6A26]'
                                      }`}
                                    >
                                      {event.dateCertainty === 'exact'
                                        ? 'exact time'
                                        : isApprox
                                          ? 'approximate'
                                          : 'uncertain'}
                                    </span>

                                    {hasConflict && (
                                      <span className="px-2 py-0.5 rounded-md bg-[#F9EFEF] border border-[#E7CECE] text-[#9F2929] font-medium">
                                        conflicting claim
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0E8DA] text-[11px] text-[#766B60]">
                                    <span className="truncate font-mono">{event.sourceFilename}</span>
                                    <span className="shrink-0 font-mono text-[#711F22]">
                                      {event.pageRef}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Event Evidence Inspector Panel */}
                  {selectedItem && (
                    <div className="rounded-xl bg-[#FCF9F4] border border-[#E8DFD2] p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-[#E8DFD2]">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#711F22]">
                              {selectedItem.event.claimType === 'ai_interpretation'
                                ? 'AI Interpretation — Analytical Note'
                                : 'Confirmed Document Content'}
                            </span>
                            <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                            <span className="font-medium text-[#302D2A]">
                              {CATEGORY_META[selectedItem.category].label}
                            </span>
                            {selectedItem.event.location && (
                              <>
                                <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                                <span className="inline-flex items-center gap-1 text-[#766B60]">
                                  <MapPin className="w-3 h-3 text-[#9F2929]" />
                                  {selectedItem.event.location}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                            {selectedItem.event.title}
                          </h3>
                          <p className="text-xs font-mono text-[#766B60] tabular-nums">
                            Source Reported Date/Time: <strong className="text-[#302D2A]">{selectedItem.event.dateRaw}</strong>
                            {' · '}
                            Normalized: {formatNormalizedTimestamp(selectedItem.event.isoSortKey, selectedItem.event.dateCertainty)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onInspectDocument(
                              selectedItem.event.documentId,
                              selectedItem.event.pageRef
                            )
                          }
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Open Original Evidence
                          <ExternalLink className="w-3 h-3 opacity-85" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-8 bg-white border border-[#E8DFD2] rounded-xl p-4 space-y-1.5">
                          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#302D2A] uppercase tracking-wider">
                            <Quote className="w-3 h-3 text-[#711F22]" />
                            Original Verbatim Statement
                          </p>
                          <blockquote className="text-sm text-[#302D2A] leading-relaxed italic">
                            “{selectedItem.event.claimQuote}”
                          </blockquote>
                        </div>

                        <div className="lg:col-span-4 bg-white border border-[#E8DFD2] rounded-xl p-4 flex items-center gap-3">
                          <FileTypeEmblem
                            fileType={docsById.get(selectedItem.event.documentId)?.fileType || 'TXT'}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-[#766B60] uppercase tracking-wider">
                              Source Reference
                            </p>
                            <p className="text-xs font-semibold text-[#302D2A] truncate mt-0.5">
                              {selectedItem.event.sourceFilename}
                            </p>
                            <p className="text-xs font-mono text-[#711F22] mt-0.5 tabular-nums">
                              {selectedItem.event.evidenceId} · {selectedItem.event.pageRef}
                            </p>
                          </div>
                        </div>
                      </div>

                      {selectedItem.linkedConflicts.length > 0 && (
                        <div className="bg-[#FBF6EC] border border-[#E7D9C3] rounded-xl p-4 flex items-start gap-2.5 text-xs text-[#302D2A]">
                          <Scale className="w-4 h-4 text-[#C69A4A] shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="font-semibold">
                              Separate Conflicting Claim Recorded ({selectedItem.linkedConflicts[0].findingId || 'Flagged'})
                            </p>
                            <p className="text-[#766B60] leading-relaxed">
                              {selectedItem.linkedConflicts[0].title}. This event is preserved separately from other sources’ reported times — the timeline does not resolve or average conflicting accounts.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Bottom 4-Column Summary Strip (Directly Matching Reference Screenshot) */}
              <section
                aria-label="Timeline metrics summary"
                className="bg-white border border-[#E8DFD2] rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] grid grid-cols-2 md:grid-cols-4 gap-6 text-center"
              >
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#302D2A] tabular-nums">
                    {totalCount}
                  </p>
                  <p className="text-xs text-[#766B60] mt-1">Total Events</p>
                </div>
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#711F22] tabular-nums">
                    {confirmedDocsCount}
                  </p>
                  <p className="text-xs text-[#766B60] mt-1">Exact Document Logs</p>
                </div>
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#8F6A26] tabular-nums">
                    {conflictingOrUncertainCount}
                  </p>
                  <p className="text-xs text-[#766B60] mt-1">Conflicting / Uncertain</p>
                </div>
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#9F2929] tabular-nums">
                    {activeCategoriesCount}
                  </p>
                  <p className="text-xs text-[#766B60] mt-1">Categories</p>
                </div>
              </section>
            </div>
          )}

          {/* OVERVIEW VERTICAL LIST MODE */}
          {viewMode === 'overview' && (
            <div className="space-y-6">
              {chronologicalItems.length > 0 && (
                <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[#E8DFD2]">
                    <div>
                      <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                        Dated Chronological Sequence ({chronologicalItems.length})
                      </h2>
                      <p className="text-xs text-[#766B60] mt-0.5">
                        Ordered chronologically with separate entries for differing reported times.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#766B60]">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#711F22]" />
                        Exact Timestamp
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CircleDot className="w-3.5 h-3.5 text-[#9F2929]" />
                        Approximate Time
                      </span>
                    </div>
                  </div>

                  <ol className="relative space-y-5 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-[#E8DFD2]">
                    {chronologicalItems.map(({ event, category, linkedConflicts }) => {
                      const isExpanded = expandedId === event.id;
                      const meta = CATEGORY_META[category];
                      const hasConflict = linkedConflicts.length > 0;
                      return (
                        <li key={event.id} className="relative pl-9">
                          <span
                            aria-hidden="true"
                            className={`absolute left-[3px] top-2.5 w-[17px] h-[17px] rounded-full border-2 ${
                              hasConflict
                                ? 'bg-[#FEFCF8] border-[#C69A4A]'
                                : event.dateCertainty === 'approximate'
                                  ? 'bg-[#FEFCF8] border-[#9F2929]'
                                  : 'bg-[#711F22] border-[#711F22]'
                            }`}
                          />

                          <div className="rounded-xl border border-[#E8DFD2] bg-[#FCF9F4]/60 hover:bg-[#F7F2E9]/80 transition-colors p-4 sm:p-5">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                              <div className="lg:col-span-3 space-y-1">
                                <p className="font-mono text-sm font-semibold text-[#302D2A] tabular-nums">
                                  {formatNormalizedTimestamp(
                                    event.isoSortKey,
                                    event.dateCertainty,
                                    event.dateRaw
                                  )}
                                </p>
                                <p className="text-xs text-[#766B60]">
                                  Reported: <span className="font-medium text-[#302D2A]">{event.dateRaw}</span>
                                </p>
                                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                                  <span className="px-2 py-0.5 rounded bg-white border border-[#E8DFD2] text-[#302D2A]">
                                    {meta.label}
                                  </span>
                                  {hasConflict && (
                                    <span className="px-2 py-0.5 rounded bg-[#F9EFEF] border border-[#E7CECE] text-[#9F2929] font-medium">
                                      Conflicting Claim
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="lg:col-span-6 space-y-1.5">
                                <p className="text-[11px] font-medium text-[#711F22]">
                                  {event.claimType === 'ai_interpretation'
                                    ? 'AI Interpretation'
                                    : 'Confirmed Document Content'}
                                </p>
                                <h3 className="font-display-tight text-base font-semibold text-[#302D2A]">
                                  {event.title}
                                </h3>
                                <p className="text-sm text-[#766B60] leading-relaxed">
                                  {event.description}
                                </p>
                                {isExpanded && (
                                  <div className="mt-3 p-4 rounded-xl bg-white border border-[#E8DFD2] space-y-2">
                                    <p className="text-xs font-semibold text-[#302D2A]">
                                      Original Verbatim Statement · {event.sourceFilename} ({event.pageRef})
                                    </p>
                                    <blockquote className="text-xs text-[#766B60] italic leading-relaxed bg-[#F7F2E9] px-3.5 py-2.5 rounded-lg">
                                      “{event.claimQuote}”
                                    </blockquote>
                                  </div>
                                )}
                              </div>

                              <div className="lg:col-span-3 flex flex-col items-start lg:items-end justify-between gap-2.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E8DFD2]">
                                <div className="lg:text-right min-w-0">
                                  <p className="text-xs font-semibold text-[#302D2A] truncate max-w-[230px]">
                                    {event.sourceFilename}
                                  </p>
                                  <p className="text-xs font-mono text-[#766B60] mt-0.5 tabular-nums">
                                    {event.evidenceId} · {event.pageRef}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setExpandedId(isExpanded ? null : event.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] cursor-pointer"
                                  >
                                    {isExpanded ? (
                                      <>
                                        Hide Quote <ChevronUp className="w-3.5 h-3.5 text-[#711F22]" />
                                      </>
                                    ) : (
                                      <>
                                        Inspect Quote <ChevronDown className="w-3.5 h-3.5 text-[#711F22]" />
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onInspectDocument(event.documentId, event.pageRef)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#711F22] hover:bg-[#5A171A] text-white text-xs font-medium cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Open Source
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}
            </div>
          )}

          {/* Strictly Isolated Uncertain or Incomplete Dates Section */}
          {uncertainItems.length > 0 && (
            <section className="bg-white border border-[#E7D9C3] rounded-2xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-5">
              <div className="flex items-start gap-2.5 pb-4 border-b border-[#E8DFD2]">
                <AlertTriangle className="w-5 h-5 text-[#C69A4A] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                    Uncertain or Incomplete Dates ({uncertainItems.length})
                  </h2>
                  <p className="text-xs text-[#766B60] mt-0.5 leading-relaxed">
                    Kept separate from the verified chronological track because the original source expresses ambiguity, missing timestamps, or unverified timeframes.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {uncertainItems.map(({ event, category }) => {
                  const meta = CATEGORY_META[category];
                  return (
                    <article
                      key={event.id}
                      className="rounded-xl border border-[#E7D9C3] bg-[#FCF8F0] p-4 sm:p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-medium text-[#8F6A26]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Uncertain / Incomplete
                          </span>
                          <span className="text-[#766B60]">{meta.label}</span>
                        </div>
                        <h3 className="font-display-tight text-base font-semibold text-[#302D2A]">
                          {event.title}
                        </h3>
                        <p className="text-xs font-mono text-[#766B60]">
                          Source Date: <strong className="text-[#302D2A]">{event.dateRaw}</strong>
                        </p>
                        <blockquote className="text-xs text-[#302D2A] italic leading-relaxed bg-white border border-[#E8DFD2] px-3 py-2 rounded-lg">
                          “{event.claimQuote}”
                        </blockquote>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7D9C3]/60">
                        <span className="text-xs font-mono text-[#766B60] truncate">
                          {event.sourceFilename} · {event.pageRef}
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspectDocument(event.documentId, event.pageRef)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#711F22] hover:bg-[#5A171A] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                        >
                          Open Source
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
