# THE STARK FILES — Innovation Statement

**Tagline:** INTELLIGENCE BEYOND THE EVIDENCE.

---

## Why Conventional Tools Fall Short

Modern investigations—whether journalistic, academic, legal, compliance, or student research—rarely rely on a single tidy document. Critical facts are dispersed across multi-page PDFs, witness statements in Word documents, plain-text logs, and photographic exhibits. Reading files in isolation hides subtle disagreements, while handing those files to a generic AI chatbot introduces a dangerous failure mode: **confident synthesis without provenance**. Standard chatbots routinely merge statements from multiple sources, guess or average conflicting times, omit page references, and present AI guesses in the same authoritative tone as verbatim quotes.

## What Makes THE STARK FILES Distinct

THE STARK FILES introduces a disciplined **epistemic evidence architecture** built around three mutually reinforcing innovations:

### 1. Context-Aware Cross-Document Intelligence
Rather than treating every uploaded document as an isolated summary or comparing numbers blindly across unrelated sentences, THE STARK FILES evaluates claims across all workspace files simultaneously. Before flagging a conflict, the engine determines whether two or three statements describe the **same shared event, subject, and context** across six dimensions: dates, times, locations, identities/descriptions, sequences, and numerical details. When three independent witnesses report a delivery at `9:00 PM`, `approximately 9:15 PM`, and `9:30 PM`, all three claims are grouped under one sequential Finding ID (`FND-001`) instead of splintering into noisy duplicate alerts or silently disappearing.

### 2. End-to-End Evidence Traceability
Every record begins with deterministic extraction (`unpdf`, `mammoth`, UTF-8 decoding, and Vision OCR fallback only when text is absent) that locks in explicit page markers (`[Page N]` or `[Visual Frame]`) and a unique Evidence ID. From that foundation upward, **no AI layer is permitted to sever the link to the primary record**:
- Every entity, summary, and timeline event links directly to its originating file and page.
- Ask the Evidence runs hybrid keyword + `gemini-embedding-2` semantic retrieval before answering, attaches single-document verbatim quotations with clickable filenames/pages, and **explicitly flags `Insufficient Evidence`** rather than fabricating an answer when sources conflict or omit facts.
- Direct document contents and AI interpretations are structurally stored and visually displayed in separate sections across every screen and exported dossier.

### 3. Human-Centered Contradiction Detection
The platform deliberately positions AI as an investigative assistant—never a judge. Every detected disagreement is classified into one of four transparent categories (*Direct Contradiction*, *Possible Inconsistency*, *Missing Information*, or *Unverified Claim*) alongside a confidence level and side-by-side highlighted verbatim excerpts. Most importantly, every finding enters the ledger as **Under Review** until a human investigator records an explicit verdict (*Verified*, *Requires More Evidence*, or *Dismissed*) and written reasoning. Those human judgments carry forward into the compiled PDF and DOCX investigation dossiers.

## Practical Impact for Investigators

By uniting cross-document correlation, verifiable page-level traceability, and epistemic restraint, THE STARK FILES dramatically reduces the manual hours spent lining up timestamps and cross-checking statements—while preserving the rigor required when real decisions depend on knowing *exactly* what each source says, where accounts disagree, and what remains unproven.
