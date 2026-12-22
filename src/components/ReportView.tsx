import { useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, Loader2, Sparkles, BookCheck, AlertTriangle } from 'lucide-react';
import type {
  ContradictionFinding,
  EvidenceDocument,
  StructuredReport,
  TimelineEvent,
} from '../types';
import { exportReportAsDocx, exportReportAsPdf } from '../lib/reportExport';

interface ReportViewProps {
  documents: EvidenceDocument[];
  timelineEvents: TimelineEvent[];
  contradictions: ContradictionFinding[];
  activeReport: StructuredReport | null;
  generating: boolean;
  errorMessage: string | null;
  onGenerateReport: (caseName: string, title: string) => Promise<void>;
  onLogExport: (format: 'PDF' | 'DOCX', title: string) => Promise<void>;
}

export function ReportView({
  documents,
  timelineEvents,
  contradictions,
  activeReport,
  generating,
  errorMessage,
  onGenerateReport,
  onLogExport,
}: ReportViewProps) {
  const defaultCase =
    documents.find((d) => !d.isDemo)?.caseName ||
    documents[0]?.caseName ||
    'Project Nightfall (Sample Demo)';

  const [caseName, setCaseName] = useState(defaultCase);
  const [reportTitle, setReportTitle] = useState(`Investigation Summary — ${defaultCase}`);
  const [exportingFormat, setExportingFormat] = useState<'PDF' | 'DOCX' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    setCaseName((prev) =>
      prev === 'Project Nightfall (Sample Demo)' || !prev.trim() ? defaultCase : prev
    );
    setReportTitle((prev) =>
      prev === 'Investigation Summary — Project Nightfall (Sample Demo)' || !prev.trim()
        ? `Investigation Summary — ${defaultCase}`
        : prev
    );
  }, [defaultCase]);

  const handleDownloadPdf = async () => {
    if (!activeReport) return;
    setExportingFormat('PDF');
    setExportError(null);
    try {
      exportReportAsPdf(activeReport);
      try {
        await onLogExport('PDF', activeReport.title);
      } catch {
        // Activity logging failure should not mark a completed file download as failed
      }
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `PDF export failed: ${err.message}`
          : 'PDF export failed unexpectedly. Please try regenerating the report.'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadDocx = async () => {
    if (!activeReport) return;
    setExportingFormat('DOCX');
    setExportError(null);
    try {
      await exportReportAsDocx(activeReport);
      try {
        await onLogExport('DOCX', activeReport.title);
      } catch {
        // Ignore activity log failure after successful export
      }
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `DOCX export failed: ${err.message}`
          : 'DOCX export failed unexpectedly. Please try regenerating the report.'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#711F22] mb-1.5">Dossier Compilation</p>
          <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
            Investigation Report & Export
          </h1>
          <p className="text-sm text-[#766B60] mt-1 leading-relaxed">
            Synthesize key findings, source references, chronological events, and unresolved inconsistencies into an exportable PDF or DOCX dossier.
          </p>
        </div>

        {activeReport && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-[0_1px_2px_rgba(48,45,42,0.08)]"
            >
              <FileDown className="w-4 h-4" />
              {exportingFormat === 'PDF' ? 'Generating PDF...' : 'Download PDF'}
            </button>
            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => void handleDownloadDocx()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#711F22]" />
              {exportingFormat === 'DOCX' ? 'Generating DOCX...' : 'Download DOCX'}
            </button>
          </div>
        )}
      </div>

      {/* Report Configuration */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="report-title-input" className="block text-xs font-semibold text-[#302D2A] mb-1.5">
              Report Title
            </label>
            <input
              id="report-title-input"
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
            />
          </div>
          <div>
            <label htmlFor="report-case-input" className="block text-xs font-semibold text-[#302D2A] mb-1.5">
              Case / Dossier Reference
            </label>
            <input
              id="report-case-input"
              type="text"
              value={caseName}
              onChange={(e) => setCaseName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs text-[#766B60] font-mono tabular-nums">
            Scope: {documents.length} source(s) · {timelineEvents.length} timeline event(s) ·{' '}
            {contradictions.length} contradiction finding(s)
          </p>
          <button
            type="button"
            disabled={generating || documents.length === 0}
            onClick={() => void onGenerateReport(caseName, reportTitle)}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Synthesizing Report...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {activeReport ? 'Regenerate Report' : 'Generate Investigation Report'}
              </>
            )}
          </button>
        </div>
      </section>

      {(errorMessage || exportError) && (
        <div
          role="alert"
          className="bg-[#C69A4A]/10 border border-[#C69A4A]/40 rounded-2xl px-5 py-3.5 text-sm text-[#302D2A] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-[#C69A4A] shrink-0 mt-0.5" />
          <span>{exportError || errorMessage}</span>
        </div>
      )}

      {generating ? (
        <div className="bg-white border border-[#E8DFD2] rounded-2xl p-8 space-y-5 animate-pulse">
          <div className="h-6 w-1/2 bg-[#F0E8DA] rounded" />
          <div className="h-4 w-1/3 bg-[#F7F2E9] rounded" />
          <div className="space-y-2.5 pt-4">
            <div className="h-3.5 w-full bg-[#F7F2E9] rounded" />
            <div className="h-3.5 w-11/12 bg-[#F7F2E9] rounded" />
            <div className="h-3.5 w-4/5 bg-[#F7F2E9] rounded" />
          </div>
        </div>
      ) : !activeReport ? (
        <div className="bg-white border border-[#E8DFD2] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(48,45,42,0.03)]">
          <div className="w-12 h-12 rounded-2xl bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center mx-auto mb-4 text-[#9F2929]">
            <BookCheck className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <p className="font-display-tight text-lg font-semibold text-[#302D2A]">
            No Investigation Report Compiled Yet
          </p>
          <p className="text-sm text-[#766B60] mt-1.5 max-w-md mx-auto leading-relaxed">
            Click “Generate Investigation Report” above to compile an AI-synthesized summary paired with your timeline, contradictions, and source citations—ready for PDF or DOCX download.
          </p>
        </div>
      ) : (
        <article className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-8">
          <header className="pb-6 border-b border-[#E8DFD2]">
            <p className="text-xs font-mono text-[#711F22] mb-2">
              THE STARK FILES · STRUCTURED INVESTIGATION DOSSIER
            </p>
            <h2 className="font-display-tight text-2xl font-semibold text-[#302D2A]">
              {activeReport.title}
            </h2>
            <p className="text-xs text-[#766B60] mt-1.5 font-mono tabular-nums">
              Case: {activeReport.caseName} · Generated{' '}
              {new Date(activeReport.generatedAt).toLocaleString()}
            </p>
          </header>

          <section className="space-y-2">
            <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              1. Executive Summary
            </h3>
            <p className="text-sm text-[#302D2A] leading-relaxed">
              {activeReport.executiveSummary}
            </p>
            <p className="text-xs text-[#766B60] italic">{activeReport.methodologyNote}</p>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#E8DFD2]">
            <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              2. Key Findings & Citations
            </h3>
            <ul className="space-y-3">
              {activeReport.keyFindings.map((kf, idx) => (
                <li key={idx} className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-4">
                  <p className="text-xs font-semibold mb-1 text-[#711F22]">
                    {kf.distinction === 'verified_fact'
                      ? 'Extracted Source Fact'
                      : 'AI Synthesis — Requires Verification'}
                  </p>
                  <p className="text-sm font-medium text-[#302D2A]">{kf.finding}</p>
                  <p className="text-xs font-mono text-[#766B60] mt-1.5">
                    Citations: {kf.citations}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#E8DFD2]">
            <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              3. Chronological Timeline ({activeReport.timelineOverview.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E8DFD2] text-[#766B60]">
                    <th className="py-2.5 pr-4">Date / Time</th>
                    <th className="py-2.5 pr-4">Certainty</th>
                    <th className="py-2.5 pr-4">Event</th>
                    <th className="py-2.5">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2]">
                  {activeReport.timelineOverview.map((ev, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-4 font-mono text-[#302D2A] whitespace-nowrap">
                        {ev.dateRaw}
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-[#766B60]">{ev.certainty}</td>
                      <td className="py-2.5 pr-4 text-[#302D2A]">{ev.event}</td>
                      <td className="py-2.5 font-mono text-[#766B60]">{ev.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#E8DFD2]">
            <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              4. Unresolved Inconsistencies & Contradictions (
              {activeReport.unresolvedInconsistencies.length})
            </h3>
            {activeReport.unresolvedInconsistencies.length === 0 ? (
              <p className="text-sm text-[#766B60]">No contradictions recorded in workspace.</p>
            ) : (
              <ul className="space-y-3">
                {activeReport.unresolvedInconsistencies.map((c, idx) => (
                  <li
                    key={idx}
                    className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#8F6A26] capitalize">
                        {c.category.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono text-[#766B60] capitalize">
                        Human Status: {c.verificationStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#302D2A]">{c.title}</p>
                    <p className="text-xs text-[#766B60] leading-relaxed">{c.summary}</p>
                    <p className="text-xs font-mono text-[#302D2A] pt-1">Sources: {c.sources}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2 pt-6 border-t border-[#E8DFD2]">
            <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              5. Source References ({activeReport.sourceReferences.length})
            </h3>
            <ul className="divide-y divide-[#E8DFD2] text-xs">
              {activeReport.sourceReferences.map((src) => (
                <li key={src.evidenceId} className="py-2.5 flex flex-wrap justify-between gap-2">
                  <span className="text-[#302D2A]">
                    <strong className="font-mono">{src.evidenceId}</strong> · {src.filename} (
                    {src.fileType}, {src.pageCount} pg)
                  </span>
                  <span className="text-[#766B60]">
                    {src.sourceLabel} {src.isDemo ? '· Sample Demo Data' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {activeReport.recommendedNextSteps.length > 0 && (
            <section className="space-y-2.5 pt-6 border-t border-[#E8DFD2]">
              <h3 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                6. Recommended Next Steps
              </h3>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-[#302D2A]">
                {activeReport.recommendedNextSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
