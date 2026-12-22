import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  ExternalLink,
  FolderOpen,
  LayoutGrid,
  Table2,
  FilePlus2,
  Sparkles,
  Loader2,
  FileText,
  Calendar,
} from 'lucide-react';
import type { EvidenceDocument, FileType, SearchPassageMatch } from '../types';
import { FileTypeEmblem } from './FileTypeEmblem';

interface EvidenceLibraryViewProps {
  documents: EvidenceDocument[];
  onOpenDocument: (docId: string, pageRef?: string) => void;
  onDeleteDocument: (docId: string) => Promise<void>;
  onGoToUpload: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function splitDocumentPages(doc: EvidenceDocument): Array<{ pageRef: string; content: string }> {
  const full = (doc.extractedText || '').trim();
  if (!full) return [];
  const regex = /\[([^\]]+)\]/g;
  const matches = [...full.matchAll(regex)];
  if (matches.length === 0) return [{ pageRef: 'Page 1', content: full }];

  const pages: Array<{ pageRef: string; content: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : full.length;
    const content = full.slice(start, end).trim();
    const raw = m[1].trim();
    const pageRef = /visual frame/i.test(raw) ? 'Visual Frame' : raw;
    if (content) pages.push({ pageRef, content });
  }
  return pages;
}

function buildLocalKeywordMatches(
  query: string,
  docs: EvidenceDocument[]
): SearchPassageMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const matches: SearchPassageMatch[] = [];

  for (const doc of docs) {
    const pages = splitDocumentPages(doc);
    for (const pg of pages) {
      const lower = pg.content.toLowerCase();
      const metaLower = `${doc.filename} ${doc.evidenceId} ${doc.sourceLabel}`.toLowerCase();
      const exactHit = lower.includes(q);
      const tokenHits = tokens.filter((t) => lower.includes(t) || metaLower.includes(t));

      if (!exactHit && tokenHits.length === 0) continue;

      // Center excerpt around the first matched term
      const anchorToken = exactHit ? q : tokenHits[0] || q;
      const idx = lower.indexOf(anchorToken);
      let excerpt = pg.content;
      if (pg.content.length > 360) {
        if (idx >= 0) {
          const start = Math.max(0, idx - 110);
          const end = Math.min(pg.content.length, idx + 250);
          excerpt =
            (start > 0 ? '…' : '') +
            pg.content.slice(start, end).trim() +
            (end < pg.content.length ? '…' : '');
        } else {
          excerpt = `${pg.content.slice(0, 320).trim()}…`;
        }
      }

      const score = exactHit
        ? 98
        : tokens.length > 0
          ? Math.round((tokenHits.length / tokens.length) * 90)
          : 50;

      matches.push({
        documentId: doc.id,
        evidenceId: doc.evidenceId,
        filename: doc.filename,
        fileType: doc.fileType,
        sourceLabel: doc.sourceLabel,
        pageRef: pg.pageRef,
        excerpt,
        matchType: 'keyword',
        score,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 24);
}

function renderHighlightedExcerpt(text: string, query: string): React.ReactNode {
  const tokens = Array.from(
    new Set(
      query
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 2)
    )
  );
  if (tokens.length === 0) return text;

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isHit = tokens.some((t) => part.toLowerCase() === t);
    if (!isHit) return <React.Fragment key={idx}>{part}</React.Fragment>;
    return (
      <mark
        key={idx}
        className="bg-[#C69A4A]/40 text-[#302D2A] px-0.5 rounded font-medium"
      >
        {part}
      </mark>
    );
  });
}

export function EvidenceLibraryView({
  documents,
  onOpenDocument,
  onDeleteDocument,
  onGoToUpload,
}: EvidenceLibraryViewProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'hybrid' | 'keyword' | 'semantic'>('hybrid');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FileType>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [originFilter, setOriginFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'DEMO' | 'UPLOADS'>('ALL');
  const [contentDateQuery, setContentDateQuery] = useState('');

  const [semanticMatches, setSemanticMatches] = useState<SearchPassageMatch[]>([]);
  const [semanticUsed, setSemanticUsed] = useState(false);
  const [searchingSemantic, setSearchingSemantic] = useState(false);

  const uniqueSources = useMemo(() => {
    const set = new Set<string>();
    documents.forEach((d) => {
      if (d.sourceLabel) set.add(d.sourceLabel);
    });
    return Array.from(set);
  }, [documents]);

  // Filter documents by Type, Source, Added Date/Origin, and Content Date Filter
  const provenanceFilteredDocs = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const dateToken = contentDateQuery.trim().toLowerCase();

    return documents.filter((d) => {
      if (typeFilter !== 'ALL' && d.fileType !== typeFilter) return false;
      if (sourceFilter !== 'ALL' && d.sourceLabel !== sourceFilter) return false;
      if (originFilter === 'TODAY' && !d.createdAt.startsWith(todayStr)) return false;
      if (originFilter === 'WEEK' && new Date(d.createdAt).getTime() < weekAgoMs) return false;
      if (originFilter === 'DEMO' && !d.isDemo) return false;
      if (originFilter === 'UPLOADS' && d.isDemo) return false;

      if (dateToken) {
        const entityDates = d.entities
          .filter((e) => e.category === 'date')
          .map((e) => e.value.toLowerCase())
          .join(' ');
        const hasDateHit =
          d.createdAt.toLowerCase().includes(dateToken) ||
          entityDates.includes(dateToken) ||
          d.extractedText.toLowerCase().includes(dateToken);
        if (!hasDateHit) return false;
      }

      return true;
    });
  }, [documents, typeFilter, sourceFilter, originFilter, contentDateQuery]);

  // Trigger server-side semantic/hybrid search when enabled
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || q.length < 2 || searchMode === 'keyword' || provenanceFilteredDocs.length === 0) {
      setSemanticMatches([]);
      setSemanticUsed(false);
      setSearchingSemantic(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingSemantic(true);
      try {
        const res = await fetch('/api/evidence/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: q,
            mode: searchMode,
            documents: provenanceFilteredDocs.map((d) => ({
              id: d.id,
              evidenceId: d.evidenceId,
              filename: d.filename,
              fileType: d.fileType,
              sourceLabel: d.sourceLabel,
              pageCount: d.pageCount,
              extractedText: d.extractedText,
              summary: d.summary,
            })),
          }),
        });
        const json = await res.json();
        if (res.ok && Array.isArray(json.results)) {
          setSemanticMatches(json.results);
          setSemanticUsed(Boolean(json.semanticUsed));
        }
      } catch {
        // Ignore aborted or transient search errors; instant keyword results remain active
      } finally {
        setSearchingSemantic(false);
      }
    }, 380);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchMode, provenanceFilteredDocs]);

  const localKeywordMatches = useMemo(() => {
    return buildLocalKeywordMatches(searchQuery, provenanceFilteredDocs);
  }, [searchQuery, provenanceFilteredDocs]);

  const passageResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    if (searchMode === 'keyword') return localKeywordMatches;
    if (semanticMatches.length > 0) return semanticMatches;
    return localKeywordMatches;
  }, [searchQuery, searchMode, semanticMatches, localKeywordMatches]);

  const matchedDocIdsFromSearch = useMemo(() => {
    return new Set(passageResults.map((m) => m.documentId));
  }, [passageResults]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return provenanceFilteredDocs;

    return provenanceFilteredDocs.filter((d) => {
      if (matchedDocIdsFromSearch.has(d.id)) return true;
      return (
        d.filename.toLowerCase().includes(q) ||
        d.evidenceId.toLowerCase().includes(q) ||
        d.sourceLabel.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.extractedText.toLowerCase().includes(q) ||
        d.entities.some((e) => e.value.toLowerCase().includes(q))
      );
    });
  }, [provenanceFilteredDocs, searchQuery, matchedDocIdsFromSearch]);

  const topMatchByDocId = useMemo(() => {
    const map = new Map<string, SearchPassageMatch>();
    for (const m of passageResults) {
      if (!map.has(m.documentId)) {
        map.set(m.documentId, m);
      }
    }
    return map;
  }, [passageResults]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#711F22] mb-1.5">Repository & Semantic Search</p>
          <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
            Evidence Library
          </h1>
          <p className="text-sm text-[#766B60] mt-1">
            Search across extracted document text via keyword or AI semantic similarity, filter by format, source, or date, and jump to matching pages.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#F0E8DA] rounded-xl border border-[#E8DFD2]">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-[#302D2A] shadow-sm'
                  : 'text-[#766B60] hover:text-[#302D2A]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#302D2A] shadow-sm'
                  : 'text-[#766B60] hover:text-[#302D2A]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Ledger
            </button>
          </div>

          <button
            type="button"
            onClick={onGoToUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Add Evidence
          </button>
        </div>
      </div>

      {/* Search & Multi-Facet Filters */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-5 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 relative">
            <Search className="w-4 h-4 text-[#766B60] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search extracted text, concepts, filenames, or Evidence IDs..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Search mode"
              value={searchMode}
              onChange={(e) =>
                setSearchMode(e.target.value as 'hybrid' | 'keyword' | 'semantic')
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] cursor-pointer"
            >
              <option value="hybrid">Hybrid (Keyword + Semantic)</option>
              <option value="keyword">Exact Keyword Search</option>
              <option value="semantic">Semantic Meaning Search</option>
            </select>
          </div>

          <div className="lg:col-span-3 relative">
            <Calendar className="w-4 h-4 text-[#766B60] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={contentDateQuery}
              onChange={(e) => setContentDateQuery(e.target.value)}
              placeholder="Filter by date (e.g. Nov 14, 2024-11)"
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
            {(['ALL', 'PDF', 'DOCX', 'TXT', 'JPG', 'PNG'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === t
                    ? 'bg-[#711F22] text-white'
                    : 'bg-[#F7F2E9] text-[#766B60] hover:text-[#302D2A]'
                }`}
              >
                {t === 'ALL' ? 'All Formats' : t}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929]"
            >
              <option value="ALL">All Sources</option>
              {uniqueSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by upload date or origin"
              value={originFilter}
              onChange={(e) =>
                setOriginFilter(
                  e.target.value as 'ALL' | 'TODAY' | 'WEEK' | 'DEMO' | 'UPLOADS'
                )
              }
              className="w-full px-3 py-2 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] focus:outline-none focus:border-[#9F2929]"
            >
              <option value="ALL">All Origins & Upload Dates</option>
              <option value="TODAY">Added Today</option>
              <option value="WEEK">Added Last 7 Days</option>
              <option value="UPLOADS">User Uploads Only</option>
              <option value="DEMO">Project Nightfall Demo Only</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#766B60]">
          <div className="flex items-center gap-2">
            {searchingSemantic ? (
              <span className="inline-flex items-center gap-1.5 text-[#711F22] font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Running semantic vector search...
              </span>
            ) : searchQuery.trim().length >= 2 && semanticUsed ? (
              <span className="inline-flex items-center gap-1.5 text-[#711F22] font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                Semantic + Keyword ranking active
              </span>
            ) : null}
          </div>
          <p className="font-mono tabular-nums">
            Showing {filteredDocs.length} of {documents.length} record(s)
          </p>
        </div>
      </section>

      {/* Matching Page Excerpts Panel (Visible when searching) */}
      {searchQuery.trim().length > 0 && (
        <section className="bg-white border border-[#E8DFD2] rounded-2xl p-5 sm:p-6 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DFD2]">
            <div>
              <h2 className="font-display-tight text-base font-semibold text-[#302D2A]">
                Matching Text Excerpts ({passageResults.length})
              </h2>
              <p className="text-xs text-[#766B60] mt-0.5">
                Direct passage hits linked to their original evidence document and page number.
              </p>
            </div>
          </div>

          {passageResults.length === 0 ? (
            <p className="text-sm text-[#766B60]">
              {searchingSemantic
                ? 'Searching across extracted pages...'
                : 'No matching text passages found for this query under the current filters.'}
            </p>
          ) : (
            <div className="space-y-3">
              {passageResults.map((match, idx) => (
                <article
                  key={`${match.documentId}_${match.pageRef}_${idx}`}
                  className="rounded-xl border border-[#E8DFD2] bg-[#FCF9F4] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#302D2A] tabular-nums">
                        {match.evidenceId}
                      </span>
                      <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                      <span className="font-semibold text-[#302D2A]">{match.filename}</span>
                      <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                      <span className="font-mono text-[#711F22] font-medium">
                        {match.pageRef}
                      </span>
                      <span aria-hidden="true" className="text-[#E8DFD2]">·</span>
                      <span className="text-[#766B60] tabular-nums">
                        {match.matchType === 'hybrid'
                          ? 'Keyword + Semantic'
                          : match.matchType === 'semantic'
                            ? 'Semantic Match'
                            : 'Keyword Match'}{' '}
                        ({match.score}%)
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#302D2A] leading-relaxed bg-white border border-[#E8DFD2] rounded-lg px-3.5 py-2.5">
                      {renderHighlightedExcerpt(match.excerpt, searchQuery)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDocument(match.documentId, match.pageRef)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#711F22] hover:bg-[#5A171A] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Open · {match.pageRef}
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Empty State vs Populated Grid / Table */}
      {filteredDocs.length === 0 ? (
        <section className="bg-white border border-[#E8DFD2] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
          <div className="w-12 h-12 rounded-2xl bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center mx-auto mb-4 text-[#9F2929]">
            <FolderOpen className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
            {documents.length === 0 ? 'Your Evidence Library is Empty' : 'No Matching Evidence Records'}
          </h2>
          <p className="text-sm text-[#766B60] mt-1.5 max-w-md mx-auto leading-relaxed">
            {documents.length === 0
              ? 'Upload PDF, DOCX, TXT, JPG, or PNG files to assign unique Evidence IDs and inspect extracted intelligence.'
              : 'Try clearing your search terms or resetting the format, source, and date filters.'}
          </p>
          {documents.length === 0 && (
            <button
              type="button"
              onClick={onGoToUpload}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Upload First Document
            </button>
          )}
        </section>
      ) : viewMode === 'cards' ? (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredDocs.map((docItem) => {
            const topMatch = topMatchByDocId.get(docItem.id);
            return (
              <article
                key={docItem.id}
                className="bg-white border border-[#E8DFD2] rounded-2xl p-5 shadow-[0_1px_3px_rgba(48,45,42,0.03)] hover:border-[#D6C3A1] transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileTypeEmblem fileType={docItem.fileType} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-[#766B60] font-mono tabular-nums">
                          <span className="font-semibold text-[#302D2A]">{docItem.evidenceId}</span>
                          <span aria-hidden="true">·</span>
                          <span>{docItem.fileType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{docItem.pageCount} pg</span>
                        </div>
                        <h2 className="text-sm font-semibold text-[#302D2A] truncate mt-0.5">
                          {docItem.filename}
                        </h2>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete ${docItem.filename}`}
                      onClick={() => void onDeleteDocument(docItem.id)}
                      className="p-1.5 rounded-lg text-[#766B60] hover:text-[#8F6A26] hover:bg-[#F7F2E9] transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {docItem.imagePreviewUrl && (
                    <div className="rounded-xl overflow-hidden border border-[#E8DFD2] bg-[#F7F2E9] h-32">
                      <img
                        src={docItem.imagePreviewUrl}
                        alt={docItem.filename}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {topMatch ? (
                    <div className="rounded-xl bg-[#FCF9F4] border border-[#E8DFD2] p-3 space-y-1">
                      <p className="text-[11px] font-mono font-semibold text-[#711F22]">
                        Match on {topMatch.pageRef}
                      </p>
                      <p className="text-xs text-[#302D2A] leading-relaxed line-clamp-3">
                        {renderHighlightedExcerpt(topMatch.excerpt, searchQuery)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#766B60] leading-relaxed line-clamp-3">
                      {docItem.summary}
                    </p>
                  )}
                </div>

                <div className="pt-3.5 border-t border-[#E8DFD2] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#302D2A] font-medium truncate">
                      {docItem.sourceLabel}
                    </p>
                    <p className="text-[11px] font-mono text-[#766B60] tabular-nums mt-0.5">
                      {formatSize(docItem.sizeBytes)} · {new Date(docItem.createdAt).toLocaleDateString()}
                      {docItem.isDemo ? ' · Sample Demo' : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDocument(docItem.id, topMatch?.pageRef)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#711F22]" />
                    {topMatch ? `Open (${topMatch.pageRef})` : 'Open'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="bg-white border border-[#E8DFD2] rounded-2xl shadow-[0_1px_3px_rgba(48,45,42,0.03)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8DFD2] bg-[#F7F2E9]/70 text-xs font-semibold text-[#302D2A]">
                  <th className="py-3.5 px-4 whitespace-nowrap">Evidence ID</th>
                  <th className="py-3.5 px-4">Document & Summary</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Format</th>
                  <th className="py-3.5 px-4">Source Reference</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Size</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Added</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] text-sm">
                {filteredDocs.map((docItem) => {
                  const topMatch = topMatchByDocId.get(docItem.id);
                  return (
                    <tr key={docItem.id} className="hover:bg-[#F7F2E9]/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#302D2A] whitespace-nowrap tabular-nums">
                        {docItem.evidenceId}
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="flex items-center gap-3">
                          <FileTypeEmblem fileType={docItem.fileType} size="sm" />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenDocument(docItem.id, topMatch?.pageRef)}
                              className="text-left font-semibold text-[#302D2A] hover:text-[#711F22] transition-colors cursor-pointer truncate block max-w-xs sm:max-w-sm"
                            >
                              {docItem.filename}
                            </button>
                            <p className="text-xs text-[#766B60] line-clamp-1 mt-0.5">
                              {topMatch ? `[${topMatch.pageRef}] ${topMatch.excerpt}` : docItem.summary}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[#302D2A] whitespace-nowrap">
                        {docItem.fileType} · {docItem.pageCount}p
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#766B60]">
                        <span>{docItem.sourceLabel}</span>
                        {docItem.isDemo && (
                          <span className="block text-[#8F6A26] font-medium mt-0.5">
                            Sample Demo Data
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[#766B60] text-right whitespace-nowrap tabular-nums">
                        {formatSize(docItem.sizeBytes)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[#766B60] text-right whitespace-nowrap tabular-nums">
                        {new Date(docItem.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenDocument(docItem.id, topMatch?.pageRef)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#711F22]" />
                            {topMatch ? topMatch.pageRef : 'Open'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${docItem.filename}`}
                            onClick={() => void onDeleteDocument(docItem.id)}
                            className="p-1.5 rounded-lg text-[#766B60] hover:text-[#8F6A26] hover:bg-[#F7F2E9] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
