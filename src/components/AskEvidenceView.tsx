import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  BookOpen,
  AlertTriangle,
  Loader2,
  FileText,
  Quote,
  Scale,
  ArrowUpRight,
  RotateCcw,
  SearchCheck,
} from 'lucide-react';
import type { ChatMessage, EvidenceDocument } from '../types';

interface AskEvidenceViewProps {
  documents: EvidenceDocument[];
  messages: ChatMessage[];
  asking: boolean;
  onAskQuestion: (question: string) => Promise<void>;
  onClearChat: () => void;
  onInspectDocumentByFilename: (filename: string, pageRef?: string) => void;
}

const STARTER_QUESTIONS = [
  'What time did the first witness report?',
  'What time did the second witness report?',
  'Which information conflicts?',
  'What information is common to both reports?',
  'Can we establish the actual arrival time?',
  'What further evidence would help resolve the inconsistency?',
];

export function AskEvidenceView({
  documents,
  messages,
  asking,
  onAskQuestion,
  onClearChat,
  onInspectDocumentByFilename,
}: AskEvidenceViewProps) {
  const [input, setInput] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, asking]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || asking) return;
    setInput('');
    await onAskQuestion(trimmed);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#711F22] mb-1.5">Grounded Inquiry</p>
          <h1 className="font-display-tight text-2xl sm:text-3xl font-semibold text-[#302D2A]">
            Ask the Evidence
          </h1>
          <p className="text-sm text-[#766B60] mt-1 leading-relaxed">
            Query indexed evidence with mandatory citations, page numbers, and verbatim quotes. Source claims are kept strictly separate from AI interpretation.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            disabled={asking}
            onClick={onClearChat}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-white hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#711F22]" />
            New Inquiry
          </button>
        )}
      </header>

      <div className="bg-white border border-[#E8DFD2] rounded-2xl shadow-[0_2px_8px_rgba(48,45,42,0.03)] flex flex-col min-h-[580px]">
        {/* Top Context Strip */}
        <div className="px-6 py-3.5 border-b border-[#E8DFD2] bg-[#FCF9F4] rounded-t-2xl flex flex-wrap items-center justify-between gap-2 text-xs text-[#766B60]">
          <span>
            Retrieving across{' '}
            <strong className="text-[#302D2A] tabular-nums">{documents.length}</strong> indexed
            document(s)
          </span>
          <span className="font-mono">
            Hybrid Passage Retrieval · Source Facts vs. AI Interpretation
          </span>
        </div>

        {/* Conversation Body */}
        <div className="flex-1 p-6 space-y-6 overflow-y-auto max-h-[620px]">
          {messages.length === 0 ? (
            <div className="py-6 max-w-2xl mx-auto text-center space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center mx-auto text-[#711F22]">
                <BookOpen className="w-6 h-6" strokeWidth={1.6} />
              </div>
              <div>
                <h2 className="font-display-tight text-lg font-semibold text-[#302D2A]">
                  Interrogate the Case Archive
                </h2>
                <p className="text-xs text-[#766B60] mt-1.5 leading-relaxed max-w-lg mx-auto">
                  Answers retrieve relevant page passages before synthesis, quote short source excerpts verbatim, and explicitly declare insufficient evidence when facts are absent.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-left">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => void onAskQuestion(q)}
                    className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#FCF9F4] hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs text-[#302D2A] transition-colors text-left cursor-pointer disabled:opacity-50"
                  >
                    <SearchCheck className="w-3.5 h-3.5 text-[#711F22] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{q}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-2xl rounded-2xl px-5 py-3.5 bg-[#711F22] text-white text-sm leading-relaxed">
                    {msg.content}
                  </div>
                ) : (
                  <div className="w-full max-w-3xl rounded-2xl p-5 sm:p-6 bg-[#FCF9F4] border border-[#E8DFD2] text-[#302D2A] space-y-5">
                    {/* Retrieval & Status Meta */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#766B60]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#302D2A]">Evidence Response</span>
                        {typeof msg.retrievedPassagesCount === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              Retrieved {msg.retrievedPassagesCount} passage(s)
                              {msg.retrievalMode === 'hybrid'
                                ? ' (Hybrid semantic + keyword)'
                                : ' (Keyword)'}
                            </span>
                          </>
                        )}
                      </div>
                      {msg.insufficientEvidence && (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#8F6A26]">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Insufficient Evidence
                        </span>
                      )}
                    </div>

                    {/* Insufficient Evidence Callout */}
                    {msg.insufficientEvidence && (
                      <div className="p-3.5 rounded-xl bg-[#C69A4A]/10 border border-[#C69A4A]/30 flex items-start gap-2.5 text-xs text-[#302D2A]">
                        <AlertTriangle className="w-4 h-4 text-[#C69A4A] shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          The uploaded files do not contain complete verified evidence for every detail in this question. Only verified statements found directly in the sources are cited below.
                        </p>
                      </div>
                    )}

                    {/* Direct Summary Answer */}
                    <p className="text-sm text-[#302D2A] leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </p>

                    {/* Section 1: Verbatim Source Claims */}
                    {msg.sourceClaims && msg.sourceClaims.length > 0 && (
                      <div className="pt-4 border-t border-[#E8DFD2] space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#302D2A]">
                          <Quote className="w-3.5 h-3.5 text-[#711F22]" />
                          <span>Direct Source Claims (From Uploaded Records)</span>
                        </div>
                        <div className="space-y-2.5">
                          {msg.sourceClaims.map((sc, idx) => (
                            <div
                              key={idx}
                              className="bg-white border border-[#E8DFD2] rounded-xl p-3.5 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-mono text-[#766B60]">
                                  {sc.filename} · {sc.evidenceId} · {sc.pageRef}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onInspectDocumentByFilename(sc.filename, sc.pageRef)
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#711F22] hover:text-[#302D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Open Source
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-xs sm:text-sm font-medium text-[#302D2A] leading-relaxed">
                                {sc.claim}
                              </p>
                              <p className="text-xs text-[#766B60] italic leading-relaxed">
                                “{sc.excerpt}”
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Section 2: AI Interpretation (Strictly Separated) */}
                    {msg.aiInterpretation && (
                      <div className="pt-4 border-t border-[#E8DFD2]">
                        <div className="bg-[#F0E8DA]/70 border border-[#E8DFD2] rounded-xl p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#302D2A]">
                            <Scale className="w-3.5 h-3.5 text-[#C69A4A]" />
                            <span>AI Interpretation (Analytical Synthesis — Not a Source Quote)</span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#766B60] leading-relaxed whitespace-pre-wrap">
                            {msg.aiInterpretation}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Section 3: Cited Document References */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="pt-4 border-t border-[#E8DFD2] space-y-2.5">
                        <p className="text-xs font-semibold text-[#766B60]">
                          Cited Source Documents ({msg.citations.length})
                        </p>
                        <ul className="grid grid-cols-1 gap-2">
                          {msg.citations.map((cit, idx) => (
                            <li
                              key={idx}
                              className="text-xs bg-white border border-[#E8DFD2] rounded-xl p-3.5 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onInspectDocumentByFilename(cit.filename, cit.pageRef)
                                  }
                                  className="inline-flex items-center gap-1.5 font-semibold text-[#711F22] hover:text-[#302D2A] cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span>{cit.filename}</span>
                                  <ArrowUpRight className="w-3 h-3 shrink-0" />
                                </button>
                                <span className="font-mono text-[#766B60]">
                                  {cit.evidenceId} · {cit.pageRef}
                                </span>
                              </div>
                              {cit.excerpt && (
                                <p className="text-[#766B60] italic leading-relaxed">
                                  “{cit.excerpt}”
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {asking && (
            <div className="bg-[#FCF9F4] border border-[#E8DFD2] rounded-2xl p-4 max-w-md space-y-2.5 animate-pulse">
              <div className="flex items-center gap-2 text-xs font-medium text-[#711F22]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Retrieving passages and verifying citations...
              </div>
              <div className="h-3 w-5/6 bg-[#F0E8DA] rounded" />
              <div className="h-3 w-2/3 bg-[#F0E8DA] rounded" />
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#E8DFD2] flex items-center gap-3 bg-white rounded-b-2xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question grounded in your uploaded evidence..."
            className="flex-1 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#F7F2E9] border border-[#E8DFD2] text-sm text-[#302D2A] focus:outline-none focus:border-[#9F2929] focus:bg-white transition-colors"
          />
          <button
            type="submit"
            disabled={asking || !input.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
