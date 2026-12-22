# THE STARK FILES — Technical Architecture

**Tagline:** INTELLIGENCE BEYOND THE EVIDENCE.  
**Scope:** Strictly documents the technologies, modules, API routes, models, and security rules actually implemented in this repository (`package.json`, `server.ts`, `src/`, `firestore.rules`). No unimplemented services are assumed.

![THE STARK FILES System Architecture](../public/demo/stark-files-architecture.png)

---

## 1. High-Level Request Flow

```text
Browser SPA (React 19 + Vite 8 + Tailwind CSS v4)
   │
   ├── HTTP JSON / Multipart ──► Express API Server (server.ts, port 3000)
   │                               ├── Deterministic Extractors (unpdf, mammoth, UTF-8)
   │                               ├── Google GenAI SDK (@google/genai)
   │                               │     ├── gemini-3.5-flash-lite (Interactions API)
   │                               │     └── gemini-embedding-2 (embedContent)
   │                               └── Structured JSON responses + Vite dev/static serving
   │
   ├── Signed-In Cloud Sync ──► Firebase Auth (Google) + Cloud Firestore (firestore.rules)
   │
   ├── Guest Local Fallback ──► Browser localStorage (stark_files_local_workspace_v1)
   │
   └── Client-Side Export   ──► jsPDF (A4 PDF) & docx (Word .docx)
```

---

## 2. Frontend Architecture

- **Framework & Tooling:** React `19.0.1`, TypeScript, Vite `8.3.0`, Tailwind CSS `v4` (`@tailwindcss/vite`), `lucide-react` (`^0.546.0`).
- **Entry & Shell (`index.html`, `src/App.tsx`, `src/index.css`):**
  - Single-page application with a persistent responsive sidebar split into **Case Workspace** (4 views) and **Analysis & Output** (5 views).
  - Centralized workspace state holds `documents`, `timelineEvents`, `contradictions`, `activities`, `chatMessages`, and `activeReport`, plus cross-view navigation (`onInspectDocument(docId, pageRef)`) so citations from any module open the exact cited document and page.
  - Brand styling uses custom Tailwind `@theme` tokens for the Red & Metallic Gold palette (`#711F22`, `#9F2929`, `#C69A4A`, `#E7D9C3`, `#F7F2E9`, `#FFFFFF`, `#302D2A`, `#766B60`, `#E8DFD2`), Fraunces display typography, Plus Jakarta Sans body text, and JetBrains Mono for IDs/timestamps.
  - Wrapped in `ErrorBoundary.tsx` for runtime resilience.
- **View Modules (`src/components/`):**
  - `DashboardView.tsx` — Live counts ledger, activity feed, Project Nightfall demo launcher, and 5-step walkthrough bar.
  - `UploadView.tsx` — Drag-and-drop batch queue, duplicate check, per-file status/error messages, and retry control.
  - `EvidenceLibraryView.tsx` — Card/Ledger views, facet filters, and hybrid/keyword/semantic search interface.
  - `DocumentIntelligenceView.tsx` — Side-by-side original source viewer/transcript with summary, 7-category entities, 4-class evidence labels, and separated AI leads.
  - `TimelineView.tsx` — `Overview | Timeline` horizontal axis track with date/source/category filters, separate conflicting claims, and isolated uncertain dates.
  - `ContradictionsView.tsx` — Top comparison ledger, 2- and 3+-source side-by-side panels, Finding IDs, and human-in-the-loop verdict/notes controls.
  - `AskEvidenceView.tsx` — Source-grounded Q&A with clickable verbatim citations, separate AI interpretation blocks, insufficient-evidence flags, and 6 starter questions.
  - `ReportView.tsx` — Compiled report preview and client-side PDF/DOCX export triggers.
  - `AboutProjectView.tsx` — Project brief, real-technology architecture PNG, embedded 14-chapter Complete User Guide MP4, Judge Demo MP4 download, and 5-minute demo sequence.
  - `StarkEmblem.tsx` & `FileTypeEmblem.tsx` — Official 3D metallic icon component (with inline SVG fallback) and file-type badges.

---

## 3. Backend Architecture (`server.ts`)

- **Runtime:** Node.js + Express `4.21.2` executed via `tsx server.ts` in development (`npm run dev`) and configured for `node server.ts` in production (`npm run start`).
- **Development vs. Production Serving:**
  - In non-production (`NODE_ENV !== 'production'`), Express mounts `vite.middlewares` directly (port `3000`).
  - In production, Express serves the Vite-built static bundle from `dist/`.
- **Environment Configuration:**
  - Reads `GEMINI_API_KEY`, `PORT` (default `3000`), and `APP_URL` via `dotenv` / `process.env`.
  - API keys remain exclusively server-side; the client never receives `GEMINI_API_KEY`.
- **Upload Handling:** Uses `multer` with `memoryStorage()` and a strict `15 * 1024 * 1024` byte (`15 MB`) per-file limit, avoiding permanent temporary files on disk.
- **API Endpoints (8 routes):**

| Method | Route | Responsibility |
|---|---|---|
| `GET` | `/api/health` | Basic server readiness check. |
| `POST` | `/api/evidence/process` | Validates, extracts text (deterministic or OCR), and enriches uploaded file(s) with summary, entities, facts, interpretations, and candidate events. |
| `POST` | `/api/evidence/analyze` | Re-runs structured AI analysis on a document's extracted text on demand. |
| `POST` | `/api/evidence/search` | Hybrid keyword + `gemini-embedding-2` cosine-similarity retrieval across workspace passages. |
| `POST` | `/api/timeline/extract` | Normalizes dates/times into chronological ISO sort keys while preserving conflicts and isolating uncertain dates. |
| `POST` | `/api/contradictions/analyze` | Cross-document comparison across 6 disagreement dimensions with multi-source grouping and Finding IDs. |
| `POST` | `/api/ask` | Grounded RAG Q&A: retrieves passages first, generates cited response separating facts from AI interpretation, and checks for insufficient evidence. |
| `POST` | `/api/report/generate` | Compiles structured JSON investigation report separating confirmed facts from AI synthesis. |

---

## 4. AI Model Integration

- **SDK:** `@google/genai` (`^2.4.0`), initialized server-side with `process.env.GEMINI_API_KEY`.
- **Primary Reasoning & Vision Model:** `gemini-3.5-flash-lite` called through `ai.interactions.create(...)`.
  - Used for document summarization, 7-category entity extraction, fact vs. interpretation labeling, Vision OCR on scanned PDFs/JPG/PNG exhibits, timeline extraction/normalization, cross-document contradiction analysis, source-grounded Q&A (`Ask the Evidence`), and report compilation.
  - Constrained via structured JSON output instructions and server-side validation/sanitization so responses conform to TypeScript contracts (`EvidenceDocument`, `TimelineEvent`, `ContradictionFinding`, `ChatMessage`, `StructuredReport`).
- **Embedding Model:** `gemini-embedding-2` called through `ai.models.embedContent(...)`.
  - Used by `/api/evidence/search` and passage retrieval inside `/api/ask` to compute semantic similarity scores alongside deterministic keyword matching.
  - Automatically degrades to keyword-only ranking if embedding generation is unavailable.

---

## 5. Document Processing Pipeline

1. **Validation:** Incoming `multipart/form-data` uploads are checked for extension/MIME type (`PDF`, `DOCX`, `TXT`, `JPG`, `PNG`) and capped at `15 MB` per file via `multer`.
2. **Deterministic Text Extraction (prior to AI):**
   - **TXT:** Direct UTF-8 buffer decoding.
   - **DOCX:** `mammoth` extracts paragraphs and embedded table content directly.
   - **PDF:** `unpdf` extracts text page-by-page, preserving explicit `[Page N]` markers.
3. **OCR Fallback & Visual Exhibits:**
   - Scanned PDFs with negligible extracted text and image uploads (**JPG / PNG**) are forwarded to `gemini-3.5-flash-lite` Vision OCR to transcribe legible text, timestamps, signage, and scene details (`[Visual Frame]`).
4. **Structured Enrichment:** Extracted text is passed to `gemini-3.5-flash-lite` to produce a grounded summary, 7 entity categories (People, Organisations, Locations, Dates & Times, Objects, Events, Identifiers), 4 evidence labels (*Directly Stated Fact*, *Witness Statement*, *AI Inference*, *Unverified Information*), and candidate events.
5. **Failure Isolation:** Per-file extraction status (`processing`, `processed`, `error`) and structured `{ success: false, error: { code, message } }` payloads allow users to inspect failures and retry individual files without breaking successful uploads.

---

## 6. Data Storage & Security

### Signed-In Cloud Persistence (Firebase)
- **Authentication:** Firebase Authentication with Google Sign-In (`firebase ^13.5.1`).
- **Database:** Cloud Firestore (`src/lib/firebase.ts`) with collections defined in `firestore.rules` and `firebase-blueprint.json`:
  - `users/{userId}` — Profile metadata (`get` owner-only; `list` disabled; `delete` disabled).
  - `documents/{docId}` — Evidence records, extracted text, summaries, and JSON-serialized entities/facts/interpretations.
  - `timelineEvents/{eventId}` — Chronological event claims referencing a caller-owned `documentId` (verified via `exists()` / `existsAfter()`).
  - `contradictions/{contradictionId}` — Finding IDs, claim arrays, explanation, `verificationStatus`, and `humanNotes`.
  - `activities/{activityId}` — Workspace activity audit entries.
  - `chatMessages/{messageId}` — Ask the Evidence conversation history with serialized citations and `insufficientEvidence` flag.
  - `reports/{reportId}` — Saved compiled report snapshots.
- **Security Rules (`firestore.rules`):** Global default-deny (`allow read, write: if false;`), verified email required (`request.auth.token.email_verified == true`), strict field whitelists (`hasOnly`), size limits, owner enforcement (`ownerId == request.auth.uid`), and ESLint rule verification via `@firebase/eslint-plugin-security-rules`.

### Signed-Out Guest Persistence (`localStorage`)
- When signed out, workspace state automatically saves to browser `localStorage` under `stark_files_local_workspace_v1` (with compact fallback payload if storage quota is tight).
- Binary PDF/image previews live in active browser session memory; preserved page-by-page text transcripts remain persisted after page refresh.

---

## 7. Evidence Retrieval (`POST /api/evidence/search` & `/api/ask`)

- Splits documents into page-anchored passages carrying `documentId`, `evidenceId`, `sourceFilename`, and `pageRef`.
- Computes **hybrid relevance scores** combining:
  - **Keyword matching:** Exact tokens, identifiers, times, and phrase matches for high precision on names, plate numbers, and timestamps.
  - **Semantic similarity:** Cosine similarity over `gemini-embedding-2` embeddings for conceptual matches (e.g., `"power outage"` matching `"blackout"`).
- Inside `/api/ask`, only retrieved passages are supplied as grounding context. Returned citations must preserve single-document verbatim quotations with exact filename and page reference; if passages cannot answer the question reliably, `insufficientEvidence` is flagged `true`.

---

## 8. Contradiction Detection (`POST /api/contradictions/analyze`)

- Evaluates all uploaded documents together across **6 disagreement dimensions:**
  1. Conflicting dates
  2. Conflicting times
  3. Conflicting locations
  4. Conflicting identities / descriptions
  5. Conflicting event sequences
  6. Inconsistent numbers / quantities
- **Same-Event Grouping:** Statements are first checked to verify they refer to the same event, subject, and context—preventing unrelated numbers from triggering false positives.
- **Multi-Source Findings:** Disagreements spanning 2, 3, or more independent files are grouped under sequential Finding IDs (`FND-001`, …) with confidence levels (`high`, `moderate`, `low`) and 4 categories (`direct_contradiction`, `possible_inconsistency`, `missing_information`, `unverified_claim`).
- **Human-in-the-Loop Gate:** Every finding initializes as **Under Review** (`requiresHumanVerification: true`) until an investigator explicitly sets it to **Verified**, **Requires More Evidence**, or **Dismissed** with optional recorded notes.

---

## 9. Report Generation & Export

1. **Server Compilation (`POST /api/report/generate`):** Produces a structured `StructuredReport` JSON object containing case metadata, executive summary, methodology note, separated confirmed facts vs. AI synthesis, chronological timeline entries, unresolved contradictions with current human review statuses, source references, and recommended next steps.
2. **Client-Side Rendering (`src/lib/reportExport.ts`):**
   - **PDF Export (`exportReportAsPdf`):** Uses `jsPDF` (`^4.2.1`, A4 portrait in points) styled with the Red & Gold palette (`#711F22`, `#9F2929`, `#C69A4A`, `#F7F2E9`, `#302D2A`, `#766B60`, `#E8DFD2`), automatic pagination, and formatted human-readable category/status labels (`formatLabel`).
   - **DOCX Export (`exportReportAsDocx`):** Uses `docx` (`^9.17.0`) and `Packer.toBlob()` to produce an editable Word `.docx` file with defensive guards for missing reports or empty source lists.
   - Zero server-side temp files or external PDF conversion services are required.
