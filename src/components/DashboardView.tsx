import {
  FileUp,
  FolderSearch,
  AlertTriangle,
  Clock,
  FileText,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Scale,
  BookOpenCheck,
} from 'lucide-react';
import type {
  ActivityEntry,
  ContradictionFinding,
  EvidenceDocument,
  NavSection,
  TimelineEvent,
} from '../types';
import { FileTypeEmblem } from './FileTypeEmblem';
import { StarkEmblem } from './StarkEmblem';

interface DashboardViewProps {
  documents: EvidenceDocument[];
  timelineEvents: TimelineEvent[];
  contradictions: ContradictionFinding[];
  activities: ActivityEntry[];
  demoLoaded: boolean;
  loadingDemo: boolean;
  syncingWorkspace?: boolean;
  onLoadDemo: () => void;
  onClearDemo: () => void;
  onNavigate: (section: NavSection) => void;
  onInspectDocument: (docId: string, pageRef?: string) => void;
}

export function DashboardView({
  documents,
  timelineEvents,
  contradictions,
  activities,
  demoLoaded,
  loadingDemo,
  syncingWorkspace = false,
  onLoadDemo,
  onClearDemo,
  onNavigate,
  onInspectDocument,
}: DashboardViewProps) {
  const totalDocs = documents.length;
  const processedDocs = documents.filter((d) => d.status === 'processed').length;
  const demoCount = documents.filter((d) => d.isDemo).length;
  const userCount = totalDocs - demoCount;
  const eventsCount = timelineEvents.length;
  const contradictionsCount = contradictions.length;
  const unreviewedCount = contradictions.filter(
    (c) =>
      c.verificationStatus === 'under_review' ||
      c.verificationStatus === 'unreviewed' ||
      c.verificationStatus === 'requires_more_evidence' ||
      c.verificationStatus === 'needs_followup'
  ).length;
  const confirmedCount = contradictions.filter(
    (c) => c.verificationStatus === 'verified' || c.verificationStatus === 'confirmed_conflict'
  ).length;

  return (
    <div className="space-y-8">
      {/* Welcome Command Desk — Asymmetric Editorial Split */}
      <section className="relative overflow-hidden bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(48,45,42,0.04)]">
        <div
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, #711F22 0%, #9F2929 35%, #C69A4A 75%, #E7D9C3 100%)',
          }}
          aria-hidden="true"
        />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-stretch">
          <div className="xl:col-span-8 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-[#711F22] mb-3.5">
                <StarkEmblem size="sm" />
                <span className="font-mono tracking-[0.08em] text-[11px] font-semibold text-[#8F6A26] uppercase">
                  Intelligence Beyond the Evidence.
                </span>
                {demoCount > 0 && (
                  <>
                    <span className="text-[#E8DFD2]" aria-hidden="true">·</span>
                    <span className="text-[#9F2929]">
                      Project Nightfall sample dataset active ({demoCount} fictional files)
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display-tight text-2xl sm:text-3xl lg:text-[2.125rem] font-semibold text-[#302D2A] leading-[1.18]">
                Organize primary records, map chronologies, and verify conflicts
              </h1>

              <p className="mt-3 text-sm sm:text-[15px] text-[#766B60] leading-relaxed max-w-2xl">
                Ingest PDF reports, witness depositions, transcripts, and photographic evidence to extract verifiable facts, surface cross-document discrepancies, and assemble cited investigation dossiers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="stark-btn-press inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] border border-[#C69A4A]/35 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer shadow-[0_3px_10px_rgba(113,31,34,0.18)]"
              >
                <FileUp className="w-4 h-4 text-[#E7D9C3]" strokeWidth={1.75} />
                Upload Evidence
              </button>

              <button
                type="button"
                onClick={onLoadDemo}
                disabled={loadingDemo}
                className="stark-btn-press inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E7D9C3] text-[#302D2A] text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4 text-[#C69A4A]" strokeWidth={1.75} />
                {loadingDemo
                  ? 'Loading Competition Demo...'
                  : demoLoaded
                    ? 'Reset Competition Demo'
                    : 'Competition Demo Mode (Nightfall)'}
              </button>

              {demoLoaded && (
                <button
                  type="button"
                  onClick={onClearDemo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#766B60] hover:text-[#302D2A] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Exit Demo Mode
                </button>
              )}
            </div>
          </div>

          {/* Right Ledger Breakdown (Real Counts, Zero Fake Scores) */}
          <div className="xl:col-span-4 bg-[#F7F2E9]/75 border border-[#E8DFD2] rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#302D2A] pb-3 border-b border-[#E8DFD2]">
                Case Workspace Ledger
              </p>
              <dl className="divide-y divide-[#E8DFD2] text-xs mt-1">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#766B60]">User-Uploaded Files</dt>
                  <dd className="font-mono font-medium text-[#302D2A] tabular-nums">{userCount}</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#766B60]">Sample Demo Files</dt>
                  <dd className="font-mono font-medium text-[#8F6A26] tabular-nums">{demoCount}</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#766B60]">Confirmed Conflicts</dt>
                  <dd className="font-mono font-medium text-[#711F22] tabular-nums">{confirmedCount}</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#766B60]">Pending Human Review</dt>
                  <dd className="font-mono font-medium text-[#302D2A] tabular-nums">{unreviewedCount}</dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('contradictions')}
              className="mt-4 w-full inline-flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white hover:bg-[#F0E8DA]/70 border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Scale className="w-3.5 h-3.5 text-[#711F22]" />
                Review Contradictions
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#766B60]" />
            </button>
          </div>
        </div>
      </section>

      {/* Competition Demonstration Mode Guided Sequence (Active when Project Nightfall is loaded) */}
      {demoLoaded && (
        <section
          aria-label="Competition Demonstration Sequence"
          className="bg-white border border-[#E8DFD2] rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E8DFD2]">
            <div>
              <p className="text-xs font-medium text-[#8F6A26]">
                Competition Demonstration Mode · Fictional Case: Project Nightfall
              </p>
              <h2 className="font-display-tight text-lg font-semibold text-[#302D2A] mt-0.5">
                5-Minute Judge Walkthrough Sequence
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors whitespace-nowrap cursor-pointer"
            >
              Project Brief & Architecture
              <ArrowRight className="w-3.5 h-3.5 text-[#711F22]" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                step: '01. Multi-Report Intake',
                note: 'Review or upload PDF, DOCX, TXT & JPG files together',
                action: () => onNavigate('upload'),
              },
              {
                step: '02. Text & Entities',
                note: 'Inspect extracted people, dates, plates & page markers',
                action: () => {
                  const frame = documents.find((d) => d.evidenceId === 'EV-NF-004') || documents[0];
                  if (frame) onInspectDocument(frame.id);
                  else onNavigate('intelligence');
                },
              },
              {
                step: '03. AI Summaries',
                note: 'Compare source quotes against separated AI leads',
                action: () => {
                  const doc1 = documents.find((d) => d.evidenceId === 'EV-NF-001') || documents[0];
                  if (doc1) onInspectDocument(doc1.id);
                  else onNavigate('intelligence');
                },
              },
              {
                step: '04. Ordered Timeline',
                note: 'Explore normalized timestamps & uncertain dates',
                action: () => onNavigate('timeline'),
              },
              {
                step: '05. Contradictions',
                note: 'Compare 22:15 Pier 4 vs. 22:18 Rail Exit vs. Blackout',
                action: () => onNavigate('contradictions'),
              },
              {
                step: '06. Source Citations',
                note: 'Search passages & jump straight to cited pages',
                action: () => onNavigate('library'),
              },
              {
                step: '07. Ask the Evidence',
                note: 'Query grounded claims & insufficient-evidence checks',
                action: () => onNavigate('ask'),
              },
              {
                step: '08. Investigation Report',
                note: 'Compile structured dossier & export PDF or DOCX',
                action: () => onNavigate('report'),
              },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={item.action}
                className="text-left p-3.5 rounded-xl bg-[#FCF9F4] hover:bg-[#F0E8DA] border border-[#E8DFD2] transition-colors flex flex-col justify-between gap-2 cursor-pointer group"
              >
                <div>
                  <p className="text-xs font-semibold text-[#711F22] group-hover:text-[#302D2A]">
                    {item.step}
                  </p>
                  <p className="text-xs text-[#766B60] mt-1 leading-relaxed">{item.note}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#302D2A]">
                  Open Module <ArrowRight className="w-3 h-3 text-[#711F22]" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Four Real Workspace KPI Cards */}
      {syncingWorkspace ? (
        <section aria-label="Loading metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white border border-[#E8DFD2] rounded-2xl p-6 space-y-4 animate-pulse"
            >
              <div className="h-3.5 w-28 bg-[#F0E8DA] rounded" />
              <div className="h-8 w-14 bg-[#F0E8DA] rounded" />
              <div className="h-3 w-36 bg-[#F7F2E9] rounded" />
            </div>
          ))}
        </section>
      ) : (
        <section aria-label="Workspace metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] hover:border-[#DACBB4] transition-colors">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-[#766B60]">Total Documents</span>
              <div className="w-8 h-8 rounded-lg bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center text-[#711F22]">
                <FileText className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <p className="font-mono text-3xl font-medium text-[#302D2A] tabular-nums tracking-tight">
              {totalDocs}
            </p>
            <p className="mt-2.5 text-xs text-[#766B60]">
              {totalDocs === 0
                ? 'Awaiting first file ingestion'
                : `${userCount} uploaded · ${demoCount} sample demo`}
            </p>
          </div>

          <div className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] hover:border-[#DACBB4] transition-colors">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-[#766B60]">Processed Records</span>
              <div className="w-8 h-8 rounded-lg bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center text-[#711F22]">
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <p className="font-mono text-3xl font-medium text-[#302D2A] tabular-nums tracking-tight">
              {processedDocs}
            </p>
            <p className="mt-2.5 text-xs text-[#766B60]">
              {processedDocs === 0
                ? 'No text indexed yet'
                : 'Extracted text, entities & facts ready'}
            </p>
          </div>

          <div className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] hover:border-[#DACBB4] transition-colors">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-[#766B60]">Extracted Events</span>
              <div className="w-8 h-8 rounded-lg bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center text-[#711F22]">
                <Clock className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <p className="font-mono text-3xl font-medium text-[#302D2A] tabular-nums tracking-tight">
              {eventsCount}
            </p>
            <p className="mt-2.5 text-xs text-[#766B60]">
              {eventsCount === 0
                ? 'No chronological claims parsed'
                : `${timelineEvents.filter((e) => e.dateCertainty !== 'exact').length} uncertain or approx.`}
            </p>
          </div>

          <div className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] hover:border-[#DACBB4] transition-colors">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-[#766B60]">Potential Contradictions</span>
              <div className="w-8 h-8 rounded-lg bg-[#FBF6EC] border border-[#E8DFD2] flex items-center justify-center text-[#C69A4A]">
                <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <p className="font-mono text-3xl font-medium text-[#302D2A] tabular-nums tracking-tight">
              {contradictionsCount}
            </p>
            <p className="mt-2.5 text-xs text-[#766B60]">
              {contradictionsCount === 0
                ? 'Compare 2+ documents to scan'
                : `${unreviewedCount} awaiting human verdict`}
            </p>
          </div>
        </section>
      )}

      {/* Recent Evidence & Recent Activity Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Evidence */}
        <section className="lg:col-span-7 bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-[#E8DFD2]">
            <div>
              <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                Recent Evidence
              </h2>
              <p className="text-xs text-[#766B60] mt-0.5">
                Open any record to review extracted text, entities, and citations
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] text-xs font-medium text-[#302D2A] transition-colors whitespace-nowrap cursor-pointer"
            >
              View Library
              <ArrowRight className="w-3.5 h-3.5 text-[#711F22]" />
            </button>
          </div>

          {documents.length === 0 ? (
            <div className="py-12 px-4 text-center my-auto">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center mx-auto mb-4 text-[#9F2929]">
                <FolderSearch className="w-6 h-6" strokeWidth={1.6} />
              </div>
              <p className="font-display text-base font-semibold text-[#302D2A]">
                No evidence records loaded yet
              </p>
              <p className="text-xs text-[#766B60] mt-1.5 max-w-sm mx-auto leading-relaxed">
                Upload PDF, DOCX, TXT, JPG, or PNG evidence to begin extraction, or load the fictional Project Nightfall archive to explore contradiction detection.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('upload')}
                  className="px-4 py-2 rounded-lg bg-[#711F22] hover:bg-[#5A171A] text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  Upload First File
                </button>
                <button
                  type="button"
                  onClick={onLoadDemo}
                  className="px-4 py-2 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A] text-xs font-medium transition-colors cursor-pointer"
                >
                  Load Project Nightfall
                </button>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8DFD2] mt-1">
              {documents.slice(0, 5).map((docItem) => (
                <li key={docItem.id}>
                  <button
                    type="button"
                    onClick={() => onInspectDocument(docItem.id)}
                    className="w-full text-left py-3.5 hover:bg-[#F7F2E9]/70 px-3 -mx-3 rounded-xl transition-colors flex items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <FileTypeEmblem fileType={docItem.fileType} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#766B60]">
                          <span className="font-mono text-[#302D2A] font-medium">
                            {docItem.evidenceId}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{docItem.fileType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{docItem.pageCount} pg</span>
                          {docItem.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#8F6A26] font-medium">Sample Demo</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-[#302D2A] truncate mt-0.5 group-hover:text-[#711F22] transition-colors">
                          {docItem.filename}
                        </p>
                        <p className="text-xs text-[#766B60] truncate mt-0.5">
                          {docItem.sourceLabel}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#711F22] whitespace-nowrap shrink-0">
                      Inspect
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Activity */}
        <section className="lg:col-span-5 bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-[#E8DFD2]">
            <div>
              <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                Investigation Log
              </h2>
              <p className="text-xs text-[#766B60] mt-0.5">
                Audit trail of ingestions, scans, and exports
              </p>
            </div>
            <BookOpenCheck className="w-4 h-4 text-[#9F2929]" strokeWidth={1.75} />
          </div>

          {activities.length === 0 ? (
            <div className="py-12 px-4 text-center my-auto">
              <p className="text-sm font-medium text-[#302D2A]">No workspace activity yet</p>
              <p className="text-xs text-[#766B60] mt-1 max-w-xs mx-auto leading-relaxed">
                Actions such as document processing, contradiction scans, and report exports will be logged chronologically here.
              </p>
            </div>
          ) : (
            <ol className="relative mt-4 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#E8DFD2]">
              {activities.slice(0, 6).map((act) => (
                <li key={act.id} className="relative pl-6">
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 w-[15px] h-[15px] rounded-full bg-white border-2 border-[#9F2929]"
                  />
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#302D2A]">{act.action}</span>
                    <span className="font-mono text-[#766B60] tabular-nums shrink-0">
                      {new Date(act.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-[#766B60] mt-0.5 leading-relaxed">{act.detail}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
