import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
  FileText,
  FileSpreadsheet,
  AlignLeft,
  Image as ImageIcon,
  ArrowRight,
  FolderPlus,
  RotateCcw,
  Clock,
} from 'lucide-react';
import type { EvidenceDocument, FileType, TimelineEvent } from '../types';
import { FileTypeEmblem } from './FileTypeEmblem';

type QueueItemStatus = 'pending' | 'processing' | 'completed' | 'failed';

interface UploadQueueItem {
  localId: string;
  targetDocId: string;
  targetEvidenceId: string;
  file: File;
  filename: string;
  fileTypeLabel: string;
  sizeBytes: number;
  progress: number;
  status: QueueItemStatus;
  errorMessage?: string;
  extractedCharCount?: number;
  pageCount?: number;
  processedDocId?: string;
}

interface UploadViewProps {
  existingCount: number;
  existingDocuments?: Array<Pick<EvidenceDocument, 'id' | 'evidenceId' | 'filename' | 'sizeBytes'>>;
  onDocumentProcessed: (doc: EvidenceDocument, events: TimelineEvent[]) => Promise<void>;
  onOpenDocument: (docId: string) => void;
}

interface ProcessApiSuccess {
  success: true;
  documentId: string;
  filename: string;
  status: 'processed';
  extractedText: string;
  charCount: number;
  message?: string;
  fileType: FileType;
  sizeBytes: number;
  pageCount: number;
  extractionMethod?: string;
  aiEnriched?: boolean;
  aiStatusNote?: string;
  summary: string;
  summaryDetails?: EvidenceDocument['summaryDetails'];
  entities: EvidenceDocument['entities'];
  facts: EvidenceDocument['facts'];
  interpretations: EvidenceDocument['interpretations'];
  classifiedEvidence?: EvidenceDocument['classifiedEvidence'];
  extractedEvents?: EvidenceDocument['extractedEvents'];
  events: Array<{
    dateRaw: string;
    time?: string;
    location?: string;
    isoSortKey: string;
    dateCertainty: 'exact' | 'approximate' | 'uncertain';
    title: string;
    description: string;
    pageRef: string;
    claimQuote: string;
  }>;
}

interface ProcessApiFailure {
  success?: false;
  error?: string | { code?: string; message?: string };
  message?: string;
}

const VALID_EXTENSIONS = ['.pdf', '.docx', '.txt', '.jpg', '.jpeg', '.png'];
const MAX_SIZE_BYTES = 15 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 60000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeUniqueEvidenceId(seqNum: number): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 4);
  return `EV-${stamp}${rand}-${String(seqNum).padStart(2, '0')}`;
}

function extractApiErrorMessage(
  payload: ProcessApiFailure | null,
  status: number,
  statusText: string
): string {
  if (payload?.error) {
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error.trim();
    }
    if (typeof payload.error === 'object' && payload.error.message) {
      const codePrefix = payload.error.code ? `[${payload.error.code}] ` : '';
      return `${codePrefix}${payload.error.message}`;
    }
  }
  if (typeof payload?.message === 'string' && payload.message.trim()) {
    return payload.message.trim();
  }
  return `Server returned HTTP ${status}${statusText ? ` (${statusText})` : ''}.`;
}

async function buildCompactImageThumbnail(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) return '';
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        URL.revokeObjectURL(url);
        resolve(dataUrl.length <= 115000 ? dataUrl : '');
      } catch {
        URL.revokeObjectURL(url);
        resolve('');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}

const SUPPORTED_FORMATS = [
  { label: 'PDF', note: 'Page-Preserved & OCR', icon: FileText },
  { label: 'DOCX', note: 'Word Depositions', icon: FileSpreadsheet },
  { label: 'TXT', note: 'Logs & Transcripts', icon: AlignLeft },
  { label: 'JPG / PNG', note: 'Visual OCR Exhibits', icon: ImageIcon },
];

export function UploadView({
  existingCount,
  existingDocuments = [],
  onDocumentProcessed,
  onOpenDocument,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const queueRef = useRef<UploadQueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [caseName, setCaseName] = useState('Active Case Dossier');
  const [sourceLabel, setSourceLabel] = useState('Primary Uploaded Record');
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [lastCompletedId, setLastCompletedId] = useState<string | null>(null);

  const setQueueSynced = (updater: (prev: UploadQueueItem[]) => UploadQueueItem[]) => {
    setQueue((prev) => {
      const next = updater(prev);
      queueRef.current = next;
      return next;
    });
  };

  const updateItem = (localId: string, patch: Partial<UploadQueueItem>) => {
    setQueueSynced((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item))
    );
  };

  const processSingleFile = async (item: UploadQueueItem) => {
    const ext = item.filename.includes('.')
      ? item.filename.slice(item.filename.lastIndexOf('.')).toLowerCase()
      : '';

    if (!VALID_EXTENSIONS.includes(ext)) {
      updateItem(item.localId, {
        status: 'failed',
        progress: 0,
        errorMessage: `Unsupported file format "${ext || 'unknown'}". Allowed formats: PDF, DOCX, TXT, JPG, PNG.`,
      });
      return;
    }

    if (item.sizeBytes === 0) {
      updateItem(item.localId, {
        status: 'failed',
        progress: 0,
        errorMessage: `File "${item.filename}" is empty (0 bytes) and cannot be processed.`,
      });
      return;
    }

    if (item.sizeBytes > MAX_SIZE_BYTES) {
      updateItem(item.localId, {
        status: 'failed',
        progress: 0,
        errorMessage: `File "${item.filename}" exceeds the 15 MB per-file upload limit.`,
      });
      return;
    }

    updateItem(item.localId, {
      status: 'processing',
      progress: 22,
      errorMessage: undefined,
    });

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const progressTimer = window.setInterval(() => {
      setQueueSynced((prev) =>
        prev.map((q) => {
          if (q.localId !== item.localId || q.status !== 'processing') return q;
          return { ...q, progress: Math.min(88, q.progress + 11) };
        })
      );
    }, 350);

    try {
      const formData = new FormData();
      // Do NOT set Content-Type manually so the browser generates the multipart/form-data boundary
      formData.append('file', item.file, item.filename);
      formData.append('originalFilename', item.filename);
      formData.append('documentId', item.targetDocId);

      const response = await fetch('/api/evidence/process', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      const rawText = await response.text();
      if (!rawText || !rawText.trim()) {
        throw new Error(
          `HTTP ${response.status} (${response.statusText || 'Empty Response'}): Document processor returned an empty body.`
        );
      }

      let parsedJson: ProcessApiSuccess | ProcessApiFailure;
      try {
        parsedJson = JSON.parse(rawText) as ProcessApiSuccess | ProcessApiFailure;
      } catch {
        const snippet = rawText.replace(/\s+/g, ' ').slice(0, 140);
        throw new Error(
          `HTTP ${response.status} (${response.statusText || 'Invalid JSON'}): Document processor returned a non-JSON response (${snippet}).`
        );
      }

      if (!response.ok || parsedJson.success === false) {
        const errMsg = extractApiErrorMessage(
          parsedJson as ProcessApiFailure,
          response.status,
          response.statusText
        );
        throw new Error(errMsg);
      }

      const result = parsedJson as ProcessApiSuccess;
      if (typeof result.extractedText !== 'string' || !result.extractedText.trim()) {
        throw new Error(`No extracted text returned for "${item.filename}".`);
      }

      updateItem(item.localId, { progress: 94 });

      const imagePreviewUrl = await buildCompactImageThumbnail(item.file);
      const originalObjectUrl =
        result.fileType === 'PDF' || result.fileType === 'JPG' || result.fileType === 'PNG'
          ? URL.createObjectURL(item.file)
          : undefined;
      const now = new Date().toISOString();
      const docId = item.targetDocId;
      const evidenceId = item.targetEvidenceId;

      const newDoc: EvidenceDocument = {
        id: docId,
        evidenceId,
        filename: result.filename || item.filename,
        fileType: result.fileType,
        sizeBytes: result.sizeBytes ?? item.sizeBytes,
        sourceLabel: sourceLabel.trim() || 'Primary Uploaded Record',
        caseName: caseName.trim() || 'Active Case Dossier',
        isDemo: false,
        status: 'processed',
        pageCount: result.pageCount || 1,
        extractionMethod: result.extractionMethod,
        extractedText: result.extractedText,
        summary: result.summary,
        summaryDetails: result.summaryDetails,
        entities: Array.isArray(result.entities) ? result.entities : [],
        facts: Array.isArray(result.facts) ? result.facts : [],
        interpretations: Array.isArray(result.interpretations) ? result.interpretations : [],
        classifiedEvidence: Array.isArray(result.classifiedEvidence) ? result.classifiedEvidence : undefined,
        extractedEvents: Array.isArray(result.extractedEvents) ? result.extractedEvents : undefined,
        aiEnriched: result.aiEnriched,
        aiStatusNote: result.aiStatusNote,
        imagePreviewUrl,
        originalObjectUrl,
        createdAt: now,
        updatedAt: now,
      };

      const newEvents: TimelineEvent[] = (result.events || []).map((ev, idx) => ({
        id: `${docId}_ev_${idx}`,
        documentId: docId,
        evidenceId,
        sourceFilename: newDoc.filename,
        pageRef: ev.pageRef || 'Page 1',
        dateRaw: ev.dateRaw || 'Date Unspecified',
        time: ev.time || undefined,
        location: ev.location || undefined,
        isoSortKey: ev.isoSortKey || '9999-12-31T23:59',
        dateCertainty: ev.dateCertainty || 'uncertain',
        title: ev.title || 'Extracted Event',
        description: ev.description || '',
        claimQuote: ev.claimQuote || ev.description || '',
        isDemo: false,
        createdAt: now,
      }));

      await onDocumentProcessed(newDoc, newEvents);

      updateItem(item.localId, {
        status: 'completed',
        progress: 100,
        extractedCharCount: result.charCount ?? result.extractedText.length,
        pageCount: newDoc.pageCount,
        processedDocId: docId,
      });
      setLastCompletedId(docId);
    } catch (err) {
      let friendlyMessage = 'Document upload or processing failed.';
      if (err instanceof DOMException && err.name === 'AbortError') {
        friendlyMessage =
          'Request timed out after 60 seconds while waiting for the document processor. Click Retry to try again.';
      } else if (err instanceof TypeError) {
        friendlyMessage =
          'Network error while connecting to the document processor (connection dropped or server unreachable). Click Retry to try again.';
      } else if (err instanceof Error && err.message) {
        friendlyMessage = err.message;
      }

      updateItem(item.localId, {
        status: 'failed',
        progress: 0,
        errorMessage: friendlyMessage,
      });
    } finally {
      window.clearTimeout(timeoutId);
      window.clearInterval(progressTimer);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const selected = Array.from(files);
    const baseOffset = existingCount + queueRef.current.length;
    const seenBatchKeys = new Set<string>();

    const items: Array<{ item: UploadQueueItem; skipReason?: string }> = selected.map((file, idx) => {
      const ext = file.name.includes('.')
        ? file.name.slice(file.name.lastIndexOf('.') + 1).toUpperCase()
        : 'FILE';
      const dedupeKey = `${file.name.trim().toLowerCase()}::${file.size}`;
      const existingDup = existingDocuments.find(
        (d) =>
          d.filename.trim().toLowerCase() === file.name.trim().toLowerCase() &&
          d.sizeBytes === file.size
      );
      const batchDup = seenBatchKeys.has(dedupeKey);
      seenBatchKeys.add(dedupeKey);

      const skipReason = existingDup
        ? `Duplicate file skipped: "${file.name}" (${formatBytes(file.size)}) is already indexed as ${existingDup.evidenceId}. Delete the existing copy first if you want to re-ingest it.`
        : batchDup
          ? `Duplicate file skipped within the same upload batch: "${file.name}".`
          : undefined;

      return {
        item: {
          localId: makeUid('q'),
          targetDocId: makeUid('doc'),
          targetEvidenceId: makeUniqueEvidenceId(baseOffset + idx + 1),
          file,
          filename: file.name,
          fileTypeLabel: ext,
          sizeBytes: file.size,
          progress: 0,
          status: skipReason ? 'failed' : 'pending',
          errorMessage: skipReason,
        },
        skipReason,
      };
    });

    setQueueSynced((prev) => [...items.map((x) => x.item), ...prev]);

    for (const entry of items) {
      if (entry.skipReason) continue;
      await processSingleFile(entry.item);
    }
  };

  const handleRetryItem = async (localId: string) => {
    const target = queueRef.current.find((q) => q.localId === localId);
    if (!target || target.status === 'processing') return;
    await processSingleFile(target);
  };

  return (
    <div className="space-y-6">
      <header className="max-w-2xl">
        <p className="text-xs font-medium text-[#711F22] mb-1.5">Evidence Ingestion</p>
        <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
          Upload Evidence
        </h1>
        <p className="text-sm text-[#766B60] mt-1.5 leading-relaxed">
          Ingest multiple documents or photographic exhibits at once. Text extraction, PDF page preservation, visual OCR, entity indexing, and timeline extraction run automatically.
        </p>
      </header>

      <div className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="case-name-input" className="block text-xs font-semibold text-[#302D2A] mb-1.5">
              Case / Dossier Name
            </label>
            <input
              id="case-name-input"
              type="text"
              value={caseName}
              onChange={(e) => setCaseName(e.target.value)}
              placeholder="e.g., Harbor Incident Archive"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
            />
          </div>
          <div>
            <label htmlFor="source-label-input" className="block text-xs font-semibold text-[#302D2A] mb-1.5">
              Source Reference / Provenance
            </label>
            <input
              id="source-label-input"
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g., Municipal Records Office · Box 14"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
            />
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group relative rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9F2929] ${
            dragActive
              ? 'border-[#711F22] bg-[#C69A4A]/15 scale-[0.995]'
              : 'border-[#DFD2BF] bg-[#FCF9F4] hover:border-[#9F2929] hover:bg-[#F7F2E9]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.jpg,.jpeg,.png"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="w-14 h-14 rounded-2xl bg-white border border-[#E8DFD2] shadow-[0_2px_6px_rgba(48,45,42,0.05)] flex items-center justify-center mx-auto mb-4 text-[#711F22] group-hover:scale-105 transition-transform">
            <UploadCloud className="w-7 h-7" strokeWidth={1.6} />
          </div>

          <h2 className="font-display-tight text-xl font-semibold text-[#302D2A]">
            {dragActive ? 'Release files to begin analysis' : 'Drop evidence files here, or click to browse'}
          </h2>
          <p className="text-sm text-[#766B60] mt-1.5 max-w-md mx-auto">
            Multi-file batch ingestion supported · Up to 15 MB per file
          </p>

          <div className="mt-6">
            <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#711F22] group-hover:bg-[#5A171A] text-white text-sm font-medium transition-colors shadow-[0_1px_2px_rgba(48,45,42,0.08)]">
              <FolderPlus className="w-4 h-4" />
              Select Evidence Files
            </span>
          </div>

          <div className="mt-8 pt-6 border-t border-[#E8DFD2] grid grid-cols-2 sm:grid-cols-4 gap-3 text-left max-w-2xl mx-auto">
            {SUPPORTED_FORMATS.map((fmt) => {
              const Icon = fmt.icon;
              return (
                <div
                  key={fmt.label}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/90 border border-[#E8DFD2]"
                >
                  <Icon className="w-4 h-4 text-[#711F22] shrink-0" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#302D2A] font-mono">{fmt.label}</p>
                    <p className="text-[11px] text-[#766B60] truncate">{fmt.note}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {queue.length > 0 && (
        <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8DFD2]">
            <div>
              <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                Ingestion & Extraction Queue
              </h2>
              <p className="text-xs text-[#766B60] mt-0.5 tabular-nums">
                {queue.filter((q) => q.status === 'completed').length} completed ·{' '}
                {queue.filter((q) => q.status === 'failed').length > 0
                  ? `${queue.filter((q) => q.status === 'failed').length} failed · `
                  : ''}
                {queue.length} total file(s)
              </p>
            </div>
            {lastCompletedId && (
              <button
                type="button"
                onClick={() => onOpenDocument(lastCompletedId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors cursor-pointer"
              >
                Inspect Latest Processed File
                <ArrowRight className="w-3.5 h-3.5 text-[#711F22]" />
              </button>
            )}
          </div>

          <ul className="divide-y divide-[#E8DFD2] mt-2">
            {queue.map((item) => (
              <li key={item.localId} className="py-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <FileTypeEmblem fileType={item.fileTypeLabel} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#302D2A] truncate">
                        {item.filename}
                      </p>
                      <p className="text-xs text-[#766B60] font-mono tabular-nums mt-0.5">
                        {item.fileTypeLabel} · {formatBytes(item.sizeBytes)}
                        {item.status === 'completed' && typeof item.extractedCharCount === 'number'
                          ? ` · ${item.extractedCharCount.toLocaleString()} chars`
                          : ''}
                        {item.status === 'completed' && item.pageCount
                          ? ` · ${item.pageCount} pg`
                          : ''}
                        {item.status === 'completed' ? ` · ${item.targetEvidenceId}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {item.status === 'pending' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#766B60]">
                        <Clock className="w-3.5 h-3.5" />
                        Pending
                      </span>
                    )}
                    {item.status === 'processing' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#711F22] tabular-nums">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Processing ({item.progress}%)
                      </span>
                    )}
                    {item.status === 'completed' && (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#711F22]">
                          <CheckCircle2 className="w-4 h-4" />
                          Completed
                        </span>
                        {item.processedDocId && (
                          <button
                            type="button"
                            onClick={() => onOpenDocument(item.processedDocId!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors cursor-pointer"
                          >
                            Inspect
                          </button>
                        )}
                      </>
                    )}
                    {item.status === 'failed' && (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8F6A26]">
                          <AlertCircle className="w-4 h-4" />
                          Failed
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleRetryItem(item.localId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C69A4A]/15 hover:bg-[#C69A4A]/25 border border-[#C69A4A]/40 text-xs font-semibold text-[#302D2A] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 text-[#C69A4A]" />
                          Retry
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Dismiss ${item.filename}`}
                      onClick={() =>
                        setQueueSynced((prev) => prev.filter((q) => q.localId !== item.localId))
                      }
                      className="p-1.5 rounded-lg text-[#766B60] hover:text-[#302D2A] hover:bg-[#F7F2E9] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {item.status === 'processing' && (
                  <div className="w-full h-1.5 bg-[#F0E8DA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#711F22] transition-all duration-300"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}

                {item.errorMessage && (
                  <p className="text-xs text-[#302D2A] bg-[#C69A4A]/10 border border-[#C69A4A]/35 rounded-xl px-3.5 py-2.5 leading-relaxed">
                    <strong className="text-[#8F6A26] mr-1.5">Error:</strong>
                    {item.errorMessage}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
