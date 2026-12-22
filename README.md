# THE STARK FILES — AI Document Intelligence

**INTELLIGENCE BEYOND THE EVIDENCE.**

*An AI-powered document intelligence and investigation platform that helps users analyse multiple documents, extract important information, identify inconsistencies, construct evidence timelines, and ask questions with source-grounded answers.*

![THE STARK FILES Icon](public/icons/stark-files-icon-192.png)

---

## 1. Project Overview

**THE STARK FILES** is a full-stack AI document intelligence and evidence investigation workspace. It allows investigators, journalists, researchers, and students to upload mixed-format records—PDFs, Word documents, plain-text logs, and photographic exhibits—extract structured information with page-level provenance, reconstruct chronological timelines, detect cross-document inconsistencies, ask strictly grounded questions against uploaded sources, and export formatted investigation dossiers as PDF or DOCX.

The interface uses an original **Red & Metallic Gold** design system—deep crimson (`#711F22`), primary red (`#9F2929`), metallic gold (`#C69A4A`), champagne gold (`#E7D9C3`), warm ivory background (`#F7F2E9`), white cards (`#FFFFFF`), graphite typography (`#302D2A`), muted secondary text (`#766B60`), and crisp borders (`#E8DFD2`)—keeping dense source records readable alongside AI-assisted findings.

### Competition Documentation Suite
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Innovation Statement](docs/INNOVATION_STATEMENT.md)
- [Project Summary (150 words)](docs/PROJECT_SUMMARY.md)
- [Final Test Report](docs/FINAL_TEST_REPORT.md)
- [Future Scope](docs/FUTURE_SCOPE.md)

---

## 2. Problem Statement

Real-world inquiries rarely arrive in a single clean spreadsheet. Evidence is typically scattered across multi-page PDFs, witness statements, timestamped logs, and camera stills. Manual review creates three core problems:

- **Fragmented chronology:** Reconciling exact, approximate, and incomplete timestamps across multiple files by hand is slow and error-prone.
- **Hidden cross-source conflicts:** Disagreements about times, locations, descriptions, or quantities are easy to miss when documents are read in isolation.
- **Unreliable AI summarization:** Generic chat interfaces frequently fabricate citations, blend quoted facts with guesses, or pick an arbitrary answer when two witnesses disagree.

---

## 3. Proposed Solution

THE STARK FILES combines deterministic multi-format text extraction, page-level provenance tracking, hybrid keyword + semantic search, and structured Gemini schema reasoning behind a human-in-the-loop review workflow:

- Every uploaded file receives a unique **Evidence ID** (e.g., `EV-...`) and retains page markers (`[Page N]` or `[Visual Frame]`).
- Every extracted fact, timeline event, contradiction claim, and Q&A citation links directly back to its original document and page.
- Direct source statements are visually and structurally separated from **AI inferences / interpretations**.
- When documents disagree or lack information, the application surfaces all reported accounts neutrally and refuses to guess or invent facts.

---

## 4. Key Features

### Dashboard Command Desk (`DashboardView.tsx`)
- Live counters for uploaded documents, processed records, extracted timeline events, and contradictions pending review.
- Workspace ledger separating user-uploaded records from the fictional Competition Demo dataset.
- Chronological activity log recording uploads, contradiction scans, timeline rebuilds, queries, and report exports.

### Multi-Format Upload & Ingestion Pipeline (`UploadView.tsx`, `/api/evidence/process`)
- Supports batch uploads of **PDF, DOCX, TXT, JPG, and PNG** (up to **15 MB** per file).
- **TXT:** Direct UTF-8 decoding (no AI required for extraction).
- **DOCX:** Paragraph and table extraction via `mammoth`.
- **PDF:** Page-by-page extraction preserving `[Page N]` markers via `unpdf`, with automatic fallback to Gemini Vision OCR for scanned PDFs.
- **JPG / PNG:** Visual OCR and scene-text extraction via Gemini Vision.
- Duplicate detection (by filename and byte size), independent per-file queue progress (`Pending`, `Processing`, `Completed`, `Failed`), character counts, structured error reporting, and per-file **Retry**.

### Document Intelligence Workbench (`DocumentIntelligenceView.tsx`, `/api/evidence/analyze`)
- Side-by-side comparison of the original file/page transcript and extracted intelligence.
- AI executive summary generated strictly from extracted content (preserving dates, times, and locations).
- **7 entity categories:** People, Organisations, Locations, Dates & Times, Objects, Events, and Identifiers.
- **4 evidence classifications:** *Directly Stated Fact*, *Witness Statement*, *AI Inference*, and *Unverified Information*.
- On-demand re-analysis button to refresh extracted intelligence for any record.

### Searchable Evidence Library (`EvidenceLibraryView.tsx`, `/api/evidence/search`)
- **Cards** and **Ledger** views with unique Evidence IDs.
- **Hybrid Search** combining exact keyword matching and `gemini-embedding-2` semantic vector similarity (with automatic keyword fallback if embeddings are unavailable).
- Facet filters by file format, source provenance, upload origin/date, and in-content date text.
- Matched passage excerpts link straight to the corresponding document and page number.

### Intelligent Evidence Timeline (`TimelineView.tsx`, `/api/timeline/extract`)
- **Overview | Timeline** switcher with a horizontal scrollable chronological axis track and 4-column summary strip.
- Filters by **Date**, **Source Document**, and **Event Category**.
- Sorts events chronologically using normalized ISO sort keys (`YYYY-MM-DDTHH:mm`).
- Displays conflicting reported times as **separate claims** rather than silently merging them.
- Isolates **Uncertain or Incomplete Dates** from confirmed chronology, distinguishes document content from AI interpretation, and provides an **Open Original Evidence** inspector for every event.

### Cross-Document Contradiction Detector (`ContradictionsView.tsx`, `/api/contradictions/analyze`)
- Scans all uploaded records across **6 disagreement dimensions:** conflicting dates, times, locations, identities/descriptions, event sequences, and numerical information.
- Evaluates whether statements refer to the **same event, subject, and context** before flagging a discrepancy—avoiding false positives from unrelated numbers.
- Groups multi-source conflicts across 2, 3, or more files under sequential **Finding IDs** (`FND-001`, ...), confidence levels, and **4 classifications:**
  - *Direct Contradiction*
  - *Possible Inconsistency*
  - *Missing Information*
  - *Unverified Claim*
- Top comparison ledger highlights divergent values inline (`+1 more` badge for 3+ sources), while full finding cards display every source statement in side-by-side panels (including a 3-column layout for 3-source conflicts).
- Enforces a **Human Verification** gate with four statuses (**Under Review**, **Verified**, **Requires More Evidence**, **Dismissed**) plus editable investigator notes.

### Source-Grounded AI Assistant — Ask the Evidence (`AskEvidenceView.tsx`, `/api/ask`)
- Retrieves relevant document passages via hybrid search before generating any answer.
- Enforces **single-document verbatim excerpts** (preventing merged or altered quotes across files).
- Clearly separates **Direct Source Claims** from **AI Interpretation**.
- Clickable citations display filename, Evidence ID, and page reference, and open the cited document directly.
- Explicitly triggers **Insufficient Evidence** when sources do not contain a verifiable answer (e.g., refusing to choose or average conflicting witness arrival times).
- Includes 6 built-in evaluation starter questions covering witness reports, disagreements, common facts, arrival-time certainty, and next-step evidence.

### Investigation Report & Export (`ReportView.tsx`, `/api/report/generate`, `src/lib/reportExport.ts`)
- Compiles an executive summary, methodology note, separated extracted facts vs. AI syntheses, chronological timeline table, unresolved inconsistencies (with human review statuses), source inventory, and recommended next steps.
- Client-side export to formatted **PDF** (`jsPDF`) and editable **DOCX** (`docx`) with defensive validation and error handling.

### About Project, Architecture Diagram & Video Guides (`AboutProjectView.tsx`)
- Summarizes project objective, problem statement, proposed solution, key features, innovation, architecture, technology stack, known limitations, and future scope.
- Embeds the refreshed **Red & Gold System Architecture Diagram** (`public/demo/stark-files-architecture.png`), the **14-chapter Complete User Guide Video** (`public/demo/the-stark-files-user-guide.mp4`, 1 min 59 sec, 1080p HD, 6.0 MB), and the **9-slide Judge Demonstration Video** (`public/demo/the-stark-files-judge-demo.mp4`, 1 min 09 sec, 3.9 MB).
- Includes an interactive **5-Minute Competition Demonstration Flow** with direct navigation links to each module.

---

## 5. How It Works

1. **Ingest:** Files are uploaded via `multipart/form-data` to `POST /api/evidence/process` (handled in memory with `multer` — no permanent temp-file storage on disk).
2. **Extract:** Text is parsed deterministically (`unpdf` for PDF with `[Page N]` markers, `mammoth` for DOCX paragraphs and tables, UTF-8 decoding for TXT), falling back to Gemini Vision OCR for scanned PDFs and JPG/PNG images.
3. **Enrich:** Extracted text is passed to `gemini-3.5-flash-lite` with structured JSON schemas to produce grounded summaries, entities, evidence classifications, facts vs. interpretations, and candidate timeline events.
4. **Index & Persist:** Records are stored in the React workspace state, auto-saved to browser `localStorage` for guest sessions, or synced to Cloud Firestore when the user signs in with Google.
5. **Cross-Reference:**
   - `/api/evidence/search` performs hybrid keyword + `gemini-embedding-2` cosine-similarity retrieval.
   - `/api/timeline/extract` normalizes event dates/times into chronological order while preserving conflicting and uncertain entries.
   - `/api/contradictions/analyze` compares extracted claims across documents to group genuine conflicts on the same event.
6. **Interrogate & Verify:** `/api/ask` retrieves relevant passages, validates citations against the actual document text, and separates quoted claims from AI interpretation. Investigators record human verification verdicts and notes on every flagged contradiction.
7. **Compile & Export:** `/api/report/generate` synthesizes the dossier JSON, and the browser renders downloadable `.pdf` or `.docx` reports.

---

## 6. Technology Stack

Every technology below is actively used in this repository (`package.json`, `server.ts`, and `src/`):

| Layer | Technologies Used |
|---|---|
| **Frontend** | React `19.0.1`, TypeScript, Vite `8.3.0`, Tailwind CSS `v4` (`@tailwindcss/vite`), `lucide-react` |
| **Backend Server** | Node.js, Express `4.21.2`, `tsx`, `dotenv`, `multer` (`memoryStorage`) |
| **Document Extraction** | `unpdf` (page-preserved PDF extraction), `mammoth` (DOCX paragraphs & tables), native UTF-8 text decoding |
| **AI & Semantic Search** | `@google/genai` SDK (`^2.4.0`) — `gemini-3.5-flash-lite` (analysis, Vision OCR, timelines, contradictions, grounded Q&A, reports) and `gemini-embedding-2` (semantic embeddings) |
| **Auth & Database** | Firebase Authentication (Google Sign-In), Cloud Firestore (`firebase ^13.5.1`), browser `localStorage` guest fallback |
| **Report Export** | `jspdf` (`^4.2.1`) for PDF generation, `docx` (`^9.17.0`) for editable Word documents |
| **Security Linting** | ESLint + `@firebase/eslint-plugin-security-rules` for validating `firestore.rules` |

---

## 7. System Architecture

```text
+-------------------------------------------------------------------+
|                   Client — React 19 + Vite SPA                    |
|  Dashboard | Upload | Intelligence | Library | Timeline           |
|  Contradictions | Ask the Evidence | Report (jsPDF / docx) | About|
+-------------------------+-----------------------+-----------------+
                          | HTTP JSON / Multipart | Firebase SDK
                          v                       v
+-----------------------------------+   +---------------------------+
|     Express API Server (server.ts)|   |   Firebase (Signed-In)    |
|  - GET  /api/health               |   |  - Google Authentication  |
|  - POST /api/evidence/process     |   |  - Cloud Firestore        |
|  - POST /api/evidence/analyze     |   |    (owner-scoped rules in |
|  - POST /api/evidence/search      |   |     firestore.rules)      |
|  - POST /api/timeline/extract     |   +---------------------------+
|  - POST /api/contradictions/...   |
|  - POST /api/ask                  |   (Signed-out guest sessions
|  - POST /api/report/generate      |    persist in localStorage)
+-----------------+-----------------+
                  |
        +---------+---------+
        v                   v
+---------------+   +-----------------------------------+
| Deterministic |   |       Google Gemini API           |
|   Extractors  |   |  - gemini-3.5-flash-lite          |
| unpdf /       |   |    (OCR, extraction, timeline,    |
| mammoth /     |   |     contradictions, Ask, reports) |
| UTF-8 decoder |   |  - gemini-embedding-2             |
+---------------+   |    (hybrid semantic retrieval)    |
                    +-----------------------------------+
```

### Key Repository Files
- `server.ts` — Express server, file validation, extraction pipeline, Gemini API routes, and Vite dev middleware.
- `src/App.tsx` — Application shell, navigation, auth/persistence orchestration, and cross-view actions.
- `src/components/` — Specialized workspace views (`DashboardView`, `UploadView`, `DocumentIntelligenceView`, `EvidenceLibraryView`, `TimelineView`, `ContradictionsView`, `AskEvidenceView`, `ReportView`, `AboutProjectView`, `StarkEmblem`, `FileTypeEmblem`, `ErrorBoundary`).
- `src/lib/firebase.ts` — Firebase initialization and Firestore persistence helpers.
- `src/lib/reportExport.ts` — Client-side PDF (`jsPDF`, A4) and DOCX (`docx`) dossier generators styled in the Red & Gold palette.
- `src/data/projectNightfall.ts` — Fictional Project Nightfall demonstration archive.
- `public/demo/` — Embedded user guide MP4, judge demo MP4, and Red & Gold architecture PNG.
- `public/icons/` & `public/favicon.ico` — Multi-resolution application icon assets (`192`, `512`, `1024`, and ICO `16/32/48`).
- `firestore.rules` & `firebase-blueprint.json` — Owner-scoped Firestore security rules and schema blueprint.

---

## 8. Installation and Setup

### Prerequisites
- Node.js (v18+ recommended)
- A Google Gemini API key (`GEMINI_API_KEY`) configured via environment variables (no secrets should be committed to source control).

### Local Development
1. Clone or open the repository and install dependencies:
   ```bash
   npm install
   ```
2. Create a local environment file based on `.env.example`:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   ```
   *(In Google AI Studio, `GEMINI_API_KEY` and `APP_URL` are injected automatically from runtime secrets.)*
3. Start the full-stack development server (Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```

### Useful Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Starts `server.ts` via `tsx` with Vite middleware on port `3000`. |
| `npm run build` | Builds the production frontend bundle into `dist/`. |
| `npm run start` | Runs the production server (`node server.ts`). |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`). |
| `npm run clean` | Removes build artifacts (`dist` and `server.js`). |

*(Note: Optional Firebase cloud sync requires the project's Firebase client configuration generated during Firebase setup. Without signing in, the application runs cleanly using browser `localStorage`.)*

---

## 9. Application Usage

1. **Launch a Workspace:** Either upload your own evidence files or click **Launch Project Nightfall Demo** from the Dashboard or About page to explore the fictional 4-file archive.
2. **Upload Evidence:** Go to **Upload Evidence**, add one or more PDF, DOCX, TXT, JPG, or PNG files (max 15 MB each), and wait for extraction and AI enrichment in the queue.
3. **Inspect Documents:** Open any processed file in **Document Intelligence** to compare the original page text against its summary, 7-category entities, 4-class evidence labels, facts, and AI interpretations.
4. **Search & Filter:** Use **Evidence Library** in Hybrid, Keyword, or Semantic mode to find passages and jump directly to matching pages.
5. **Review Timeline:** Open **Timeline** to switch between `Overview` and the horizontal `Timeline` track, filter by date/source/category, and inspect uncertain or conflicting event timestamps.
6. **Detect Contradictions:** Run **Contradiction Detector** to compare claims across documents, inspect highlighted verbatim excerpts, and assign a human verification status (**Under Review**, **Verified**, **Requires More Evidence**, or **Dismissed**) with notes.
7. **Ask the Evidence:** Ask targeted questions in **Ask the Evidence**, verify direct source claims against linked citations, and inspect the separate AI interpretation block.
8. **Compile & Export:** Open **Investigation Report**, click **Generate Investigation Report**, and download the compiled `.pdf` or `.docx` dossier.

---

## 10. Fictional Demonstration Case

**PROJECT NIGHTFALL** is a completely fictional demonstration archive included so judges and reviewers can explore every feature immediately without uploading private data.

### Built-In 4-File Archive (`src/data/projectNightfall.ts`)
| Evidence ID | Filename | Format | Role in Case |
|---|---|---|---|
| `EV-NF-001` | `Harbor_Security_Log_Nov14.pdf` | PDF | Harbor Gate B entry/exit logs and vehicle records |
| `EV-NF-002` | `Witness_Statement_T_Keller.docx` | DOCX | Witness account reporting arrival details and an alleged blackout |
| `EV-NF-003` | `Metro_Transit_Card_Audit_Rostova.txt` | TXT | Automated transit card taps 12.4 miles inland |
| `EV-NF-004` | `Pier4_Surveillance_Frame_2232.jpg` | JPG | Timestamped camera exhibit showing Pier 4 illumination |

### Deliberate Pre-Loaded Findings (`FND-001`–`FND-004`)
- **`FND-001` (`direct_contradiction`):** Dr. Rostova logged at Pier 4 vs. rail exit 12.4 miles away (`22:15–22:25`).
- **`FND-002` (`direct_contradiction`):** 3-source conflict comparing Pier 4 operational lighting against an alleged 40-minute blackout.
- **`FND-003` (`possible_inconsistency`):** Discrepancy in arrival time, location, vehicle, and companion descriptions.
- **`FND-004` (`missing_information`):** Missing harbor shipment manifest and unverified parcel pickup note.

### Suggested 5-Minute Competition Demo Flow
1. **0:00 – 0:45:** Launch **Project Nightfall** on the Dashboard and introduce the 4 fictional exhibits.
2. **0:45 – 1:45:** Upload contrasting plain-text reports (`REPORT A`, `REPORT B`, `REPORT C` describing the north entrance delivery at `9:00 PM`, `9:30 PM`, and `approximately 9:15 PM`) and inspect **Document Intelligence**.
3. **1:45 – 2:30:** Search `"blackout"` in **Evidence Library**, jump to the exact page, and inspect the horizontal **Timeline** track with filters and isolated uncertain dates.
4. **2:30 – 3:45:** Open **Contradiction Detector** to review the 3-source comparison panels and record a live human verification verdict.
5. **3:45 – 5:00:** Ask the starter questions in **Ask the Evidence** (including *"Can we establish the actual arrival time?"* to demonstrate refusal to guess), then export a PDF/DOCX report.

---

## 11. Innovation and Unique Value

- **Epistemic Discipline Over Confident Guessing:** Unlike general-purpose chatbots that smooth over disagreements, THE STARK FILES refuses to pick a "true" arrival time or blend conflicting statements—marking uncertainty explicitly and preserving every account verbatim.
- **Context-Aware Multi-Source Contradiction Grouping:** Rather than flagging every differing number across files, the detector evaluates whether claims describe the same shared event, subject, and context and groups 2, 3, or more disagreeing sources under a single Finding ID.
- **Strict Fact vs. Interpretation Architecture:** Source text, verbatim citations, extracted entities, and AI synthesis are stored and rendered separately across Document Intelligence, Timeline, Contradictions, Ask the Evidence, and exported reports.
- **Mandatory Human-in-the-Loop Verification:** Every detected inconsistency starts as **Under Review** until an investigator marks its final status and records reasoning.

---

## 12. Security and Privacy Considerations

- **Server-Side API Key Handling:** `GEMINI_API_KEY` is accessed strictly inside the Express backend (`server.ts`) via environment variables; no API keys are exposed in frontend UI or committed to the repository.
- **In-Memory File Processing:** Uploads are handled with `multer` `memoryStorage` and capped at **15 MB** per file (`pdf`, `docx`, `txt`, `jpg`, `png` validation), avoiding persistent server-side temporary file dumps.
- **Owner-Scoped Firestore Rules:** `firestore.rules` defaults to `allow read, write: if false;` and restricts access on user profiles, documents, timeline events, contradictions, chat messages, reports, and activities strictly to authenticated owners with verified email (`request.auth.uid == ownerId`).
- **Safe Rendering:** React escapes rendered text and highlighted search/contradiction excerpts via safe JSX nodes rather than injecting raw HTML strings.
- **Privacy Notice:** When AI enrichment, Vision OCR, semantic embeddings, or Ask the Evidence are triggered, extracted document text (or image data for OCR) is sent to the configured Google Gemini API endpoint. Do not upload sensitive or legally privileged material unless your deployment meets your organization's data-handling policies.
- **No Secrets in Repo:** No passwords, API keys, service account keys, or private credentials are included in this README or `.env.example`.

---

## 13. Current Limitations

- **External AI Dependency:** AI summarization, entity extraction, Vision OCR on scanned PDFs/images, semantic embeddings, contradiction scans, timeline synthesis, and Ask the Evidence depend on upstream Gemini API availability, quotas, and rate limits.
- **Persistence Boundaries:** Signed-out guest sessions persist in browser `localStorage` on the same device only (`stark_files_local_workspace_v1`). Binary PDF object previews revert to preserved page-by-page text transcripts after page refresh, and large image thumbnails may be omitted if browser storage quota is tight. Cross-device persistence requires Google Sign-In with Cloud Firestore.
- **File Size & Extraction Limits:** Per-file uploads are capped at 15 MB. Degraded handwriting or low-contrast scans can degrade OCR accuracy.
- **Minor Extraction Variance:** On very short documents, the AI model occasionally places a timestamp inside `events[].time` (and `dateRaw`) without duplicating it as a separate entity chip in `entities[]` (observed during end-to-end testing with Report A and Report C). Time data was still preserved accurately in timeline, contradiction, and Q&A outputs.
- **Automated Testing Coverage:** Backend end-to-end API flows (upload, extraction, summaries, hybrid search, timeline, 3-source contradiction detection, grounded Q&A with exact verbatim citation verification, and report generation) were executed live against `localhost:3000`. Automated headless browser click-throughs, browser refresh clicks, and local PDF/DOCX file-open checks could not be automated in the test container because Playwright/Chromium were not installed, so a manual browser walkthrough before final presentation is recommended.
- **Decision-Support Scope:** All AI outputs are assistive investigative leads and must be verified by a human investigator before formal reliance.

---

## 14. Future Scope

- **Cryptographic Chain of Custody:** SHA-256 file hashing and immutable ingestion timestamps for uploaded evidence.
- **Audio & Video Evidence:** Speech-to-text transcription with speaker diarization and time-coded cross-source contradiction linking.
- **Entity Relationship Graphs:** Interactive visual networks connecting people, vehicles, organisations, locations, and conflicting timestamps across multi-case archives.
- **Multi-Investigator Case Rooms:** Shared team workspaces with role-based permissions, comments, and collaborative sign-off workflows.
- **Automated Browser E2E Suite:** Adding Playwright tests covering upload UI, citation click-throughs, PDF/DOCX downloads, mobile viewports, and reload persistence.

---

## 15. Visual Media & Architecture Diagram

- **System Architecture Diagram (Red & Gold, 1920×1080 PNG):** ![System Architecture](public/demo/stark-files-architecture.png)
- **Complete User Guide Video (14 chapters, 1080p MP4, 1:59):** `public/demo/the-stark-files-user-guide.mp4`
- **Judge Demonstration Video (9 slides, 1080p MP4, 1:09):** `public/demo/the-stark-files-judge-demo.mp4`

Optional live view captures can be stored in `docs/screenshots/` before final competition submission:

| View | Capture Path |
|---|---|
| Dashboard Command Desk | `docs/screenshots/dashboard.png` |
| Upload Evidence & Ingestion Queue | `docs/screenshots/upload.png` |
| Document Intelligence Workbench | `docs/screenshots/intelligence.png` |
| Evidence Library & Hybrid Search | `docs/screenshots/library.png` |
| Intelligent Evidence Timeline | `docs/screenshots/timeline.png` |
| Cross-Document Contradiction Detector | `docs/screenshots/contradictions.png` |
| Ask the Evidence (Grounded Citations) | `docs/screenshots/ask-evidence.png` |
| Investigation Report & Export | `docs/screenshots/report.png` |

---

## 16. Credits and Acknowledgements

- **Project Concept & Development:** Created for student innovation competition submission — **THE STARK FILES**.
- **Core Open-Source Libraries:** React, Vite, Tailwind CSS, Express, Multer, `unpdf`, `mammoth`, `jsPDF`, `docx`, Lucide Icons, and ESLint.
- **Cloud & AI Services:** Google Gemini API (`@google/genai`) and Firebase (Authentication & Cloud Firestore).
- **Fictional Data Notice:** All documents, people, events, and exhibits in **Project Nightfall** (`EV-NF-001`–`EV-NF-004`) and the `REPORT A / B / C` test documents are entirely fictional and created solely for demonstration and testing purposes.
