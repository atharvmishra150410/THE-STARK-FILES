# THE STARK FILES — Future Scope

**Tagline:** INTELLIGENCE BEYOND THE EVIDENCE.

The current release establishes a complete, working end-to-end document intelligence workflow using React 19, Express, `unpdf`, `mammoth`, Google Gemini (`gemini-3.5-flash-lite` and `gemini-embedding-2`), Firebase Auth/Firestore, `jsPDF`, and `docx`. The roadmap below outlines concrete engineering extensions that build naturally on this foundation without changing its core commitment to source traceability and human oversight.

---

## 1. OCR & Visual Evidence Improvements
- **Layout-Aware & Table-Preserving OCR:** Upgrade scanned PDF and image processing to retain bounding-box coordinates for every extracted paragraph, stamp, and table cell so users can highlight exact visual regions directly on top of scanned documents.
- **Handwriting & Low-Contrast Preprocessing:** Add automated image preprocessing (deskewing, adaptive thresholding, contrast normalization, and multi-pass OCR confidence flagging) to improve legibility on degraded field notes and faxes while marking low-confidence characters explicitly.
- **Redaction & Visual Metadata Inspection:** Surface EXIF timestamps (where intact) separately from visible image text, and detect document stamps or signatures as distinct structured fields—still keeping inferred metadata separate from verified facts.

## 2. Multilingual Evidence Support
- **Cross-Language Ingestion & Alignment:** Support mixed-language case files (for example, English witness statements alongside Hindi, Marathi, French, Spanish, or Arabic logs) while preserving the **original-language verbatim excerpt** alongside a clearly labeled machine translation.
- **Cross-Lingual Semantic Retrieval & Contradiction Detection:** Leverage multilingual embedding alignment so a query or contradiction scan in one language accurately retrieves and compares matching claims stated in another language without losing original phrasing or page citations.
- **Localized Report Exports:** Extend `jsPDF` (with Unicode font embedding) and `docx` export templates to render non-Latin scripts cleanly inside downloadable investigation dossiers.

## 3. Advanced Evidence Retrieval
- **Persistent Vector Storage & Chunk-Level Indexing:** Replace per-request in-memory embedding computation with indexed vector storage (e.g., cached embeddings stored alongside document chunks) to support hundreds or thousands of multi-page exhibits with sub-second search latency and lower API cost.
- **Reranking & Citation Verification Passes:** Add a dedicated second-stage reranker plus automated character-span verification checking every generated Q&A quote directly against the indexed source text before displaying it to the investigator.
- **Structured Facet + Temporal Queries:** Combine natural-language search with explicit SQL-like filters (e.g., *"events mentioning North Entrance between 20:00 and 23:00 across Witness Statements only"*).

## 4. More Sophisticated Cross-Document Reasoning
- **Entity Resolution & Alias Linking:** Connect variations of the same person, vehicle, or organization across files (e.g., `"Dr. Rostova"`, `"E. Rostova"`, `"Card MRT-88421"`) using human-confirmable alias clusters rather than silent auto-merging.
- **Interactive Evidence & Relationship Graphs:** Add a visual network canvas mapping people, vehicles, locations, events, and conflicting claims across one or more cases so investigators can inspect clusters and travel-time impossibilities at a glance.
- **Multi-Hop Causal & Temporal Consistency Checks:** Expand beyond pairwise/same-event comparisons to verify travel-time feasibility, sequence chains, and multi-document alibi consistency across extended case timelines.
- **Quantitative Confidence Calibration:** Expose transparent scoring rubrics explaining *why* a discrepancy received `high`, `moderate`, or `low` confidence (e.g., exact numeric mismatch vs. hedged approximate wording vs. single-source claim).

## 5. Collaboration, Chain of Custody & Testing Automation
- **Cryptographic Chain of Custody:** Compute SHA-256 hashes and immutable UTC ingestion stamps for every uploaded binary file so dossiers can demonstrate file integrity from intake to export.
- **Audio & Video Evidence Ingestion:** Add speech-to-text transcription with speaker diarization and time-coded cross-references matching transcript segments against written reports.
- **Multi-Investigator Case Rooms:** Introduce shared workspaces with role-based permissions, comment threads on individual Finding IDs, and dual-reviewer sign-off history.
- **Automated Headless Browser E2E Suite:** Add Playwright CI tests covering file uploads, browser refresh persistence (`localStorage` and Firestore), mobile/desktop viewports, citation jumps, and actual downloaded PDF/DOCX file inspection.
