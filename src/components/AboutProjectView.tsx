import {
  Compass,
  Target,
  AlertCircle,
  Lightbulb,
  Cpu,
  Scale,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Layers,
  Database,
  FileSearch,
  CheckCircle2,
  Code2,
  Film,
  Download,
} from 'lucide-react';
import type { NavSection } from '../types';
import { StarkEmblem } from './StarkEmblem';

interface AboutProjectViewProps {
  demoLoaded: boolean;
  loadingDemo: boolean;
  onLaunchDemo: () => void;
  onNavigate: (section: NavSection) => void;
}

const KEY_FEATURES = [
  {
    title: 'Multi-Format Evidence Ingestion & OCR',
    detail:
      'Processes PDF (page-by-page text preservation), DOCX (paragraphs + tables), UTF-8 TXT logs, and JPG/PNG exhibits (Gemini Vision OCR) with duplicate detection and per-file retry.',
  },
  {
    title: 'Fact vs. Interpretation & 7-Category Entity Extraction',
    detail:
      'Displays the original source side-by-side with AI summaries, structured entities (people, organisations, locations, dates/times, objects, events, identifiers), 4 evidence classifications, and separate AI leads.',
  },
  {
    title: 'Intelligent Horizontal Evidence Timeline',
    detail:
      'Orders events chronologically with Overview and Timeline views, date/source/category filters, separate conflicting reported times, isolated uncertain dates, and direct Open Source links.',
  },
  {
    title: '6-Dimension Cross-Document Contradiction Detector',
    detail:
      'Compares conflicting dates, times, locations, identities, sequences, and numbers on the same shared event across 2, 3, or more files—with Finding IDs, confidence levels, and inline highlighted excerpts.',
  },
  {
    title: 'Hybrid Search & Source-Grounded Ask the Evidence',
    detail:
      'Combines keyword matching and Gemini semantic embeddings to retrieve page passages, quote single-document verbatim excerpts, separate claims from AI interpretation, and refuse to guess when evidence is missing.',
  },
  {
    title: 'Formal PDF & DOCX Dossier Export',
    detail:
      'Compiles executive summaries, citations, ordered timelines, and unresolved conflicts with human review statuses into formatted downloadable PDF and DOCX reports.',
  },
];

const ARCHITECTURE_LAYERS = [
  {
    title: 'Frontend Investigation Workspace',
    stack: 'React 19 · TypeScript · Vite · Tailwind CSS v4',
    detail:
      'Responsive archival UI built with Fraunces display headings, Plus Jakarta Sans prose, and JetBrains Mono tabular telemetry across 9 specialized views.',
    icon: Layers,
  },
  {
    title: 'Document Ingestion & OCR Pipeline',
    stack: 'Express · Multer · unpdf · Mammoth · Gemini Vision',
    detail:
      'Validates file magic bytes, parses multi-page PDFs with page markers intact, extracts DOCX paragraphs/tables & UTF-8 TXT directly, and runs Vision OCR on scanned PDFs and JPG/PNG exhibits.',
    icon: FileSearch,
  },
  {
    title: 'AI Reasoning & Hybrid Search Engine',
    stack: 'Gemini 3.5 Flash Lite (Interactions API) · Gemini Embedding 2',
    detail:
      'Structured JSON-schema extraction for entities, facts vs. interpretations, normalized chronological timelines, cross-document contradiction scans, and semantic + keyword RAG Q&A.',
    icon: Cpu,
  },
  {
    title: 'Persistence & Dossier Export',
    stack: 'Cloud Firestore · Firebase Auth · Local Snapshot · jsPDF · docx',
    detail:
      'Maintains unique Evidence IDs and human verification verdicts across reloads, with client-side PDF and formatted DOCX dossier generation.',
    icon: Database,
  },
];

const TECH_STACK_GROUPS = [
  { layer: 'Frontend', tech: 'React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons' },
  { layer: 'Backend API', tech: 'Node.js, Express, Multer, unpdf, Mammoth, dotenv' },
  { layer: 'AI & Embeddings', tech: 'Google GenAI SDK, Gemini 3.5 Flash Lite, Gemini Embedding 2' },
  { layer: 'Storage & Auth', tech: 'Firebase Authentication (Google), Cloud Firestore, localStorage' },
  { layer: 'Document Export', tech: 'jsPDF (formatted PDF dossiers), docx (editable Word dossiers)' },
];

const DEMO_FLOW_STEPS = [
  {
    time: '0:00 – 0:45',
    title: 'Problem & Dashboard Overview',
    detail:
      'Launch the fictional Project Nightfall demo (EV-NF-001 through EV-NF-004: Port Log PDF, Witness DOCX, Rail Card TXT, and Pier 4 Camera Frame JPG) to inspect workspace counts and recent activity.',
    target: 'dashboard' as NavSection,
    cta: 'Open Dashboard',
  },
  {
    time: '0:45 – 1:45',
    title: 'Upload & Document Intelligence',
    detail:
      'Upload Report A and Report B TXT files together, inspect preserved page transcripts, 7-category entities, 4-class evidence labels, and separated AI leads.',
    target: 'intelligence' as NavSection,
    cta: 'Inspect Intelligence',
  },
  {
    time: '1:45 – 2:30',
    title: 'Hybrid Search & Timeline Track',
    detail:
      'Search "blackout" in Evidence Library to jump to the exact page, then open the horizontal Evidence Timeline to filter by category/source and contrast confirmed times with isolated uncertain dates.',
    target: 'timeline' as NavSection,
    cta: 'Open Timeline',
  },
  {
    time: '2:30 – 3:45',
    title: 'Contradiction Detection Ledger',
    detail:
      'Walk through the 3-source Pier 4 illumination conflict and the 22:15 vs. 22:18:47 location conflict, inspect highlighted excerpts, and record a live human verdict.',
    target: 'contradictions' as NavSection,
    cta: 'Open Contradictions',
  },
  {
    time: '3:45 – 5:00',
    title: 'Ask the Evidence & Report Export',
    detail:
      'Run the starter questions (including common facts and "Can we establish the actual arrival time?") to verify verbatim citations and epistemic refusal, then export the PDF or DOCX dossier.',
    target: 'ask' as NavSection,
    cta: 'Ask the Evidence',
  },
];

export function AboutProjectView({
  demoLoaded,
  loadingDemo,
  onLaunchDemo,
  onNavigate,
}: AboutProjectViewProps) {
  return (
    <div className="space-y-8">
      {/* Editorial Hero Header */}
      <header className="relative overflow-hidden bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(48,45,42,0.04)]">
        <div
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, #711F22 0%, #9F2929 35%, #C69A4A 75%, #E7D9C3 100%)',
          }}
          aria-hidden="true"
        />
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex items-center gap-3">
              <StarkEmblem size="lg" />
              <div>
                <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#8F6A26] uppercase">
                  Intelligence Beyond the Evidence.
                </p>
                <p className="text-xs font-medium text-[#711F22] inline-flex items-center gap-1.5 mt-0.5">
                  <Compass className="w-3.5 h-3.5 text-[#C69A4A]" />
                  Project Dossier &amp; Architecture Brief
                </p>
              </div>
            </div>
            <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A] leading-tight">
              THE STARK FILES — AI Document Intelligence
            </h1>
            <p className="text-sm sm:text-[15px] text-[#766B60] leading-relaxed">
              An AI-assisted document intelligence and investigation platform designed to help investigators, journalists, researchers, and students inspect heterogeneous records, reconstruct verified timelines, and surface cross-source contradictions without sacrificing factual provenance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={loadingDemo}
              onClick={onLaunchDemo}
              className="stark-btn-press inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] border border-[#C69A4A]/35 text-white text-sm font-medium whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-[0_3px_10px_rgba(113,31,34,0.18)]"
            >
              <Sparkles className="w-4 h-4 text-[#E7D9C3]" />
              {loadingDemo
                ? 'Loading Demo Case...'
                : demoLoaded
                  ? 'Project Nightfall Demo Active'
                  : 'Launch Project Nightfall Demo'}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('contradictions')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#302D2A] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Contradiction Detector
              <ArrowRight className="w-4 h-4 text-[#711F22]" />
            </button>
          </div>
        </div>
      </header>

      {/* Objective, Problem Statement, Proposed Solution */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <article className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-3">
          <div className="flex items-center gap-2.5 text-[#711F22]">
            <div className="w-8 h-8 rounded-lg bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              Project Objective
            </h2>
          </div>
          <p className="text-sm text-[#766B60] leading-relaxed">
            Build an end-to-end evidence intelligence workspace that transforms unorganized PDFs, Word depositions, text logs, and photographs into indexed records—preserving page numbers, ordering chronological events, flagging conflicting statements across files, and exporting formal investigation reports.
          </p>
        </article>

        <article className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-3">
          <div className="flex items-center gap-2.5 text-[#8F6A26]">
            <div className="w-8 h-8 rounded-lg bg-[#FBF6EC] border border-[#E8DFD2] flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
            <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              Problem Statement
            </h2>
          </div>
          <p className="text-sm text-[#766B60] leading-relaxed">
            Real investigations span dozens of incompatible files—scanned logs, witness statements, and camera stills—making manual timeline assembly slow and error-prone. Generic AI chatbots frequently hallucinate citations, blur direct quotes with guesses, and fail to isolate conflicting claims across multiple independent sources.
          </p>
        </article>

        <article className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-3">
          <div className="flex items-center gap-2.5 text-[#711F22]">
            <div className="w-8 h-8 rounded-lg bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center">
              <Lightbulb className="w-4 h-4" />
            </div>
            <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              Proposed Solution
            </h2>
          </div>
          <p className="text-sm text-[#766B60] leading-relaxed">
            THE STARK FILES combines deterministic multi-format text extraction, page-level provenance tracking, hybrid semantic + keyword retrieval, and structured Gemini schema reasoning. Every extracted fact, timeline event, contradiction claim, and Q&amp;A answer links straight back to its source filename and page number.
          </p>
        </article>
      </section>

      {/* Key Features */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-5">
        <div className="pb-4 border-b border-[#E8DFD2]">
          <p className="text-xs font-medium text-[#711F22]">Platform Capabilities</p>
          <h2 className="font-display-tight text-xl font-semibold text-[#302D2A] mt-0.5">
            Key Features
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {KEY_FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-4 space-y-1.5"
            >
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#711F22] shrink-0 mt-0.5" />
                <h3 className="text-sm font-semibold text-[#302D2A]">{feat.title}</h3>
              </div>
              <p className="text-xs text-[#766B60] leading-relaxed pl-6">{feat.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Key Innovation Spotlight */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E8DFD2]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FBF6EC] border border-[#E8DFD2] flex items-center justify-center text-[#C69A4A]">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8F6A26]">Core Platform Differentiator</p>
              <h2 className="font-display-tight text-xl font-semibold text-[#302D2A]">
                Key Innovation: Epistemic Cross-Document Contradiction Detection
              </h2>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[#766B60] leading-relaxed">
          <div className="space-y-3">
            <p>
              Instead of treating every numeric difference as a conflict, the engine first{' '}
              <strong className="text-[#302D2A] font-semibold">
                groups claims that describe the same shared event or entity
              </strong>{' '}
              across two, three, or more independent files (for example, Report A logging 9:00 PM, Report C observing ~9:15 PM, and Report B reporting 9:30 PM for the same delivery).
            </p>
            <p>
              Original verbatim statements are preserved untouched alongside exact filenames and page references, paired with a neutral explanation of why the accounts disagree.
            </p>
          </div>

          <div className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#302D2A]">
              Four Disciplined Finding Categories &amp; Human-in-the-Loop Gate
            </p>
            <ul className="space-y-2 text-xs text-[#766B60]">
              <li>
                <strong className="text-[#8F6A26]">Direct Contradiction:</strong> Mutually exclusive claims across verified sources (e.g., two locations at the exact same minute).
              </li>
              <li>
                <strong className="text-[#302D2A]">Possible Inconsistency:</strong> Divergent times, vehicles, or counts on a shared event requiring follow-up.
              </li>
              <li>
                <strong className="text-[#302D2A]">Missing Information:</strong> Referenced records or manifests absent from corroborating files.
              </li>
              <li>
                <strong className="text-[#302D2A]">Unverified Claim:</strong> Single-source or rumored assertions lacking independent confirmation.
              </li>
            </ul>
            <p className="text-[11px] text-[#711F22] pt-1 font-medium">
              Every finding starts as “Under Review” with a Finding ID and confidence level until an investigator marks it Verified, Requires More Evidence, or Dismissed with recorded notes.
            </p>
          </div>
        </div>
      </section>

      {/* Technical Architecture & Technology Stack */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-6">
        <div className="pb-4 border-b border-[#E8DFD2]">
          <p className="text-xs font-medium text-[#711F22]">System Blueprint</p>
          <h2 className="font-display-tight text-xl font-semibold text-[#302D2A] mt-0.5">
            Technical Architecture &amp; Technology Stack
          </h2>
        </div>

        <figure className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl overflow-hidden">
          <img
            src="/demo/stark-files-architecture.png"
            alt="THE STARK FILES actual technology architecture diagram showing React 19, Express, unpdf, mammoth, gemini-3.5-flash-lite, gemini-embedding-2, jsPDF, docx, Firebase Auth, Cloud Firestore, and localStorage"
            className="w-full h-auto block"
          />
          <figcaption className="px-4 py-3 border-t border-[#E8DFD2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#766B60]">
            <span>Actual codebase architecture — React 19, Express, Gemini API &amp; Firebase.</span>
            <a
              href="/demo/stark-files-architecture.png"
              download="the-stark-files-architecture.png"
              className="inline-flex items-center gap-1.5 text-[#711F22] hover:text-[#302D2A] font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download Diagram PNG
            </a>
          </figcaption>
        </figure>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ARCHITECTURE_LAYERS.map((layer) => {
            const Icon = layer.icon;
            return (
              <div
                key={layer.title}
                className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-xl p-5 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-[#711F22] shrink-0" />
                  <h3 className="text-sm font-semibold text-[#302D2A]">{layer.title}</h3>
                </div>
                <p className="text-xs font-mono text-[#711F22]">{layer.stack}</p>
                <p className="text-xs text-[#766B60] leading-relaxed">{layer.detail}</p>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[#E8DFD2] pt-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#302D2A]">
            <Code2 className="w-4 h-4 text-[#711F22]" />
            <span>Technology Stack Breakdown</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#E8DFD2]">
                {TECH_STACK_GROUPS.map((row) => (
                  <tr key={row.layer}>
                    <th className="py-2.5 pr-4 font-semibold text-[#302D2A] whitespace-nowrap w-40">
                      {row.layer}
                    </th>
                    <td className="py-2.5 font-mono text-[#766B60]">{row.tech}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Complete User Guide Video & Judge Demo Reel */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_8px_rgba(48,45,42,0.03)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E8DFD2]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FBF6EC] border border-[#E7D9C3] flex items-center justify-center text-[#711F22]">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#711F22]">
                1080p HD · 14 Chapters · 1 min 59 sec · Red &amp; Gold Edition
              </p>
              <h2 className="font-display-tight text-xl font-semibold text-[#302D2A]">
                Complete User Guide Video
              </h2>
            </div>
          </div>
          <a
            href="/demo/the-stark-files-user-guide.mp4"
            download="the-stark-files-user-guide.mp4"
            className="stark-btn-press inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#711F22] hover:bg-[#5A171A] border border-[#C69A4A]/35 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#E7D9C3]" />
            Download User Guide MP4 (6.0 MB)
          </a>
        </div>

        <div className="rounded-xl overflow-hidden border border-[#E8DFD2] bg-[#F7F2E9]">
          <video
            controls
            preload="metadata"
            poster="/demo/stark-files-architecture.png"
            className="w-full h-auto block"
          >
            <source src="/demo/the-stark-files-user-guide.mp4" type="video/mp4" />
            Your browser does not support embedded MP4 playback. Use the Download User Guide MP4 button above.
          </video>
        </div>

        <p className="text-xs text-[#766B60] leading-relaxed">
          Silent 14-chapter walkthrough covering workspace layout &amp; all 9 views, Dashboard command desk, multi-format upload &amp; OCR validation, Evidence Library &amp; hybrid semantic search, Document Intelligence (facts vs. leads), horizontal Evidence Timeline, 6-dimension Contradiction Detector with human verdicts, grounded Ask the Evidence citations &amp; epistemic refusal, PDF/DOCX report export, Project Nightfall exhibits, real codebase architecture, security/limitations, and a 5-step quick-start checklist.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8DFD2] text-xs text-[#766B60]">
          <span>Looking for the shorter competition reel? (1 min 09 sec · 9 slides)</span>
          <a
            href="/demo/the-stark-files-judge-demo.mp4"
            download="the-stark-files-judge-demo.mp4"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-[#711F22] font-medium transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Judge Demo MP4 (3.9 MB)
          </a>
        </div>
      </section>

      {/* 5-Minute Live Competition Demo Flow */}
      <section className="bg-white border border-[#E8DFD2] rounded-2xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-5">
        <div className="pb-4 border-b border-[#E8DFD2]">
          <p className="text-xs font-medium text-[#711F22]">Live Walkthrough Guide</p>
          <h2 className="font-display-tight text-xl font-semibold text-[#302D2A] mt-0.5">
            5-Minute Competition Demonstration Flow
          </h2>
        </div>

        <ol className="divide-y divide-[#E8DFD2]">
          {DEMO_FLOW_STEPS.map((step, idx) => (
            <li
              key={step.time}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="shrink-0 w-24">
                  <p className="text-[11px] font-mono font-semibold text-[#711F22] tabular-nums">
                    {step.time}
                  </p>
                  <p className="text-[11px] text-[#766B60]">Step {idx + 1}</p>
                </div>
                <div className="min-w-0 space-y-1">
                  <h3 className="text-sm font-semibold text-[#302D2A]">{step.title}</h3>
                  <p className="text-xs text-[#766B60] leading-relaxed">{step.detail}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(step.target)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F7F2E9] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                {step.cta}
                <ArrowRight className="w-3.5 h-3.5 text-[#711F22]" />
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* Limitations & Future Scope */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <article className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-3">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E8DFD2]">
            <ShieldAlert className="w-4 h-4 text-[#C69A4A]" />
            <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              Known Limitations
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#766B60] leading-relaxed list-disc list-inside">
            <li>
              AI extraction, OCR on degraded handwriting, and semantic cross-document comparisons are assistive signals and require human investigator verification before formal reliance.
            </li>
            <li>
              Browser local storage persists guest sessions on the same device, while signed-in Firestore sync is recommended for multi-device dossiers; original binary PDFs beyond browser session memory revert to their preserved page-by-page text transcripts after refresh.
            </li>
            <li>
              Individual file uploads are capped at 15 MB, and Vision OCR on scanned PDFs or photos depends on upstream Gemini API availability and rate limits.
            </li>
          </ul>
        </article>

        <article className="bg-white border border-[#E8DFD2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(48,45,42,0.03)] space-y-3">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E8DFD2]">
            <Sparkles className="w-4 h-4 text-[#711F22]" />
            <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
              Future Scope
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#766B60] leading-relaxed list-disc list-inside">
            <li>
              Cryptographic SHA-256 chain-of-custody hashing and immutable audit stamps at file ingestion.
            </li>
            <li>
              Audio/video interview transcription with speaker diarization and time-coded contradictions.
            </li>
            <li>
              Interactive entity relationship graphs linking people, vehicles, locations, and conflicting timestamps across large multi-case archives.
            </li>
            <li>
              Real-time multi-investigator case rooms with role-based sign-off workflows.
            </li>
          </ul>
        </article>
      </section>
    </div>
  );
}
