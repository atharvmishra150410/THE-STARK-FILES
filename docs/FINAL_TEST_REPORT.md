# THE STARK FILES — Final Test Report

**Tagline:** INTELLIGENCE BEYOND THE EVIDENCE.  
**Test Environment:** Node.js / Express (`http://localhost:3000`), Vite `8.3.0`, TypeScript (`tsc --noEmit`), Live Google Gemini API (`gemini-3.5-flash-lite`, `gemini-embedding-2`).  
**Honesty Statement:** Only tests genuinely executed in this environment are recorded as **PASS**. Automated headless browser tests (Playwright/Puppeteer/Chromium) could not be executed because those browser binaries are not installed in the container, and those interactive UI checks are explicitly marked **NOT AUTOMATED**.

---

## 1. Fictional Test Dataset Used (`PROJECT NIGHTFALL` — 3-Report E2E API Run)

Three independent plain-text evidence reports describing the same fictional delivery event were submitted to the live server without hardcoding expected answers:

- **REPORT A:** *"Delivery observed near the north entrance on 18 December 2026 at 9:00 PM."*
- **REPORT B:** *"Delivery observed near the north entrance on 18 December 2026 at 9:30 PM."*
- **REPORT C:** *"Delivery observed near the north entrance on 18 December 2026 at approximately 9:15 PM."*

*(In addition, the built-in 4-exhibit fictional `PROJECT NIGHTFALL` archive — `EV-NF-001` through `EV-NF-004` — is bundled in `src/data/projectNightfall.ts` for interactive demonstrations.)*

---

## 2. Feature & End-to-End Test Matrix

| # | Implemented Feature / Test Case | Method Executed | Status | Verified Result & Notes |
|---|---|---|---|---|
| 1 | Server health check (`GET /api/health`) | Live HTTP request | **PASS** | Returns `200 OK` after dev server startup. |
| 2 | Multi-file upload & exact text extraction (`POST /api/evidence/process`) | Live API test (REPORT A, B, C) | **PASS** | All 3 returned `HTTP 200`, `aiEnriched: true`, exact UTF-8 text preserved under `[Page 1]`. |
| 3 | Individual AI summaries & entity/event extraction | Live API test (REPORT A, B, C) | **PASS** | All 3 produced grounded summaries and events; Report C flagged `approximate`. *Minor variance:* Report B placed `"9:30 PM"` in both `entities[]` and `events[].time`, while Reports A and C placed times in `events[].time` (and `dateRaw`) only—no time data was lost. |
| 4 | Evidence library indexing & hybrid search (`POST /api/evidence/search`) | Live API test (`delivery` query) | **PASS** | Returned `HTTP 200`, `semanticUsed: true`, 3 hybrid matches ranked (scores `85`, `84`, `84`). |
| 5 | Chronological timeline generation (`POST /api/timeline/extract`) | Live API test (REPORT A, B, C) | **PASS** | Returned `HTTP 200`, ordered chronologically `2026-12-18T21:00` (exact) → `21:15` (approximate) → `21:30` (exact); conflicting times preserved as separate claims. |
| 6 | Cross-document contradiction detection (`POST /api/contradictions/analyze`) | Live API test (REPORT A, B, C) | **PASS** | Returned `HTTP 200`; grouped all 3 reports into `FND-001` (`possible_inconsistency`, `conflicting_times`, `confidenceLevel: "high"`, `requiresHumanVerification: true`). |
| 7 | Source-grounded Ask the Evidence & exact citation match (`POST /api/ask`) | Live API test (4 questions + em-dash filename test) | **PASS** | Returned `HTTP 200`; **100% verbatim exact citation matches** (`12/12 + 3/3` checked against `c.filename`). Correctly returned `insufficientEvidence: true` for *"Can we establish the actual arrival time?"* with zero guessing. |
| 8 | Investigation report compilation (`POST /api/report/generate`) | Live API test | **PASS** | Returned `HTTP 200`; properly separated 3 `verified_fact` items from 1 `ai_synthesis` item. |
| 9 | Production build compilation (`compile_applet` / `vite build`) | Build check | **PASS** | Compiled cleanly with zero errors after Red & Gold redesign, icon wiring, metadata updates, and video guide integration. |
| 10 | TypeScript static analysis (`lint_applet` / `tsc --noEmit`) | Type check | **PASS** | Completed with exit code `0` and zero TypeScript errors. |
| 11 | Firestore security rules linting (`eslint firestore.rules`) | Static rule lint | **PASS** | Verified default-deny, owner-scoped access (`request.auth.uid == ownerId`), verified email requirement, and field whitelists; previously deployed. |
| 12 | Static branding, icon, diagram & video asset serving | Live `curl -sI` verification | **PASS** | `HTTP/1.1 200 OK` confirmed for `/demo/the-stark-files-user-guide.mp4` (`6,307,203` bytes, `video/mp4`), `/demo/stark-files-architecture.png` (`251,850` bytes, `image/png`), `/favicon.ico` (`15,086` bytes, `image/x-icon`, frames `48/32/16`), and `/icons/stark-files-icon-512.png` (`321,243` bytes, `image/png`). |
| 13 | Complete User Guide Video encoding & visual slide QA | `ffprobe` + slide inspection | **PASS** | `h264`, `yuv420p`, `1920×1080`, `30 fps`, `118.90 s`; 14 slides inspected and 3 spacing issues fixed before final encode. |
| 14 | Client-side PDF & DOCX download integrity (`exportReportAsPdf`, `exportReportAsDocx`) | Code review + build/type verification | **PASS (Static) / NOT AUTOMATED (Download)** | `jsPDF` (`A4`) and `docx` (`Packer.toBlob`) build cleanly with defensive guards and Red & Gold palette; actual browser file download and Word/PDF viewer inspection were not run headlessly. |
| 15 | Browser refresh persistence (`localStorage` key `stark_files_local_workspace_v1` & Cloud Firestore sync) | Code audit only | **NOT AUTOMATED** | Implementation audited in `src/App.tsx` and `src/lib/firebase.ts`, but live page-reload click-through requires a real browser / Playwright (unavailable in container). |
| 16 | Interactive UI click-through, mobile viewport layout & visual regression | Headless browser unavailable | **NOT AUTOMATED** | Playwright, Puppeteer, and Chromium are not installed in this container; manual browser walkthrough across desktop and mobile widths is recommended before live judging. |

---

## 3. Defects Found & Resolved During Testing

1. **Test Assertion Mismatch (Fixed in test harness):** Initial E2E verification script read `c.sourceFilename` instead of `c.filename` on `/api/ask` citations; re-running against `c.filename` confirmed 100% verbatim match (`12/12 + 3/3`).
2. **Button Contrast Issue (Fixed in UI):** During the Red & Gold palette transformation, the active `Under Review` button in `ContradictionsView.tsx` used white text on `#C69A4A`; updated to `#8F6A26` with `#73541C` border and upgraded small-text gold accents to `#8F6A26` for WCAG AA contrast.
3. **Video Slide Spacing (Fixed in video guide):** Visual QA caught tight spacing on Slide 03 (`Case Workspace Ledger` button gap), Slide 11 (long `EV-NF-003` filename width), and Slide 14 (bottom card padding); all three were corrected prior to final MP4 encoding.

---

## 4. Remaining Known Issues & Recommended Pre-Demo Check

- **Minor Entity Duplication Variance:** On very short plain-text files, `gemini-3.5-flash-lite` occasionally puts extracted times inside `events[].time` without mirroring them into `entities[]`. No timestamp data is lost.
- **Session-Memory Binary Previews:** Original binary PDF/image previews live in browser memory; after a page refresh, preserved page-by-page text transcripts remain available.
- **Manual Browser Verification Recommended:** Before live competition judging, perform a quick 2-minute check in a standard desktop/mobile browser confirming: (a) tab favicon and sidebar logo display, (b) User Guide video playback in **About Project**, (c) page refresh persistence in guest/signed-in mode, and (d) opening one exported `.pdf` and `.docx` report.
- **Published Link Sync:** The shared deployment URL (`ais-pre-...`) serves the last published build; republish via AI Studio to push the latest Red & Gold redesign, 3D icon, updated metadata, User Guide Video, and documentation.
