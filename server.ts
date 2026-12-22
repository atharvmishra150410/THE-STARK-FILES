import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: 35000,
    },
  });
}

function parseJsonSafe<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: msg };
  }
  if (
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('403') ||
    msg.includes('401')
  ) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please verify your API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI request rate limit reached. Please wait a moment and try again.',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI service is temporarily experiencing high demand. Please try again in a few seconds.',
    };
  }
  return { status: 500, message: msg || 'AI processing failed unexpectedly.' };
}

async function createInteractionWithRetry(
  ai: GoogleGenAI,
  params: {
    model: string;
    input: unknown;
    system_instruction?: string;
    store?: boolean;
    response_format?: unknown;
  },
  maxAttempts = 3
): Promise<{ output_text?: string }> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return (await ai.interactions.create({
        ...(params as Record<string, unknown>),
        stream: false,
      } as Parameters<GoogleGenAI['interactions']['create']>[0])) as { output_text?: string };
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429') ||
        msg.includes('TimeoutError') ||
        msg.includes('timed out');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200 * attempt));
    }
  }
  throw lastErr;
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.jpg', '.jpeg', '.png']);
const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/png',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB per file
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIMES.has(file.mimetype)) {
      cb(
        new Error(
          `Unsupported file format "${file.originalname}". Allowed formats: PDF, DOCX, TXT, JPG, PNG.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

function detectFileType(
  filename: string,
  mimetype: string
): 'PDF' | 'DOCX' | 'TXT' | 'JPG' | 'PNG' | null {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf' || mimetype === 'application/pdf') return 'PDF';
  if (
    ext === '.docx' ||
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX';
  }
  if (ext === '.txt' || mimetype === 'text/plain') return 'TXT';
  if (ext === '.jpg' || ext === '.jpeg' || mimetype === 'image/jpeg') return 'JPG';
  if (ext === '.png' || mimetype === 'image/png') return 'PNG';
  return null;
}

function isProbablyBinaryText(buffer: Buffer): boolean {
  if (buffer.includes(0)) return true; // Null bytes indicate binary content
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  let controlCount = 0;
  for (let i = 0; i < sample.length; i++) {
    const b = sample[i];
    if (b < 32 && b !== 9 && b !== 10 && b !== 13) {
      controlCount++;
    }
  }
  return sample.length > 0 && controlCount / sample.length > 0.1;
}

function hasPdfMagic(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function hasZipMagic(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
}

function decodeMultipartFilename(rawName: string, bodyOriginal?: unknown): string {
  if (typeof bodyOriginal === 'string' && bodyOriginal.trim().length > 0) {
    return bodyOriginal.trim();
  }
  const name = (rawName || '').trim() || 'uploaded_document';
  // Multer/Busboy decodes Content-Disposition filenames as latin1; recover UTF-8 characters (e.g. em-dash "—")
  if (/[\u0080-\u00ff]/.test(name)) {
    try {
      const recovered = Buffer.from(name, 'latin1').toString('utf8');
      if (recovered && !recovered.includes('\uFFFD') && Buffer.from(recovered, 'utf8').length > name.length * 0.8) {
        return recovered;
      }
    } catch {
      // Keep original if conversion fails
    }
  }
  return name;
}

function sendProcessError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({
    success: false,
    error: {
      code,
      message,
    },
  });
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

async function extractDocxTextWithTables(buffer: Buffer): Promise<string> {
  try {
    const htmlRes = await mammoth.convertToHtml({ buffer });
    const html = (htmlRes.value || '').trim();
    if (html) {
      // Collapse inline paragraphs inside table cells so cells stay on one row: "Cell A | Cell B"
      const normalizedTableHtml = html.replace(
        /<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/gi,
        (_m, _tag, inner: string) => {
          const cellText = decodeHtmlEntities(
            inner.replace(/<\/?(?:p|div|br)\b[^>]*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
          )
            .replace(/\s+/g, ' ')
            .trim();
          return `${cellText} | `;
        }
      );

      const structured = normalizedTableHtml
        .replace(/<\/tr>/gi, '\n')
        .replace(/<(?:br|hr)\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|h[1-6]|li|div|blockquote)>/gi, '\n')
        .replace(/<li[^>]*>/gi, '• ')
        .replace(/<[^>]+>/g, '')
        .split('\n')
        .map((line) => decodeHtmlEntities(line).replace(/\s*\|\s*$/, '').replace(/[ \t]+/g, ' ').trim())
        .filter((line) => line.length > 0)
        .join('\n');
      if (structured.trim()) {
        return structured.trim();
      }
    }
  } catch {
    // Fall back to extractRawText below
  }

  const rawRes = await mammoth.extractRawText({ buffer });
  return (rawRes.value || '').trim();
}

function buildDeterministicSummary(extractedText: string, filename: string): string {
  const cleanLines = extractedText
    .replace(/\[Page\s+\d+\]/gi, '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const preview = cleanLines.slice(0, 4).join(' ').slice(0, 280);
  return preview
    ? `Extracted text content from ${filename} (${extractedText.length} chars): ${preview}${cleanLines.join(' ').length > 280 ? '…' : ''}`
    : `Processed ${filename} (${extractedText.length} chars extracted).`;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function parseLineTimestampForFallback(line: string): {
  dateRaw: string;
  isoSortKey: string;
  dateCertainty: 'exact' | 'approximate' | 'uncertain';
} | null {
  const isApprox = /\b(approx(?:imately)?|around|roughly|~|about|near)\b/i.test(line);
  let y = '';
  let m = '';
  let d = '';
  let dateMatchStr = '';

  const isoDate = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const dmyDate = line.match(
    /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})\b/i
  );
  const mdyDate = line.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:,\s*|\s+)(\d{4})\b/i
  );

  if (isoDate) {
    [, y, m, d] = isoDate;
    dateMatchStr = isoDate[0];
  } else if (dmyDate) {
    d = dmyDate[1].padStart(2, '0');
    m = MONTH_MAP[dmyDate[2].toLowerCase()] || '';
    y = dmyDate[3];
    dateMatchStr = dmyDate[0];
  } else if (mdyDate) {
    m = MONTH_MAP[mdyDate[1].toLowerCase()] || '';
    d = mdyDate[2].padStart(2, '0');
    y = mdyDate[3];
    dateMatchStr = mdyDate[0];
  }

  const time12 = line.match(/\b(\d{1,2}):(\d{2})\s*(AM|PM)\b/i);
  const time24 = line.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?\b/);
  let hh = '00';
  let mm = '00';
  let timeStr = '';

  if (time12) {
    let hourNum = Number(time12[1]);
    const ampm = time12[3].toUpperCase();
    if (ampm === 'PM' && hourNum < 12) hourNum += 12;
    if (ampm === 'AM' && hourNum === 12) hourNum = 0;
    hh = String(hourNum).padStart(2, '0');
    mm = time12[2];
    timeStr = time12[0];
  } else if (time24) {
    hh = time24[1].padStart(2, '0');
    mm = time24[2];
    timeStr = time24[0];
  }

  if (!y && !m && !d) return null;

  const dateRaw = timeStr ? `${dateMatchStr} ${timeStr}` : dateMatchStr;
  return {
    dateRaw,
    isoSortKey: `${y}-${m}-${d}T${hh}:${mm}`,
    dateCertainty: isApprox ? 'approximate' : 'exact',
  };
}

function extractTimeDisplay(text: string): string {
  const m12 = text.match(/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)\b/i);
  if (m12) return m12[0].replace(/\s+/g, ' ').trim();
  const m24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?\b/);
  if (m24) return m24[0].trim();
  return '';
}

function extractFallbackEntitiesAndFacts(
  extractedText: string,
  filename: string,
  pageRefDefault = 'Page 1'
) {
  const entities: Array<{ category: string; value: string; pageRef: string }> = [];
  const seen = new Set<string>();
  const addEntity = (category: string, value: string, pageRef: string) => {
    const clean = value.trim();
    const key = `${category}:${clean.toLowerCase()}`;
    if (clean && !seen.has(key) && entities.length < 24) {
      seen.add(key);
      entities.push({ category, value: clean, pageRef });
    }
  };

  const preservedDates: string[] = [];
  const timeMatches = extractedText.match(/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|am|pm)?\b/g) || [];
  for (const t of timeMatches.slice(0, 8)) {
    addEntity('date', t, pageRefDefault);
    if (!preservedDates.includes(t.trim())) preservedDates.push(t.trim());
  }

  const dateMatches =
    extractedText.match(
      /\b(?:\d{4}-\d{2}-\d{2}|(?:\d{1,2}\s+)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{1,2})?(?:,?\s+\d{4})?)\b/gi
    ) || [];
  for (const d of dateMatches.slice(0, 8)) {
    addEntity('date', d, pageRefDefault);
    if (!preservedDates.includes(d.trim())) preservedDates.push(d.trim());
  }

  const facts: Array<{ statement: string; pageRef: string; sourceQuote: string }> = [];
  const classifiedEvidence: Array<{
    classification: 'stated_fact' | 'witness_statement' | 'ai_inference' | 'unverified_info';
    statement: string;
    sourceFilename: string;
    pageRef: string;
    supportingQuote: string;
  }> = [];
  const events: Array<{
    dateRaw: string;
    time: string;
    location: string;
    isoSortKey: string;
    dateCertainty: 'exact' | 'approximate' | 'uncertain';
    title: string;
    description: string;
    pageRef: string;
    claimQuote: string;
  }> = [];

  let currentPage = pageRefDefault;
  const rawLines = extractedText.split(/\n+/);
  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;
    const pageMarker = line.match(/^\[(Page\s+\d+|Visual Frame[^\]]*)\]$/i);
    if (pageMarker) {
      currentPage = /visual frame/i.test(pageMarker[1]) ? 'Visual Frame' : pageMarker[1];
      continue;
    }
    if (line.length >= 12 && facts.length < 8) {
      const quote = line.slice(0, 220);
      facts.push({
        statement: quote,
        pageRef: currentPage,
        sourceQuote: quote,
      });
      classifiedEvidence.push({
        classification: /\b(witness|saw|heard|reportedly|alleges?|unverified|unclear)\b/i.test(line)
          ? /\b(reportedly|unverified|unclear|possibly)\b/i.test(line)
            ? 'unverified_info'
            : 'witness_statement'
          : 'stated_fact',
        statement: quote,
        sourceFilename: filename,
        pageRef: currentPage,
        supportingQuote: quote,
      });
    }
    const ts = parseLineTimestampForFallback(line);
    if (ts && line.length >= 16 && events.length < 10) {
      const timeFound = extractTimeDisplay(line);
      events.push({
        dateRaw: ts.dateRaw,
        time: timeFound,
        location: '',
        isoSortKey: ts.isoSortKey,
        dateCertainty: ts.dateCertainty,
        title: line.slice(0, 72) + (line.length > 72 ? '…' : ''),
        description: line.slice(0, 240),
        pageRef: currentPage,
        claimQuote: line.slice(0, 240),
      });
    }
  }

  return { entities, facts, classifiedEvidence, events, preservedDates };
}

function hasImageMagic(buffer: Buffer, type: 'JPG' | 'PNG'): boolean {
  if (type === 'PNG') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

const DOCUMENT_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    extractedText: {
      type: 'string',
      description:
        'Full extracted or OCR text preserving page markers like [Page 1], [Page 2] when available. Leave empty only if document is completely unreadable.',
    },
    pageCount: {
      type: 'integer',
      description: 'Number of pages in the document (1 for single image or text file).',
    },
    summary: {
      type: 'string',
      description:
        'Meaningful executive summary grounded strictly in the actual extracted document text, covering main subject, key findings, preserved dates, times, and locations.',
    },
    summaryDetails: {
      type: 'object',
      properties: {
        mainSubject: {
          type: 'string',
          description: 'Primary subject, incident, or purpose of the document.',
        },
        keyFindings: {
          type: 'array',
          items: { type: 'string' },
          description: '3-5 concise bullet points summarizing key statements and findings from the text.',
        },
        preservedDates: {
          type: 'array',
          items: { type: 'string' },
          description: 'Important dates and times preserved verbatim as written in the document.',
        },
        preservedLocations: {
          type: 'array',
          items: { type: 'string' },
          description: 'Important locations or access points mentioned in the document.',
        },
      },
      required: ['mainSubject', 'keyFindings', 'preservedDates', 'preservedLocations'],
    },
    entities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['person', 'organization', 'location', 'date', 'object', 'identifier', 'event'],
          },
          value: { type: 'string' },
          pageRef: { type: 'string' },
        },
        required: ['category', 'value', 'pageRef'],
      },
    },
    facts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          statement: {
            type: 'string',
            description: 'Directly observable factual claim or witness statement from the document.',
          },
          pageRef: { type: 'string', description: 'e.g. Page 1, Page 2, or Visual Frame' },
          sourceQuote: {
            type: 'string',
            description: 'Exact verbatim quote from the source supporting the statement.',
          },
        },
        required: ['statement', 'pageRef', 'sourceQuote'],
      },
    },
    interpretations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          observation: {
            type: 'string',
            description: 'Analytical hypothesis or investigative lead inferred by AI.',
          },
          reasoning: {
            type: 'string',
            description: 'Why this inference is suggested without claiming certainty.',
          },
          confidence: { type: 'string', enum: ['high', 'moderate', 'tentative'] },
        },
        required: ['observation', 'reasoning', 'confidence'],
      },
    },
    classifiedEvidence: {
      type: 'array',
      description:
        'All extracted evidence items explicitly classified into stated_fact, witness_statement, ai_inference, or unverified_info with page citations and supporting quotes.',
      items: {
        type: 'object',
        properties: {
          classification: {
            type: 'string',
            enum: ['stated_fact', 'witness_statement', 'ai_inference', 'unverified_info'],
          },
          statement: {
            type: 'string',
            description: 'Clear summary of the finding or inference.',
          },
          pageRef: {
            type: 'string',
            description: 'Page reference where the finding appears (e.g. Page 1, Page 2, Visual Frame).',
          },
          supportingQuote: {
            type: 'string',
            description: 'Exact verbatim supporting text from the document (required for source grounding).',
          },
          reasoning: {
            type: 'string',
            description: 'Optional analytical explanation when classification is ai_inference or unverified_info.',
          },
        },
        required: ['classification', 'statement', 'pageRef', 'supportingQuote'],
      },
    },
    events: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dateRaw: {
            type: 'string',
            description:
              'Date/time written in the source (e.g., "18 December 2026" or "2024-11-14 22:15").',
          },
          time: {
            type: 'string',
            description:
              'Time of the event if stated in the source (e.g., "9:00 PM", "approximately 9:30 PM"). Empty string if not stated.',
          },
          location: {
            type: 'string',
            description: 'Location of the event if mentioned in the source. Empty string if omitted.',
          },
          isoSortKey: {
            type: 'string',
            description:
              'Sortable ISO-like timestamp YYYY-MM-DDTHH:mm for ordering (use 9999-12-31T23:59 if wholly undated).',
          },
          dateCertainty: { type: 'string', enum: ['exact', 'approximate', 'uncertain'] },
          title: { type: 'string' },
          description: { type: 'string' },
          pageRef: { type: 'string' },
          claimQuote: {
            type: 'string',
            description: 'Exact verbatim supporting text from the document for this event.',
          },
        },
        required: [
          'dateRaw',
          'time',
          'location',
          'isoSortKey',
          'dateCertainty',
          'title',
          'description',
          'pageRef',
          'claimQuote',
        ],
      },
    },
  },
  required: [
    'extractedText',
    'pageCount',
    'summary',
    'summaryDetails',
    'entities',
    'facts',
    'interpretations',
    'classifiedEvidence',
    'events',
  ],
};

const CONTRADICTION_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: [
              'direct_contradiction',
              'possible_inconsistency',
              'missing_information',
              'unverified_claim',
            ],
          },
          inconsistencyType: {
            type: 'string',
            enum: [
              'conflicting_dates',
              'conflicting_times',
              'conflicting_locations',
              'conflicting_identities',
              'conflicting_sequence',
              'inconsistent_numbers',
              'missing_detail',
              'uncorroborated_claim',
            ],
            description:
              'Primary dimension of the discrepancy: conflicting_dates, conflicting_times, conflicting_locations, conflicting_identities (names/descriptions/vehicles), conflicting_sequence (order of events), inconsistent_numbers (quantities/counts/measurements), missing_detail, or uncorroborated_claim.',
          },
          confidenceLevel: {
            type: 'string',
            enum: ['high', 'moderate', 'low'],
            description:
              'Assessment of how strongly the cited passages refer to the same event and disagree: high (clear direct conflict on the same event), moderate (divergent detail or approximate timing on same event), low (tentative gap or indirect mismatch).',
          },
          title: {
            type: 'string',
            description: 'Clear neutral investigative headline summarizing the cross-document comparison.',
          },
          subjectEvent: {
            type: 'string',
            description:
              'Specific shared event, incident, entity, or fact these claims refer to (e.g., "Evening Delivery Arrival at North Entrance").',
          },
          claims: {
            type: 'array',
            description:
              'All source claims concerning this exact event/subject. Include ALL matching documents (2, 3, or more) in one finding when multiple sources report on the same event.',
            items: {
              type: 'object',
              properties: {
                evidenceId: {
                  type: 'string',
                  description: 'Exact evidenceId from the source header (e.g., EV-NF-001).',
                },
                sourceFilename: {
                  type: 'string',
                  description: 'Exact filename of the source document.',
                },
                pageRef: {
                  type: 'string',
                  description: 'Exact page reference (e.g., Page 1, Page 2, Visual Frame).',
                },
                originalStatement: {
                  type: 'string',
                  description:
                    'Exact verbatim quote copied untouched from the source document. NEVER alter, normalize, or paraphrase.',
                },
                extractedValue: {
                  type: 'string',
                  description:
                    'The exact differing substring (time, date, location, name, count, or phrase) copied verbatim from originalStatement so it can be highlighted side by side (e.g., "9:00 PM", "9:30 PM", "Pier 7").',
                },
              },
              required: [
                'evidenceId',
                'sourceFilename',
                'pageRef',
                'originalStatement',
                'extractedValue',
              ],
            },
          },
          explanation: {
            type: 'string',
            description:
              'Strictly neutral explanation describing why the claims may disagree or require verification. NEVER decide which source/witness is correct or invent an actual true value.',
          },
        },
        required: [
          'category',
          'inconsistencyType',
          'confidenceLevel',
          'title',
          'subjectEvent',
          'claims',
          'explanation',
        ],
      },
    },
  },
  required: ['findings'],
};

const ASK_SCHEMA = {
  type: 'object',
  properties: {
    answer: {
      type: 'string',
      description:
        'Concise direct answer summarizing what the retrieved documents establish. If evidence is insufficient, state explicitly what is missing.',
    },
    insufficientEvidence: { type: 'boolean' },
    sourceClaims: {
      type: 'array',
      description:
        'Direct factual statements or witness/report assertions extracted straight from the source documents, each paired with a short verbatim excerpt.',
      items: {
        type: 'object',
        properties: {
          claim: {
            type: 'string',
            description: 'Concise factual statement strictly grounded in the quoted source.',
          },
          filename: { type: 'string' },
          evidenceId: { type: 'string' },
          pageRef: { type: 'string' },
          excerpt: {
            type: 'string',
            description: 'Short verbatim quote copied directly from the source document.',
          },
        },
        required: ['claim', 'filename', 'evidenceId', 'pageRef', 'excerpt'],
      },
    },
    aiInterpretation: {
      type: 'string',
      description:
        'Analytical synthesis, cross-document comparison, or explanation of gaps/uncertainty clearly separated from direct source facts. Never present speculation as fact.',
    },
    citations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          filename: { type: 'string' },
          evidenceId: { type: 'string' },
          pageRef: { type: 'string' },
          excerpt: { type: 'string' },
        },
        required: ['filename', 'evidenceId', 'pageRef', 'excerpt'],
      },
    },
  },
  required: ['answer', 'insufficientEvidence', 'sourceClaims', 'aiInterpretation', 'citations'],
};

const REPORT_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    methodologyNote: { type: 'string' },
    keyFindings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          finding: { type: 'string' },
          citations: { type: 'string' },
          distinction: { type: 'string', enum: ['verified_fact', 'ai_synthesis'] },
        },
        required: ['finding', 'citations', 'distinction'],
      },
    },
    recommendedNextSteps: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['executiveSummary', 'methodologyNote', 'keyFindings', 'recommendedNextSteps'],
};

const TIMELINE_EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    events: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          evidenceId: { type: 'string', description: 'Exact evidenceId from source header.' },
          sourceFilename: { type: 'string', description: 'Exact filename from source header.' },
          pageRef: { type: 'string', description: 'Exact page reference, e.g. Page 1, Visual Frame.' },
          dateRaw: {
            type: 'string',
            description: 'Date/time string exactly as written or indicated in the source.',
          },
          time: {
            type: 'string',
            description: 'Time stated in source (e.g. "9:00 PM"), or empty string if unavailable.',
          },
          location: {
            type: 'string',
            description: 'Location stated in source, or empty string if unavailable.',
          },
          category: {
            type: 'string',
            enum: [
              'delivery_arrival',
              'witness_report',
              'security_log',
              'transit_movement',
              'site_condition',
              'investigation_note',
            ],
            description:
              'Event category: delivery_arrival, witness_report, security_log, transit_movement, site_condition, or investigation_note.',
          },
          claimType: {
            type: 'string',
            enum: ['document_content', 'ai_interpretation'],
            description:
              'Use document_content for events stated directly inside the source file. Use ai_interpretation only for inferred ordering or analytical note clearly separated from verbatim source facts.',
          },
          isoSortKey: {
            type: 'string',
            description:
              'Normalized sortable timestamp YYYY-MM-DDTHH:mm (or 9999-12-31T23:59 if wholly undated/unspecified).',
          },
          dateCertainty: { type: 'string', enum: ['exact', 'approximate', 'uncertain'] },
          title: { type: 'string' },
          description: { type: 'string' },
          claimQuote: {
            type: 'string',
            description: 'Verbatim excerpt from the source document supporting this event.',
          },
        },
        required: [
          'evidenceId',
          'sourceFilename',
          'pageRef',
          'dateRaw',
          'category',
          'claimType',
          'isoSortKey',
          'dateCertainty',
          'title',
          'description',
          'claimQuote',
        ],
      },
    },
  },
  required: ['events'],
};

interface InputDocForAnalysis {
  id?: string;
  evidenceId: string;
  filename: string;
  fileType: string;
  sourceLabel?: string;
  pageCount?: number;
  extractedText: string;
  summary: string;
}

interface ParsedAnalysisOutput {
  extractedText: string;
  pageCount: number;
  summary: string;
  summaryDetails?: {
    mainSubject: string;
    keyFindings: string[];
    preservedDates: string[];
    preservedLocations: string[];
  };
  entities: Array<{ category: string; value: string; pageRef: string }>;
  facts: Array<{ statement: string; pageRef: string; sourceQuote: string }>;
  interpretations: Array<{ observation: string; reasoning: string; confidence: string }>;
  classifiedEvidence?: Array<{
    classification: 'stated_fact' | 'witness_statement' | 'ai_inference' | 'unverified_info';
    statement: string;
    pageRef: string;
    supportingQuote: string;
    reasoning?: string;
  }>;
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

const PHASE2_DOC_SYSTEM_INSTRUCTION =
  'You are an objective forensic document intelligence analyst for THE STARK FILES. ' +
  'Perform Phase 2 Advanced Document Intelligence strictly from the provided source document:\n' +
  '1. AI DOCUMENT SUMMARISATION: Write a clear summary covering main subject, key findings, and important statements while preserving exact dates, times, and locations. Never invent details.\n' +
  '2. ENTITY EXTRACTION: Extract all People & witness names ("person"), Organisations ("organization"), Locations ("location"), Dates & times ("date"), Important objects ("object"), Identifiers/plates/badges ("identifier"), and Key Events ("event") with exact pageRef.\n' +
  '3. EVENT EXTRACTION: For every event, provide description, dateRaw, time (if available, else ""), location (if available, else ""), exact pageRef, and verbatim claimQuote.\n' +
  '4. EVIDENCE CLASSIFICATION: Classify extracted findings into four exact types inside classifiedEvidence:\n' +
  '   - "stated_fact": Directly stated factual observation or automated record.\n' +
  '   - "witness_statement": Account, claim, or recollection attributed to a named/unnamed person or report.\n' +
  '   - "ai_inference": Analytical hypothesis or investigative lead inferred by AI (never claim certainty).\n' +
  '   - "unverified_info": Approximate, hearsay, unsigned, or unconfirmed assertion requiring corroboration.\n' +
  '5. SOURCE VERIFICATION: Every extracted finding, fact, and event MUST include exact supportingQuote / claimQuote copied verbatim from the source document and the page number (e.g., "Page 1", "Visual Frame"). Never fabricate quotes, dates, or sources.';

async function runAdvancedIntelligenceAnalysis(opts: {
  cleanFilename: string;
  detectedType: 'PDF' | 'DOCX' | 'TXT' | 'JPG' | 'PNG';
  interactionInput:
    | string
    | Array<{ type: 'text'; text: string } | { type: 'image' | 'document'; mime_type: string; data: string }>;
  authoritativeText: string;
  authoritativePageCount: number;
  extractionMethod: string;
  hasAuthoritativeLocalText: boolean;
  aiTimeoutMs: number;
  maxAttempts: number;
}) {
  const {
    cleanFilename,
    detectedType,
    interactionInput,
    authoritativeText,
    authoritativePageCount,
    extractionMethod,
    hasAuthoritativeLocalText,
    aiTimeoutMs,
    maxAttempts,
  } = opts;

  const extractionNote = hasAuthoritativeLocalText
    ? ' Note: Full document text is already preserved locally, so set extractedText to "PRESERVED_LOCALLY" and extract complete summaryDetails, all entity categories (including object and event), classifiedEvidence, and grounded events.'
    : '';

  let parsed: ParsedAnalysisOutput | null = null;
  let aiEnriched = false;
  let aiNote = '';
  let aiStatusCode = 200;

  try {
    const ai = getAiClient();
    const aiPromise = createInteractionWithRetry(
      ai,
      {
        model: MODEL_ID,
        input:
          typeof interactionInput === 'string'
            ? `${interactionInput}${extractionNote}`
            : interactionInput,
        system_instruction: PHASE2_DOC_SYSTEM_INSTRUCTION,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DOCUMENT_ANALYSIS_SCHEMA,
        },
      },
      maxAttempts
    );

    const interaction =
      aiTimeoutMs > 0
        ? await Promise.race([
            aiPromise,
            new Promise<never>((_, rejectTimeout) =>
              setTimeout(
                () => rejectTimeout(new Error(`AI intelligence request timed out after ${Math.round(aiTimeoutMs / 1000)}s.`)),
                aiTimeoutMs
              )
            ),
          ])
        : await aiPromise;

    parsed = parseJsonSafe<ParsedAnalysisOutput>(interaction.output_text);
    if (parsed) {
      aiEnriched = true;
    } else {
      aiNote = 'AI model returned malformed structured output.';
      aiStatusCode = 502;
    }
  } catch (aiErr) {
    const formatted = formatGeminiError(aiErr);
    aiStatusCode = formatted.status;
    aiNote = formatted.message;
  }

  const aiText = (parsed?.extractedText || '').trim();
  const finalExtractedText =
    authoritativeText || (aiText === 'PRESERVED_LOCALLY' ? '' : aiText);

  if (!finalExtractedText) {
    return {
      ok: false as const,
      statusCode: !hasAuthoritativeLocalText && aiStatusCode !== 200 ? aiStatusCode : 422,
      errorCode: !hasAuthoritativeLocalText && aiStatusCode !== 200 ? 'OCR_PROCESSING_ERROR' : 'NO_READABLE_CONTENT',
      errorMessage:
        !hasAuthoritativeLocalText && aiNote
          ? aiNote
          : `No readable text or OCR content could be extracted from "${cleanFilename}".`,
    };
  }

  const defaultPageRef = detectedType === 'JPG' || detectedType === 'PNG' ? 'Visual Frame' : 'Page 1';
  const fallbackMeta = extractFallbackEntitiesAndFacts(
    finalExtractedText,
    cleanFilename,
    defaultPageRef
  );

  const groundTarget = finalExtractedText;
  const ALLOWED_ENTITY_CATS = new Set([
    'person',
    'organization',
    'location',
    'date',
    'object',
    'identifier',
    'event',
  ]);

  const rawEntities = parsed?.entities && parsed.entities.length > 0 ? parsed.entities : fallbackMeta.entities;
  const finalEntities = rawEntities
    .filter((e) => e && typeof e.value === 'string' && e.value.trim())
    .map((e) => ({
      category: ALLOWED_ENTITY_CATS.has(e.category) ? e.category : 'identifier',
      value: e.value.trim(),
      pageRef: (e.pageRef || defaultPageRef).trim(),
    }));

  const groundedFacts = (parsed?.facts || [])
    .filter((f) => {
      if (!(f.statement || '').trim()) return false;
      const q = (f.sourceQuote || '').trim().replace(/^["“]|["”]$/g, '');
      return Boolean(q) && hasTextGrounding(q, groundTarget);
    })
    .map((f) => ({
      statement: f.statement.trim(),
      pageRef: (f.pageRef || defaultPageRef).trim(),
      sourceQuote: f.sourceQuote.trim().replace(/^["“]|["”]$/g, ''),
    }));

  const finalFacts =
    aiEnriched && groundedFacts.length > 0
      ? groundedFacts
      : aiEnriched && parsed?.facts && parsed.facts.length > 0
        ? groundedFacts
        : fallbackMeta.facts;

  const finalInterpretations = aiEnriched ? parsed?.interpretations || [] : [];

  const ALLOWED_CLASSES = new Set([
    'stated_fact',
    'witness_statement',
    'ai_inference',
    'unverified_info',
  ]);

  const groundedClassified = (parsed?.classifiedEvidence || [])
    .map((c) => {
      const cls = ALLOWED_CLASSES.has(c.classification) ? c.classification : 'unverified_info';
      const cleanQuote = (c.supportingQuote || '').trim().replace(/^["“]|["”]$/g, '');
      const cleanStmt = (c.statement || '').trim();
      if (!cleanStmt) return null;
      const isGrounded = cleanQuote ? hasTextGrounding(cleanQuote, groundTarget) : false;
      if (!isGrounded && cls !== 'ai_inference') return null;
      return {
        classification: cls,
        statement: cleanStmt,
        sourceFilename: cleanFilename,
        pageRef: (c.pageRef || defaultPageRef).trim(),
        supportingQuote: isGrounded ? cleanQuote : '',
        reasoning: (c.reasoning || '').trim() || undefined,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Backfill interpretations/facts into classifiedEvidence if AI returned sparse classifiedEvidence
  const finalClassifiedEvidence =
    aiEnriched && groundedClassified.length > 0
      ? groundedClassified
      : [
          ...finalFacts.map((f) => ({
            classification: 'stated_fact' as const,
            statement: f.statement,
            sourceFilename: cleanFilename,
            pageRef: f.pageRef,
            supportingQuote: f.sourceQuote,
          })),
          ...finalInterpretations.map((interp) => ({
            classification: 'ai_inference' as const,
            statement: interp.observation,
            sourceFilename: cleanFilename,
            pageRef: defaultPageRef,
            supportingQuote: '',
            reasoning: interp.reasoning,
          })),
        ];

  const aiEvents = (parsed?.events || [])
    .filter((ev) => {
      const cleanQuote = (ev.claimQuote || '').trim().replace(/^["“]|["”]$/g, '');
      return Boolean((ev.title || ev.description || '').trim() && cleanQuote && hasTextGrounding(cleanQuote, groundTarget));
    })
    .map((ev) => {
      const { isoSortKey, dateCertainty } = normalizeIsoAndCertainty(
        ev.isoSortKey,
        ev.dateRaw,
        ev.dateCertainty
      );
      const cleanQuote = ev.claimQuote.trim().replace(/^["“]|["”]$/g, '');
      const timeVal = (ev.time || '').trim() || extractTimeDisplay(ev.dateRaw || cleanQuote);
      return {
        dateRaw: (ev.dateRaw || '').trim() || 'Date Unspecified',
        time: timeVal,
        location: (ev.location || '').trim(),
        isoSortKey,
        dateCertainty,
        title: (ev.title || ev.description || 'Extracted Event').trim(),
        description: (ev.description || ev.title || '').trim(),
        pageRef: (ev.pageRef || defaultPageRef).trim(),
        claimQuote: cleanQuote,
      };
    })
    .sort((a, b) => a.isoSortKey.localeCompare(b.isoSortKey));

  const normalizedEvents = aiEvents.length > 0 ? aiEvents : fallbackMeta.events;

  const extractedEvents = normalizedEvents.map((ev) => ({
    description: ev.description || ev.title,
    date: ev.dateRaw,
    time: ev.time || '',
    location: ev.location || '',
    sourceFilename: cleanFilename,
    pageRef: ev.pageRef,
    supportingText: ev.claimQuote,
    isoSortKey: ev.isoSortKey,
    dateCertainty: ev.dateCertainty,
  }));

  const finalSummary = aiEnriched && (parsed?.summary || '').trim()
    ? parsed!.summary.trim()
    : `${buildDeterministicSummary(finalExtractedText, cleanFilename)}${aiNote ? ` [AI summarisation unavailable: ${aiNote}]` : ''}`;

  const summaryDetails =
    aiEnriched && parsed?.summaryDetails
      ? {
          mainSubject: (parsed.summaryDetails.mainSubject || '').trim() || cleanFilename,
          keyFindings: Array.isArray(parsed.summaryDetails.keyFindings)
            ? parsed.summaryDetails.keyFindings.map((s) => s.trim()).filter(Boolean)
            : [],
          preservedDates: Array.isArray(parsed.summaryDetails.preservedDates)
            ? parsed.summaryDetails.preservedDates.map((s) => s.trim()).filter(Boolean)
            : fallbackMeta.preservedDates,
          preservedLocations: Array.isArray(parsed.summaryDetails.preservedLocations)
            ? parsed.summaryDetails.preservedLocations.map((s) => s.trim()).filter(Boolean)
            : [],
        }
      : {
          mainSubject: aiNote
            ? `Direct local text extraction for ${cleanFilename} (AI intelligence pending/unavailable)`
            : `Extracted record: ${cleanFilename}`,
          keyFindings: finalFacts.slice(0, 3).map((f) => f.statement),
          preservedDates: fallbackMeta.preservedDates,
          preservedLocations: finalEntities
            .filter((e) => e.category === 'location')
            .map((e) => e.value),
        };

  const fullMethodLabel = aiEnriched
    ? `${extractionMethod} + Phase 2 AI Intelligence`
    : `${extractionMethod} (Local Direct Extraction · AI summary unavailable)`;

  return {
    ok: true as const,
    extractedText: finalExtractedText,
    pageCount: Math.max(1, authoritativePageCount || Number(parsed?.pageCount) || 1),
    extractionMethod: fullMethodLabel,
    aiEnriched,
    aiStatusNote: aiEnriched ? '' : aiNote || 'AI service did not complete enrichment.',
    aiStatusCode,
    summary: finalSummary,
    summaryDetails,
    entities: finalEntities,
    facts: finalFacts,
    interpretations: finalInterpretations,
    classifiedEvidence: finalClassifiedEvidence,
    extractedEvents,
    events: normalizedEvents,
  };
}

async function retrieveEvidenceForQuestion(
  queryText: string,
  docs: InputDocForAnalysis[]
): Promise<{
  contextText: string;
  retrievedPassagesCount: number;
  retrievalMode: 'hybrid' | 'keyword';
  matchedDocumentCount: number;
}> {
  const allChunks = docs.flatMap((d) => splitDocIntoPageChunks(d)).slice(0, 80);
  const lowerQuery = queryText.toLowerCase();
  const tokens = lowerQuery
    .replace(/[^a-z0-9:\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (allChunks.length === 0) {
    const fallbackText = docs
      .map(
        (doc) =>
          `=== DOCUMENT [${doc.evidenceId}] ${doc.filename} (${doc.fileType}, ${doc.pageCount ?? 1} pages) ===\n` +
          `Summary: ${doc.summary}\n` +
          `Content:\n${doc.extractedText.slice(0, 12000)}`
      )
      .join('\n\n');
    return {
      contextText: fallbackText,
      retrievedPassagesCount: docs.length,
      retrievalMode: 'keyword',
      matchedDocumentCount: docs.length,
    };
  }

  const keywordScores = allChunks.map((chunk) => {
    const hay = `${chunk.filename} ${chunk.evidenceId} ${chunk.pageRef} ${chunk.text}`.toLowerCase();
    if (hay.includes(lowerQuery)) return 1.0;
    if (tokens.length === 0) return 0.25;
    let hits = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) hits++;
    }
    return hits / tokens.length;
  });

  let semanticScores: number[] = allChunks.map(() => 0);
  let retrievalMode: 'hybrid' | 'keyword' = 'keyword';

  try {
    const ai = getAiClient();
    const embedRes = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [
        { parts: [{ text: queryText }] },
        ...allChunks.map((c) => ({
          parts: [{ text: `${c.filename} (${c.pageRef}): ${c.text}` }],
        })),
      ],
    });
    const vectors = embedRes.embeddings || [];
    const queryVec = vectors[0]?.values || [];
    if (queryVec.length > 0 && vectors.length === allChunks.length + 1) {
      retrievalMode = 'hybrid';
      semanticScores = allChunks.map((_, idx) => {
        const chunkVec = vectors[idx + 1]?.values || [];
        return Math.max(0, cosineSimilarity(queryVec, chunkVec));
      });
    }
  } catch (err) {
    console.warn('Ask retrieval semantic fallback to keyword:', err);
  }

  const ranked = allChunks
    .map((chunk, idx) => {
      const kw = keywordScores[idx];
      const sem = semanticScores[idx];
      const score = retrievalMode === 'hybrid' ? kw * 0.55 + sem * 0.45 : kw;
      return { chunk, score, kw, sem };
    })
    .sort((a, b) => b.score - a.score);

  // Broad synthesis or temporal filtering queries benefit from checking every document
  const isBroadQuery =
    /\b(all|every|reports|disagree|contradict|inconsisten|timeline|before|after|unverified|missing|summary|what happened|chronolog)\b/i.test(
      queryText
    ) || docs.length <= 6;

  const selectedChunks: typeof ranked = [];
  const seenKeys = new Set<string>();

  for (const item of ranked.slice(0, 18)) {
    const key = `${item.chunk.filename}::${item.chunk.pageRef}::${item.chunk.text.slice(0, 60)}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      selectedChunks.push(item);
    }
  }

  if (isBroadQuery) {
    for (const doc of docs) {
      const bestForDoc = ranked.find((r) => r.chunk.filename === doc.filename);
      if (bestForDoc) {
        const key = `${bestForDoc.chunk.filename}::${bestForDoc.chunk.pageRef}::${bestForDoc.chunk.text.slice(0, 60)}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          selectedChunks.push(bestForDoc);
        }
      }
    }
  }

  const retrievedPassagesCount = selectedChunks.filter(
    (item) => item.kw > 0 || item.sem >= 0.42 || isBroadQuery
  ).length || selectedChunks.length;
  const matchedDocs = new Set(selectedChunks.map((c) => c.chunk.filename));

  const docHeaders = docs
    .map(
      (d) =>
        `- [${d.evidenceId}] ${d.filename} (${d.fileType}, ${d.pageCount ?? 1} pages) — Summary: ${d.summary}`
    )
    .join('\n');

  const passagesBlock = selectedChunks
    .map(
      ({ chunk, score }, idx) =>
        `[PASSAGE ${idx + 1}] Source: [${chunk.evidenceId}] ${chunk.filename} | Page: ${chunk.pageRef} | Relevance: ${(score * 100).toFixed(0)}%\n` +
        `${chunk.text}`
    )
    .join('\n\n---\n\n');

  return {
    contextText: `INDEXED DOCUMENT CATALOG:\n${docHeaders}\n\nRETRIEVED RELEVANT PASSAGES:\n${passagesBlock}`,
    retrievedPassagesCount,
    retrievalMode,
    matchedDocumentCount: matchedDocs.size,
  };
}

function hasTextGrounding(excerpt: string, docText: string): boolean {
  const cleanExcerpt = excerpt
    .toLowerCase()
    .replace(/[^a-z0-9:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanExcerpt) return false;

  const cleanDoc = docText
    .toLowerCase()
    .replace(/[^a-z0-9:\s]/g, ' ')
    .replace(/\s+/g, ' ');

  if (cleanDoc.includes(cleanExcerpt)) return true;

  const words = cleanExcerpt.split(' ').filter((w) => w.length >= 3);
  if (words.length === 0) return cleanDoc.includes(cleanExcerpt);
  const matchedWords = words.filter((w) => cleanDoc.includes(w));
  return matchedWords.length / words.length >= 0.55;
}

function normalizeIsoAndCertainty(
  rawKey: string,
  dateRaw: string,
  certainty: 'exact' | 'approximate' | 'uncertain'
): { isoSortKey: string; dateCertainty: 'exact' | 'approximate' | 'uncertain' } {
  const cleanRaw = (dateRaw || '').trim();
  const cleanKey = (rawKey || '').trim();
  const lowerRaw = cleanRaw.toLowerCase();

  const uncertaintyCue =
    !cleanRaw ||
    /\b(unclear|unknown|unspecified|undated|approx|around|roughly|possibly|maybe|either|or|early|late|mid|sometime|estimated|unverified)\b/i.test(
      lowerRaw
    );

  // Full YYYY-MM-DDTHH:mm
  const fullMatch = cleanKey.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/);
  if (fullMatch) {
    const [, y, m, d, hh, mm] = fullMatch;
    if (y === '9999') {
      return { isoSortKey: '9999-12-31T23:59', dateCertainty: 'uncertain' };
    }
    const normalizedCertainty =
      uncertaintyCue && certainty === 'exact' ? 'approximate' : certainty;
    return {
      isoSortKey: `${y}-${m}-${d}T${hh}:${mm}`,
      dateCertainty: normalizedCertainty,
    };
  }

  // Date only YYYY-MM-DD
  const dateOnlyMatch = cleanKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return {
      isoSortKey: `${y}-${m}-${d}T00:00`,
      dateCertainty: uncertaintyCue ? 'uncertain' : certainty === 'exact' ? 'exact' : certainty,
    };
  }

  // Partial YYYY-MM
  const monthMatch = cleanKey.match(/^(\d{4})-(\d{2})$/);
  if (monthMatch) {
    return {
      isoSortKey: `${monthMatch[1]}-${monthMatch[2]}-01T00:00`,
      dateCertainty: 'uncertain',
    };
  }

  // Partial YYYY
  const yearMatch = cleanKey.match(/^(\d{4})$/);
  if (yearMatch && yearMatch[1] !== '9999') {
    return {
      isoSortKey: `${yearMatch[1]}-01-01T00:00`,
      dateCertainty: 'uncertain',
    };
  }

  return {
    isoSortKey: '9999-12-31T23:59',
    dateCertainty: 'uncertain',
  };
}

interface PagePassageChunk {
  documentId: string;
  evidenceId: string;
  filename: string;
  fileType: string;
  sourceLabel: string;
  pageRef: string;
  text: string;
}

function splitDocIntoPageChunks(doc: InputDocForAnalysis): PagePassageChunk[] {
  const fullText = (doc.extractedText || '').trim();
  if (!fullText) return [];

  const markerRegex = /\[([^\]]+)\]/g;
  const matches = [...fullText.matchAll(markerRegex)];
  const pages: Array<{ pageRef: string; content: string }> = [];

  if (matches.length === 0) {
    pages.push({ pageRef: 'Page 1', content: fullText });
  } else {
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : fullText.length;
      const content = fullText.slice(start, end).trim();
      const rawLabel = m[1].trim();
      const pageRef = /visual frame/i.test(rawLabel) ? 'Visual Frame' : rawLabel;
      if (content) {
        pages.push({ pageRef, content });
      }
    }
  }

  const chunks: PagePassageChunk[] = [];
  for (const pg of pages) {
    if (pg.content.length <= 750) {
      chunks.push({
        documentId: doc.id || '',
        evidenceId: doc.evidenceId,
        filename: doc.filename,
        fileType: doc.fileType,
        sourceLabel: doc.sourceLabel || '',
        pageRef: pg.pageRef,
        text: pg.content,
      });
    } else {
      const paragraphs = pg.content.split(/\n{2,}/).filter((p) => p.trim().length > 0);
      let current = '';
      for (const para of paragraphs) {
        if (current && current.length + para.length + 2 > 750) {
          chunks.push({
            documentId: doc.id || '',
            evidenceId: doc.evidenceId,
            filename: doc.filename,
            fileType: doc.fileType,
            sourceLabel: doc.sourceLabel || '',
            pageRef: pg.pageRef,
            text: current.trim(),
          });
          current = para;
        } else {
          current = current ? `${current}\n\n${para}` : para;
        }
      }
      if (current.trim()) {
        // Handle single huge paragraph with sliding window
        if (current.length > 900) {
          for (let start = 0; start < current.length; start += 650) {
            chunks.push({
              documentId: doc.id || '',
              evidenceId: doc.evidenceId,
              filename: doc.filename,
              fileType: doc.fileType,
              sourceLabel: doc.sourceLabel || '',
              pageRef: pg.pageRef,
              text: current.slice(start, start + 750).trim(),
            });
          }
        } else {
          chunks.push({
            documentId: doc.id || '',
            evidenceId: doc.evidenceId,
            filename: doc.filename,
            fileType: doc.fileType,
            sourceLabel: doc.sourceLabel || '',
            pageRef: pg.pageRef,
            text: current.trim(),
          });
        }
      }
    }
  }
  return chunks;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'the-stark-files', timestamp: new Date().toISOString() });
  });

  // Process uploaded PDF, DOCX, TXT, JPG, PNG with real extraction, PDF page preservation, OCR, and AI analysis
  app.post('/api/evidence/process', async (req: Request, res: Response) => {
    await new Promise<void>((resolve) => {
      upload.single('file')(req, res, async (uploadErr: unknown) => {
        try {
          if (uploadErr) {
            if (uploadErr instanceof multer.MulterError) {
              const msg =
                uploadErr.code === 'LIMIT_FILE_SIZE'
                  ? 'File exceeds the 15 MB per-file upload limit.'
                  : `Upload validation failed: ${uploadErr.message}`;
              sendProcessError(res, 400, 'UPLOAD_VALIDATION_ERROR', msg);
              resolve();
              return;
            }
            const msg = uploadErr instanceof Error ? uploadErr.message : 'Invalid file upload.';
            sendProcessError(res, 400, 'UPLOAD_VALIDATION_ERROR', msg);
            resolve();
            return;
          }

          const file = req.file;
          if (!file) {
            sendProcessError(
              res,
              400,
              'NO_FILE_UPLOADED',
              'No file was received in the multipart upload request.'
            );
            resolve();
            return;
          }

          const cleanFilename = decodeMultipartFilename(file.originalname, req.body?.originalFilename);
          const detectedType = detectFileType(cleanFilename, file.mimetype);
          if (!detectedType) {
            sendProcessError(
              res,
              400,
              'UNSUPPORTED_FILE_TYPE',
              `Unsupported file format for "${cleanFilename}". Upload PDF, DOCX, TXT, JPG, or PNG.`
            );
            resolve();
            return;
          }

          if (file.size === 0 || file.buffer.length === 0) {
            sendProcessError(
              res,
              400,
              'EMPTY_FILE_ERROR',
              `File "${cleanFilename}" is empty (0 bytes) and cannot be processed.`
            );
            resolve();
            return;
          }

          const requestedDocId =
            typeof req.body?.documentId === 'string' && req.body.documentId.trim()
              ? req.body.documentId.trim()
              : `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

          let interactionInput:
            | string
            | Array<
                | { type: 'text'; text: string }
                | { type: 'image' | 'document'; mime_type: string; data: string }
              >;
          let authoritativeText = '';
          let authoritativePageCount = 1;
          let extractionMethod = '';

          if (detectedType === 'TXT') {
            if (isProbablyBinaryText(file.buffer)) {
              sendProcessError(
                res,
                400,
                'INVALID_TEXT_ENCODING',
                `File "${cleanFilename}" contains binary or unreadable characters rather than valid plain text.`
              );
              resolve();
              return;
            }
            const decodedText = new TextDecoder('utf-8', { fatal: false })
              .decode(file.buffer)
              .replace(/^\uFEFF/, '')
              .replace(/\r\n?/g, '\n')
              .trim();
            if (!decodedText) {
              sendProcessError(
                res,
                400,
                'EMPTY_TEXT_CONTENT',
                `Text file "${cleanFilename}" contains no readable text.`
              );
              resolve();
              return;
            }
            authoritativeText = /^\[Page\s+\d+\]/im.test(decodedText)
              ? decodedText
              : `[Page 1]\n${decodedText}`;
            authoritativePageCount = (authoritativeText.match(/\[Page\s+\d+\]/gi) || []).length || 1;
            extractionMethod = 'Direct UTF-8 Text Parser';
            interactionInput =
              `Analyze the following plain-text document "${cleanFilename}". ` +
              `Extract summary, people, dates, organizations, locations, identifiers, facts (with pageRef), interpretations, and chronological events.\n\n` +
              `DOCUMENT CONTENT:\n${authoritativeText.slice(0, 60000)}`;
          } else if (detectedType === 'DOCX') {
            if (!hasZipMagic(file.buffer)) {
              sendProcessError(
                res,
                400,
                'CORRUPTED_DOCX',
                `Unreadable or corrupted DOCX file "${cleanFilename}". The file does not match a valid Word archive.`
              );
              resolve();
              return;
            }
            let docxText = '';
            try {
              docxText = await extractDocxTextWithTables(file.buffer);
            } catch {
              sendProcessError(
                res,
                400,
                'DOCX_PARSE_ERROR',
                `Unreadable or corrupted DOCX file "${cleanFilename}". Unable to parse Word paragraphs or tables.`
              );
              resolve();
              return;
            }
            if (!docxText) {
              sendProcessError(
                res,
                400,
                'EMPTY_DOCX_CONTENT',
                `Word document "${cleanFilename}" is empty or contains no extractable text.`
              );
              resolve();
              return;
            }
            authoritativeText = /^\[Page\s+\d+\]/im.test(docxText)
              ? docxText
              : `[Page 1]\n${docxText}`;
            authoritativePageCount = (authoritativeText.match(/\[Page\s+\d+\]/gi) || []).length || 1;
            extractionMethod = 'DOCX Paragraph & Table Extractor';
            interactionInput =
              `Analyze the following extracted DOCX document "${cleanFilename}". ` +
              `Extract summary, people, dates, organizations, locations, identifiers, facts (with pageRef), interpretations, and chronological events.\n\n` +
              `DOCUMENT CONTENT:\n${authoritativeText.slice(0, 60000)}`;
          } else if (detectedType === 'PDF') {
            if (!hasPdfMagic(file.buffer)) {
              sendProcessError(
                res,
                400,
                'INVALID_PDF_HEADER',
                `Unreadable or invalid PDF file "${cleanFilename}". Missing valid PDF header.`
              );
              resolve();
              return;
            }

            let pdfPages: string[] = [];
            let totalPages = 1;
            try {
              const parsedPdf = await extractText(new Uint8Array(file.buffer), { mergePages: false });
              totalPages = Math.max(1, Number(parsedPdf.totalPages) || 1);
              pdfPages = Array.isArray(parsedPdf.text) ? parsedPdf.text : [];
            } catch {
              sendProcessError(
                res,
                400,
                'PDF_PARSE_ERROR',
                `Unreadable, encrypted, or corrupted PDF file "${cleanFilename}".`
              );
              resolve();
              return;
            }

            const pageBlocks = pdfPages.map((pageTxt, idx) => {
              const clean = (pageTxt || '').trim();
              return `[Page ${idx + 1}]\n${clean}`;
            });
            const combinedNonEmptyChars = pdfPages.join('').replace(/\s+/g, '').length;
            authoritativePageCount = totalPages;

            if (combinedNonEmptyChars >= 25) {
              authoritativeText = pageBlocks.join('\n\n');
              extractionMethod = `PDF Page Parser (${totalPages} pg)`;
              interactionInput =
                `Analyze the following multi-page PDF document "${cleanFilename}" (${totalPages} total pages). ` +
                `Every page is marked [Page 1], [Page 2], etc. Cite exact page numbers in every entity, fact, and event.\n\n` +
                `EXTRACTED PDF PAGES:\n${authoritativeText.slice(0, 65000)}`;
            } else {
              const base64Pdf = file.buffer.toString('base64');
              extractionMethod = `PDF Optical OCR (${totalPages} pg) via Gemini Vision`;
              interactionInput = [
                {
                  type: 'document',
                  mime_type: 'application/pdf',
                  data: base64Pdf,
                },
                {
                  type: 'text',
                  text:
                    `This PDF "${cleanFilename}" (${totalPages} page(s)) appears to be image-based or scanned. ` +
                    `Perform full OCR across all ${totalPages} pages, marking each page explicitly as [Page 1], [Page 2], etc. ` +
                    `If no readable text exists on any page, leave extractedText empty. Otherwise extract all text verbatim, plus summary, entities (dates, people, organizations, locations, identifiers), facts with pageRef, interpretations, and events.`,
                },
              ];
            }
          } else {
            if (!hasImageMagic(file.buffer, detectedType)) {
              sendProcessError(
                res,
                400,
                'CORRUPTED_IMAGE',
                `Unreadable or corrupted ${detectedType} file "${cleanFilename}". File bytes do not match ${detectedType} format.`
              );
              resolve();
              return;
            }
            const mime = detectedType === 'PNG' ? 'image/png' : 'image/jpeg';
            const base64Img = file.buffer.toString('base64');
            extractionMethod = `${detectedType} OCR & Visual Analysis via Gemini Vision`;
            interactionInput = [
              {
                type: 'image',
                mime_type: mime,
                data: base64Img,
              },
              {
                type: 'text',
                text:
                  `Perform OCR and forensic inspection on "${cleanFilename}". ` +
                  `1) Transcribe ALL visible printed or handwritten text, timestamps, signs, plates, or labels verbatim under [Visual Frame / OCR] in extractedText. ` +
                  `2) Extract concrete observable details into facts (pageRef: "Visual Frame") and keep any hypotheses strictly inside interpretations. ` +
                  `3) Extract dates, people, organizations, locations, identifiers, and dated events.`,
              },
            ];
          }

          const hasAuthoritativeLocalText = Boolean(authoritativeText);
          const analysis = await runAdvancedIntelligenceAnalysis({
            cleanFilename,
            detectedType,
            interactionInput,
            authoritativeText,
            authoritativePageCount,
            extractionMethod,
            hasAuthoritativeLocalText,
            aiTimeoutMs: hasAuthoritativeLocalText ? 22000 : 0,
            maxAttempts: hasAuthoritativeLocalText ? 1 : 3,
          });

          if (!analysis.ok) {
            sendProcessError(res, analysis.statusCode, analysis.errorCode, analysis.errorMessage);
            resolve();
            return;
          }

          res.json({
            success: true,
            documentId: requestedDocId,
            filename: cleanFilename,
            status: 'processed',
            extractedText: analysis.extractedText,
            charCount: analysis.extractedText.length,
            message: 'Document processed successfully',
            fileType: detectedType,
            sizeBytes: file.size,
            pageCount: analysis.pageCount,
            extractionMethod: analysis.extractionMethod,
            aiEnriched: analysis.aiEnriched,
            aiStatusNote: analysis.aiStatusNote,
            summary: analysis.summary,
            summaryDetails: analysis.summaryDetails,
            entities: analysis.entities,
            facts: analysis.facts,
            interpretations: analysis.interpretations,
            classifiedEvidence: analysis.classifiedEvidence,
            extractedEvents: analysis.extractedEvents,
            events: analysis.events,
          });
          resolve();
        } catch (err) {
          const { status, message } = formatGeminiError(err);
          sendProcessError(res, status, 'DOCUMENT_PROCESSING_ERROR', message);
          resolve();
        }
      });
    });
  });

  // On-demand Phase 2 Document Intelligence re-analysis for an already-extracted document
  app.post('/api/evidence/analyze', async (req: Request, res: Response) => {
    try {
      const documentId = String(req.body?.documentId || '').trim();
      const filename = String(req.body?.filename || '').trim() || 'evidence_document';
      const rawType = String(req.body?.fileType || 'TXT').toUpperCase();
      const detectedType: 'PDF' | 'DOCX' | 'TXT' | 'JPG' | 'PNG' =
        rawType === 'PDF' || rawType === 'DOCX' || rawType === 'JPG' || rawType === 'PNG'
          ? rawType
          : 'TXT';
      const extractedText = String(req.body?.extractedText || '').trim();
      const pageCount = Math.max(1, Number(req.body?.pageCount) || 1);

      if (!extractedText) {
        res.status(400).json({ error: 'Cannot analyze an empty document without extracted text.' });
        return;
      }

      const analysis = await runAdvancedIntelligenceAnalysis({
        cleanFilename: filename,
        detectedType,
        interactionInput:
          `Analyze the following extracted ${detectedType} evidence record "${filename}" (${pageCount} page(s)). ` +
          `Generate Phase 2 Document Intelligence: structured summaryDetails, entities across all categories (person, organization, location, date, object, identifier, event), ` +
          `grounded classifiedEvidence (stated_fact, witness_statement, ai_inference, unverified_info), and timestamped events.\n\n` +
          `EXTRACTED DOCUMENT CONTENT:\n${extractedText.slice(0, 65000)}`,
        authoritativeText: extractedText,
        authoritativePageCount: pageCount,
        extractionMethod: `${detectedType} Intelligence Analysis`,
        hasAuthoritativeLocalText: true,
        aiTimeoutMs: 35000,
        maxAttempts: 2,
      });

      if (!analysis.ok) {
        res.status(analysis.statusCode).json({ error: analysis.errorMessage });
        return;
      }

      if (!analysis.aiEnriched) {
        res.status(analysis.aiStatusCode !== 200 ? analysis.aiStatusCode : 503).json({
          error:
            analysis.aiStatusNote ||
            'AI Document Intelligence service is currently unavailable. Existing direct text remains intact.',
        });
        return;
      }

      res.json({
        success: true,
        documentId,
        filename,
        extractionMethod: analysis.extractionMethod,
        aiEnriched: true,
        aiStatusNote: '',
        summary: analysis.summary,
        summaryDetails: analysis.summaryDetails,
        entities: analysis.entities,
        facts: analysis.facts,
        interpretations: analysis.interpretations,
        classifiedEvidence: analysis.classifiedEvidence,
        extractedEvents: analysis.extractedEvents,
        events: analysis.events,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Analyze cross-document contradictions, inconsistencies, missing info, and unverified claims
  app.post('/api/contradictions/analyze', async (req: Request, res: Response) => {
    try {
      const docs = (req.body?.documents || []) as InputDocForAnalysis[];
      if (!Array.isArray(docs) || docs.length < 2) {
        res.status(400).json({
          error: 'At least 2 processed documents are required to compare claims across sources.',
        });
        return;
      }

      const ai = getAiClient();
      const corpus = docs
        .map(
          (d) =>
            `SOURCE [${d.evidenceId}] ${d.filename} (${d.fileType}, ${d.pageCount ?? 1} pages)\n` +
            `Summary: ${d.summary}\n` +
            `Extracted Content:\n${d.extractedText.slice(0, 14000)}`
        )
        .join('\n\n---\n\n');

      const systemInstruction =
        'You are a rigorous, strictly neutral forensic cross-examination analyst for THE STARK FILES. ' +
        'Compare extracted claims across DIFFERENT evidence documents to identify real discrepancies.\n\n' +
        'STRICT RULES:\n' +
        '1. SAME-EVENT, SAME-SUBJECT, SAME-CONTEXT FIRST: Two different dates, times, or numbers do NOT automatically mean a contradiction. ' +
        'FIRST verify that the statements refer to the EXACT SAME event, subject, entity, and context. ' +
        'NEVER flag unrelated claims merely because their numbers, counts, dates, or times differ ' +
        '(e.g., an unrelated meeting on another day, a different delivery, an invoice ID vs. a badge ID). ' +
        'When 3 or more documents report on the same event (e.g., Report A says "9:00 PM", Report B says "9:30 PM", Report C says "approximately 9:15 PM"), ' +
        'group ALL of those source documents together inside ONE finding\'s "claims" array.\n' +
        '2. CHECK ALL SIX DISAGREEMENT DIMENSIONS:\n' +
        '   - "conflicting_dates": Different dates asserted for the same event.\n' +
        '   - "conflicting_times": Different or approximate times asserted for the same event (e.g., 9:00 PM vs. 9:30 PM).\n' +
        '   - "conflicting_locations": Different places asserted for the same person/event at the same time.\n' +
        '   - "conflicting_identities": Disagreements over person identity, companion, vehicle, object, or visual description.\n' +
        '   - "conflicting_sequence": Incompatible ordering of events (A before B vs. B before A).\n' +
        '   - "inconsistent_numbers": Conflicting quantities, counts, weights, distances, or measurements for the same subject.\n' +
        '   - "missing_detail": Expected or referenced record absent from other documents.\n' +
        '   - "uncorroborated_claim": Significant assertion appearing in one source with no corroboration.\n' +
        '3. PRESERVE ORIGINAL STATEMENTS & EXACT VALUES: Copy "originalStatement" VERBATIM from the source text. ' +
        'Copy "extractedValue" as an EXACT short substring of "originalStatement" (e.g., "9:00 PM", "9:30 PM", "Pier 7") so the comparison view can highlight the exact differing text cleanly.\n' +
        '4. FOUR EXACT CATEGORIES:\n' +
        '   - "direct_contradiction": Mutually exclusive claims about the same event/entity that cannot both be true simultaneously.\n' +
        '   - "possible_inconsistency": Divergent timing (e.g., ~9:00 PM vs. ~9:30 PM), wording, counts, or details about the same event requiring verification.\n' +
        '   - "missing_information": A critical detail, manifest, or record expected or referenced across sources is absent where it should appear.\n' +
        '   - "unverified_claim": A significant assertion or hearsay note from one source with no corroboration in the remaining documents.\n' +
        '5. STRICT NEUTRALITY & HUMAN VERIFICATION: NEVER decide which witness, log, or source is correct. NEVER invent the "true" time, date, or fact. ' +
        'Explain the disagreement neutrally and assign "confidenceLevel" ("high", "moderate", or "low") based solely on how clearly the cited passages overlap on the same event.';

      const interaction = await createInteractionWithRetry(ai, {
        model: MODEL_ID,
        input:
          `Compare claims across these ${docs.length} distinct documents. First confirm same event/subject/context before flagging any conflict across dates, times, locations, identities/descriptions, event sequences, or numbers. Preserve original statements verbatim, return exact highlightable extractedValue substrings, do NOT decide which source is right, and classify every finding:\n\n${corpus}`,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CONTRADICTION_SCHEMA,
        },
      });

      const parsed = parseJsonSafe<{
        findings: Array<{
          category:
            | 'direct_contradiction'
            | 'possible_inconsistency'
            | 'missing_information'
            | 'unverified_claim';
          inconsistencyType?:
            | 'conflicting_dates'
            | 'conflicting_times'
            | 'conflicting_locations'
            | 'conflicting_identities'
            | 'conflicting_sequence'
            | 'inconsistent_numbers'
            | 'missing_detail'
            | 'uncorroborated_claim';
          confidenceLevel?: 'high' | 'moderate' | 'low';
          title: string;
          subjectEvent: string;
          claims: Array<{
            evidenceId: string;
            sourceFilename: string;
            pageRef: string;
            originalStatement: string;
            extractedValue: string;
          }>;
          explanation: string;
        }>;
      }>(interaction.output_text);

      if (!parsed || !Array.isArray(parsed.findings)) {
        res.status(502).json({
          error: 'Cross-document contradiction engine returned malformed output. Please retry.',
        });
        return;
      }

      const VALID_INCONSISTENCY_TYPES = new Set([
        'conflicting_dates',
        'conflicting_times',
        'conflicting_locations',
        'conflicting_identities',
        'conflicting_sequence',
        'inconsistent_numbers',
        'missing_detail',
        'uncorroborated_claim',
      ]);
      const VALID_CONFIDENCE_LEVELS = new Set(['high', 'moderate', 'low']);

      const docsByFilename = new Map<string, InputDocForAnalysis>();
      const docsByEvidenceId = new Map<string, InputDocForAnalysis>();
      for (const d of docs) {
        docsByFilename.set(d.filename.trim().toLowerCase(), d);
        docsByEvidenceId.set(d.evidenceId.trim().toLowerCase(), d);
      }

      const groundedFindings = parsed.findings
        .map((f) => {
          const validClaims = (f.claims || [])
            .map((c) => {
              const matchedDoc =
                docsByFilename.get((c.sourceFilename || '').trim().toLowerCase()) ||
                docsByEvidenceId.get((c.evidenceId || '').trim().toLowerCase());
              if (!matchedDoc) return null;

              const cleanQuote = (c.originalStatement || '').trim().replace(/^["“]|["”]$/g, '');
              if (!cleanQuote) return null;
              if (!hasTextGrounding(cleanQuote, `${matchedDoc.summary}\n${matchedDoc.extractedText}`)) {
                return null;
              }

              return {
                evidenceId: matchedDoc.evidenceId,
                sourceFilename: matchedDoc.filename,
                pageRef: (c.pageRef || 'Page 1').trim(),
                originalStatement: cleanQuote,
                extractedValue: (c.extractedValue || '').trim(),
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

          const uniqueDocs = new Set(validClaims.map((c) => c.sourceFilename));
          if (
            (f.category === 'direct_contradiction' || f.category === 'possible_inconsistency') &&
            uniqueDocs.size < 2
          ) {
            return null;
          }
          if (validClaims.length === 0) return null;

          const first = validClaims[0];
          const second = validClaims[1];

          const defaultType =
            f.category === 'missing_information'
              ? 'missing_detail'
              : f.category === 'unverified_claim'
                ? 'uncorroborated_claim'
                : 'conflicting_identities';
          const inconsistencyType =
            f.inconsistencyType && VALID_INCONSISTENCY_TYPES.has(f.inconsistencyType)
              ? f.inconsistencyType
              : defaultType;
          const confidenceLevel =
            f.confidenceLevel && VALID_CONFIDENCE_LEVELS.has(f.confidenceLevel)
              ? f.confidenceLevel
              : f.category === 'direct_contradiction'
                ? 'high'
                : f.category === 'possible_inconsistency'
                  ? 'moderate'
                  : 'low';

          return {
            category: f.category,
            inconsistencyType,
            confidenceLevel,
            title: (f.title || '').trim() || 'Cross-Document Discrepancy',
            subjectEvent: (f.subjectEvent || '').trim(),
            claims: validClaims,
            claimAText: first.originalStatement,
            claimASource: first.sourceFilename,
            claimAPage: first.pageRef,
            claimBText: second
              ? second.originalStatement
              : `No corroborating record found across the other ${docs.length - 1} analyzed source document(s).`,
            claimBSource: second ? second.sourceFilename : 'Other Case Documents',
            claimBPage: second ? second.pageRef : 'Cross-Document Check',
            explanation: (f.explanation || '').trim(),
            requiresHumanVerification: true,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .map((finding, idx) => ({
          findingId: `FND-${String(idx + 1).padStart(3, '0')}`,
          ...finding,
        }));

      res.json({ findings: groundedFindings });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Ask the Evidence (Hybrid Retrieval + Grounded Anti-Fabrication Q&A)
  app.post('/api/ask', async (req: Request, res: Response) => {
    try {
      const question = String(req.body?.question || '').trim();
      const docs = (req.body?.documents || []) as InputDocForAnalysis[];
      const history = (req.body?.history || []) as Array<{ role: string; content: string }>;
      const contradictions = (req.body?.contradictions || []) as Array<{
        title: string;
        category: string;
        verificationStatus: string;
        explanation: string;
      }>;

      if (!question) {
        res.status(400).json({ error: 'Please enter an investigation question.' });
        return;
      }
      if (!Array.isArray(docs) || docs.length === 0) {
        res.json({
          answer:
            'Insufficient evidence: no documents are currently loaded in the Evidence Library. Upload evidence or load the sample case first.',
          insufficientEvidence: true,
          sourceClaims: [],
          aiInterpretation:
            'No indexed files are available to examine, so no claims can be extracted or synthesized.',
          citations: [],
          retrievedPassagesCount: 0,
          retrievalMode: 'keyword',
        });
        return;
      }

      const retrieval = await retrieveEvidenceForQuestion(question, docs);
      const priorContext = history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Investigator' : 'Assistant'}: ${m.content}`)
        .join('\n');

      const contradictionNotes =
        Array.isArray(contradictions) && contradictions.length > 0
          ? `\nCROSS-DOCUMENT CONSISTENCY NOTES ALREADY FLAGGED FOR HUMAN REVIEW:\n` +
            contradictions
              .slice(0, 8)
              .map(
                (c) =>
                  `- [${c.category} | status: ${c.verificationStatus}] ${c.title}: ${c.explanation}`
              )
              .join('\n')
          : '';

      const ai = getAiClient();
      const interaction = await createInteractionWithRetry(ai, {
        model: MODEL_ID,
        input:
          `${priorContext ? `Recent Conversation:\n${priorContext}\n\n` : ''}` +
          `${retrieval.contextText}${contradictionNotes}\n\n` +
          `INVESTIGATOR QUESTION:\n${question}`,
        system_instruction:
          'You are ASK THE EVIDENCE, the forensic grounded investigation assistant for THE STARK FILES. ' +
          'CRITICAL RULES:\n' +
          '1. Answer ONLY using the RETRIEVED RELEVANT PASSAGES and INDEXED DOCUMENT CATALOG provided. Never invent facts, times, serial numbers, names, quotes, or citations outside the provided documents.\n' +
          '2. SEPARATE WITNESSES & CONFLICTING CLAIMS: When asked what each witness/report states (e.g., first vs. second witness, Report A vs. Report B), cite each document separately with its exact filename, pageRef, and short verbatim excerpt. When asked what conflicts OR what is common to both reports, emit ONE separate `sourceClaims` entry and ONE separate `citations` entry PER document (e.g., one verbatim quote from Report A and one verbatim quote from Report B), never combining two documents into a single excerpt string.\n' +
          '3. NEVER GUESS OR AVERAGE CONFLICTING TIMES: If asked whether the "actual" or "true" arrival time/fact can be established from conflicting reports alone (e.g., 9:00 PM vs. 9:30 PM), set `insufficientEvidence` to true, explicitly state that the actual time CANNOT be conclusively established from the current evidence alone, and DO NOT average the times or pick a winner.\n' +
          '4. UNAVAILABLE / MISSING INFO: If the uploaded evidence does NOT contain the information needed to answer the question (or only partially answers it), set `insufficientEvidence` to true and explicitly state what is unavailable or unverified.\n' +
          '5. STRICT SEPARATION OF EVIDENCE VS. AI INTERPRETATION:\n' +
          '   - Put direct factual statements quoted straight from a single file into `sourceClaims`, each with exact `filename`, `evidenceId`, `pageRef` (copied verbatim from the passage header, e.g. Page 1, Visual Frame), and a short contiguous verbatim `excerpt` copied directly from that file without ellipses or combining quotes.\n' +
          '   - Put cross-document synthesis, discrepancy explanations, or suggestions for what further evidence would help resolve an inconsistency into `aiInterpretation`, clearly phrasing them as AI analytical interpretation — NOT as source facts.\n' +
          '6. Include every cited source in `citations` with exact `filename`, `evidenceId`, `pageRef`, and short verbatim `excerpt`. Never fabricate a source filename, quotation, or page number.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ASK_SCHEMA,
        },
      });

      const parsed = parseJsonSafe<{
        answer: string;
        insufficientEvidence: boolean;
        sourceClaims: Array<{
          claim: string;
          filename: string;
          evidenceId: string;
          pageRef: string;
          excerpt: string;
        }>;
        aiInterpretation: string;
        citations: Array<{ filename: string; evidenceId: string; pageRef: string; excerpt: string }>;
      }>(interaction.output_text);

      if (!parsed) {
        res.json({
          answer: 'Insufficient evidence: unable to verify an answer from the uploaded documents.',
          insufficientEvidence: true,
          sourceClaims: [],
          aiInterpretation: 'The evidence assistant did not return structured grounded verification.',
          citations: [],
          retrievedPassagesCount: retrieval.retrievedPassagesCount,
          retrievalMode: retrieval.retrievalMode,
        });
        return;
      }

      // Strict anti-fabrication grounding verification against submitted documents
      const docsByFilename = new Map<string, InputDocForAnalysis>();
      const docsByEvidenceId = new Map<string, InputDocForAnalysis>();
      for (const d of docs) {
        docsByFilename.set(d.filename.trim().toLowerCase(), d);
        docsByEvidenceId.set(d.evidenceId.trim().toLowerCase(), d);
      }

      const matchDoc = (filename?: string, evidenceId?: string): InputDocForAnalysis | null => {
        const fnKey = (filename || '').trim().toLowerCase();
        const idKey = (evidenceId || '').trim().toLowerCase();
        return docsByFilename.get(fnKey) || docsByEvidenceId.get(idKey) || null;
      };

      const groundedSourceClaims = (parsed.sourceClaims || [])
        .map((sc) => {
          const doc = matchDoc(sc.filename, sc.evidenceId);
          if (!doc) return null;
          const cleanExcerpt = (sc.excerpt || '').trim().replace(/^["“]|["”]$/g, '');
          const cleanClaim = (sc.claim || '').trim();
          if (!cleanClaim || !cleanExcerpt) return null;
          if (!hasTextGrounding(cleanExcerpt, `${doc.summary}\n${doc.extractedText}`)) {
            return null;
          }
          return {
            claim: cleanClaim,
            filename: doc.filename,
            evidenceId: doc.evidenceId,
            pageRef: (sc.pageRef || 'Page 1').trim(),
            excerpt: cleanExcerpt,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      const groundedCitationsRaw = (parsed.citations || [])
        .map((cit) => {
          const doc = matchDoc(cit.filename, cit.evidenceId);
          if (!doc) return null;
          const cleanExcerpt = (cit.excerpt || '').trim().replace(/^["“]|["”]$/g, '');
          if (!cleanExcerpt) return null;
          if (!hasTextGrounding(cleanExcerpt, `${doc.summary}\n${doc.extractedText}`)) {
            return null;
          }
          return {
            filename: doc.filename,
            evidenceId: doc.evidenceId,
            pageRef: (cit.pageRef || 'Page 1').trim(),
            excerpt: cleanExcerpt,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      // Ensure every grounded source claim also appears in citations without duplicates
      const citationMap = new Map<
        string,
        { filename: string; evidenceId: string; pageRef: string; excerpt: string }
      >();
      for (const cit of [...groundedCitationsRaw, ...groundedSourceClaims]) {
        const dedupeKey = `${cit.filename}::${cit.pageRef}::${cit.excerpt.slice(0, 48).toLowerCase()}`;
        if (!citationMap.has(dedupeKey)) {
          citationMap.set(dedupeKey, {
            filename: cit.filename,
            evidenceId: cit.evidenceId,
            pageRef: cit.pageRef,
            excerpt: cit.excerpt,
          });
        }
      }
      const groundedCitations = Array.from(citationMap.values());

      // Never return an ungrounded "confident" answer if zero verified citations survived
      const finalInsufficient =
        Boolean(parsed.insufficientEvidence) ||
        (groundedCitations.length === 0 && groundedSourceClaims.length === 0);

      res.json({
        answer:
          (parsed.answer || '').trim() ||
          'Insufficient evidence in the uploaded files to verify an answer.',
        insufficientEvidence: finalInsufficient,
        sourceClaims: groundedSourceClaims,
        aiInterpretation: (parsed.aiInterpretation || '').trim(),
        citations: groundedCitations,
        retrievedPassagesCount: retrieval.retrievedPassagesCount,
        retrievalMode: retrieval.retrievalMode,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Generate structured Investigation Report
  app.post('/api/report/generate', async (req: Request, res: Response) => {
    try {
      const caseName = String(req.body?.caseName || 'Active Investigation').trim();
      const docs = (req.body?.documents || []) as InputDocForAnalysis[];
      const events = (req.body?.timelineEvents || []) as Array<{
        dateRaw: string;
        dateCertainty: string;
        title: string;
        sourceFilename: string;
        pageRef: string;
      }>;
      const contradictions = (req.body?.contradictions || []) as Array<{
        title: string;
        category: string;
        verificationStatus: string;
        explanation: string;
        claimASource: string;
        claimBSource: string;
        claims?: Array<{ sourceFilename: string; pageRef: string }>;
      }>;

      if (!Array.isArray(docs) || docs.length === 0) {
        res
          .status(400)
          .json({ error: 'Cannot generate an investigation report without any evidence documents.' });
        return;
      }

      const ai = getAiClient();
      const contextPayload = [
        `CASE NAME: ${caseName}`,
        `SOURCES (${docs.length}):\n` +
          docs.map((d) => `- [${d.evidenceId}] ${d.filename}: ${d.summary}`).join('\n'),
        `TIMELINE EVENTS (${events.length}):\n` +
          events
            .map(
              (e) =>
                `- ${e.dateRaw} (${e.dateCertainty}): ${e.title} [${e.sourceFilename}, ${e.pageRef}]`
            )
            .join('\n'),
        `CONTRADICTIONS & INCONSISTENCIES (${contradictions.length}):\n` +
          contradictions
            .map((c) => {
              const sourceList =
                c.claims && c.claims.length > 0
                  ? c.claims.map((cl) => `${cl.sourceFilename} (${cl.pageRef})`).join(' vs ')
                  : `${c.claimASource} vs ${c.claimBSource}`;
              return `- [${c.category} | Human Status: ${c.verificationStatus}] ${c.title}: ${c.explanation} (Sources: ${sourceList})`;
            })
            .join('\n'),
      ].join('\n\n');

      const interaction = await createInteractionWithRetry(ai, {
        model: MODEL_ID,
        input: `Compile a formal, balanced investigation report based strictly on this verified case workspace:\n\n${contextPayload}`,
        system_instruction:
          'You are writing an official dossier summary for THE STARK FILES. ' +
          'Clearly distinguish verified source facts from AI-synthesized hypotheses. ' +
          'Respect human verification statuses on contradictions (never treat an unreviewed or false-positive conflict as proven). ' +
          'Cite specific evidence IDs, filenames, and pages.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: REPORT_SCHEMA,
        },
      });

      const parsed = parseJsonSafe<{
        executiveSummary: string;
        methodologyNote: string;
        keyFindings: Array<{
          finding: string;
          citations: string;
          distinction: 'verified_fact' | 'ai_synthesis';
        }>;
        recommendedNextSteps: string[];
      }>(interaction.output_text);

      res.json(
        parsed || {
          executiveSummary: 'Summary generation returned empty output.',
          methodologyNote: 'Compiled from uploaded investigation documents.',
          keyFindings: [],
          recommendedNextSteps: [],
        }
      );
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Extract & normalize chronological events across all processed documents
  app.post('/api/timeline/extract', async (req: Request, res: Response) => {
    try {
      const docs = (req.body?.documents || []) as InputDocForAnalysis[];
      if (!Array.isArray(docs) || docs.length === 0) {
        res.status(400).json({ error: 'At least one processed document is required to build a timeline.' });
        return;
      }

      const ai = getAiClient();
      const corpus = docs
        .map(
          (d) =>
            `SOURCE [${d.evidenceId}] ${d.filename} (${d.fileType}, ${d.pageCount ?? 1} pages)\n` +
            `Extracted Content:\n${d.extractedText.slice(0, 14000)}`
        )
        .join('\n\n---\n\n');

      const interaction = await createInteractionWithRetry(ai, {
        model: MODEL_ID,
        input:
          `Extract all factual events, observations, and timestamped occurrences from these ${docs.length} documents. ` +
          `If two or more documents report DIFFERENT times for the same event (e.g. Report A says 9:00 PM and Report B says 9:30 PM), ` +
          `emit them as SEPARATE events — NEVER merge or silently resolve conflicting times! ` +
          `Normalize isoSortKey to YYYY-MM-DDTHH:mm where a date exists (or YYYY-MM-DDT00:00 if time is omitted; 9999-12-31T23:59 if wholly undated/unspecified). ` +
          `Mark uncertain or incomplete dates clearly as "approximate" or "uncertain", classify each event's category accurately, and set claimType to "document_content" for statements directly recorded in the source. ` +
          `NEVER invent fictional events or dates missing from the source text:\n\n${corpus}`,
        system_instruction:
          'You are a chronological forensic analyst for THE STARK FILES. ' +
          'Extract only events explicitly grounded in the provided documents. ' +
          'NEVER create fictional events from missing data, NEVER silently average/merge conflicting times from different documents (list each reported time as its own event!), and NEVER invent dates/times not present in the text. ' +
          'Every event MUST include exact evidenceId, sourceFilename, pageRef, dateRaw, category, claimType, normalized isoSortKey, dateCertainty, and a verbatim claimQuote.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TIMELINE_EXTRACT_SCHEMA,
        },
      });

      const parsed = parseJsonSafe<{
        events: Array<{
          evidenceId: string;
          sourceFilename: string;
          pageRef: string;
          dateRaw: string;
          time?: string;
          location?: string;
          category?:
            | 'delivery_arrival'
            | 'witness_report'
            | 'security_log'
            | 'transit_movement'
            | 'site_condition'
            | 'investigation_note';
          claimType?: 'document_content' | 'ai_interpretation';
          isoSortKey: string;
          dateCertainty: 'exact' | 'approximate' | 'uncertain';
          title: string;
          description: string;
          claimQuote: string;
        }>;
      }>(interaction.output_text);

      if (!parsed || !Array.isArray(parsed.events)) {
        res.status(502).json({ error: 'Timeline extractor returned malformed output. Please retry.' });
        return;
      }

      const VALID_TIMELINE_CATEGORIES = new Set([
        'delivery_arrival',
        'witness_report',
        'security_log',
        'transit_movement',
        'site_condition',
        'investigation_note',
      ]);

      const docsByFilename = new Map<string, InputDocForAnalysis>();
      const docsByEvidenceId = new Map<string, InputDocForAnalysis>();
      for (const d of docs) {
        docsByFilename.set(d.filename.trim().toLowerCase(), d);
        docsByEvidenceId.set(d.evidenceId.trim().toLowerCase(), d);
      }

      const groundedEvents = parsed.events
        .map((ev) => {
          const matchedDoc =
            docsByFilename.get((ev.sourceFilename || '').trim().toLowerCase()) ||
            docsByEvidenceId.get((ev.evidenceId || '').trim().toLowerCase());
          if (!matchedDoc) return null;
          if (!(ev.title || '').trim() || !(ev.claimQuote || '').trim()) return null;
          const cleanClaimQuote = ev.claimQuote.trim().replace(/^["“]|["”]$/g, '');
          if (!hasTextGrounding(cleanClaimQuote, `${matchedDoc.summary}\n${matchedDoc.extractedText}`)) {
            return null;
          }

          const { isoSortKey, dateCertainty } = normalizeIsoAndCertainty(
            ev.isoSortKey,
            ev.dateRaw,
            ev.dateCertainty
          );

          const category =
            ev.category && VALID_TIMELINE_CATEGORIES.has(ev.category)
              ? ev.category
              : /\b(deliver|arrived|arrival|cargo|shipment)\b/i.test(`${ev.title} ${cleanClaimQuote}`)
                ? 'delivery_arrival'
                : /\b(witness|saw|observed|recalled|states)\b/i.test(`${ev.title} ${cleanClaimQuote}`)
                  ? 'witness_report'
                  : /\b(transit|turnstile|train|rail|station|departed)\b/i.test(`${ev.title} ${cleanClaimQuote}`)
                    ? 'transit_movement'
                    : /\b(lamp|light|blackout|dark|transformer|weather|camera)\b/i.test(`${ev.title} ${cleanClaimQuote}`)
                      ? 'site_condition'
                      : /\b(log|gate|checkpoint|badge|guard|security|audit)\b/i.test(`${ev.title} ${cleanClaimQuote}`)
                        ? 'security_log'
                        : 'investigation_note';

          const claimType =
            ev.claimType === 'ai_interpretation' ? 'ai_interpretation' : 'document_content';

          return {
            documentId: matchedDoc.id || '',
            evidenceId: matchedDoc.evidenceId,
            sourceFilename: matchedDoc.filename,
            pageRef: (ev.pageRef || 'Page 1').trim(),
            dateRaw: (ev.dateRaw || '').trim() || 'Date Unspecified',
            time: ev.time?.trim() || extractTimeDisplay(ev.dateRaw || cleanClaimQuote),
            location: ev.location?.trim() || '',
            category,
            claimType,
            isoSortKey,
            dateCertainty,
            title: ev.title.trim(),
            description: (ev.description || '').trim() || cleanClaimQuote,
            claimQuote: cleanClaimQuote,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => a.isoSortKey.localeCompare(b.isoSortKey));

      res.json({ events: groundedEvents });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Hybrid Keyword + Semantic Search across extracted document text & pages
  app.post('/api/evidence/search', async (req: Request, res: Response) => {
    try {
      const query = String(req.body?.query || '').trim();
      const mode = (req.body?.mode || 'hybrid') as 'hybrid' | 'keyword' | 'semantic';
      const docs = (req.body?.documents || []) as InputDocForAnalysis[];

      if (!query || !Array.isArray(docs) || docs.length === 0) {
        res.json({ results: [], semanticUsed: false });
        return;
      }

      const chunks = docs.flatMap((d) => splitDocIntoPageChunks(d)).slice(0, 60);
      if (chunks.length === 0) {
        res.json({ results: [], semanticUsed: false });
        return;
      }

      const lowerQuery = query.toLowerCase();
      const tokens = lowerQuery
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 2);

      const keywordScores = chunks.map((chunk) => {
        const hay = `${chunk.filename} ${chunk.evidenceId} ${chunk.text}`.toLowerCase();
        if (hay.includes(lowerQuery)) return 1.0;
        if (tokens.length === 0) return 0;
        let matched = 0;
        for (const tok of tokens) {
          if (hay.includes(tok)) matched++;
        }
        return matched / tokens.length;
      });

      let semanticScores: number[] = chunks.map(() => 0);
      let semanticUsed = false;

      if (mode === 'semantic' || mode === 'hybrid') {
        try {
          const ai = getAiClient();
          const embedRes = await ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: [
              { parts: [{ text: query }] },
              ...chunks.map((c) => ({ parts: [{ text: `${c.filename} (${c.pageRef}): ${c.text}` }] })),
            ],
          });
          const vectors = embedRes.embeddings || [];
          const queryVec = vectors[0]?.values || [];
          if (queryVec.length > 0 && vectors.length === chunks.length + 1) {
            semanticUsed = true;
            semanticScores = chunks.map((_, idx) => {
              const docVec = vectors[idx + 1]?.values || [];
              return Math.max(0, cosineSimilarity(queryVec, docVec));
            });
          }
        } catch (embedErr) {
          console.warn('Semantic embedding fallback to keyword search:', embedErr);
        }
      }

      const results = chunks
        .map((chunk, idx) => {
          const kw = keywordScores[idx];
          const sem = semanticScores[idx];

          if (mode === 'keyword') {
            if (kw <= 0) return null;
            return {
              documentId: chunk.documentId,
              evidenceId: chunk.evidenceId,
              filename: chunk.filename,
              fileType: chunk.fileType,
              sourceLabel: chunk.sourceLabel,
              pageRef: chunk.pageRef,
              excerpt: chunk.text,
              matchType: 'keyword' as const,
              score: Math.round(kw * 100),
            };
          }

          if (mode === 'semantic' && semanticUsed) {
            if (sem < 0.44 && kw < 0.5) return null;
            const combined = Math.round((sem * 0.85 + kw * 0.15) * 100);
            return {
              documentId: chunk.documentId,
              evidenceId: chunk.evidenceId,
              filename: chunk.filename,
              fileType: chunk.fileType,
              sourceLabel: chunk.sourceLabel,
              pageRef: chunk.pageRef,
              excerpt: chunk.text,
              matchType: kw > 0.35 ? ('hybrid' as const) : ('semantic' as const),
              score: Math.min(100, combined),
            };
          }

          if (kw <= 0 && (!semanticUsed || sem < 0.48)) return null;
          const combined = semanticUsed
            ? Math.round((kw * 0.55 + sem * 0.45) * 100)
            : Math.round(kw * 100);
          const matchType =
            kw > 0 && semanticUsed && sem >= 0.45
              ? ('hybrid' as const)
              : kw > 0
                ? ('keyword' as const)
                : ('semantic' as const);

          return {
            documentId: chunk.documentId,
            evidenceId: chunk.evidenceId,
            filename: chunk.filename,
            fileType: chunk.fileType,
            sourceLabel: chunk.sourceLabel,
            pageRef: chunk.pageRef,
            excerpt: chunk.text,
            matchType,
            score: Math.min(100, combined),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => b.score - a.score)
        .slice(0, 24);

      res.json({ results, semanticUsed });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Ensure unmatched /api routes return structured JSON instead of SPA HTML
  app.use('/api', (req: Request, res: Response) => {
    sendProcessError(
      res,
      404,
      'API_ROUTE_NOT_FOUND',
      `Endpoint ${req.method} ${req.originalUrl} does not exist.`
    );
  });

  // Express & upload error middleware returning consistent JSON
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        sendProcessError(res, 400, 'FILE_TOO_LARGE', 'File exceeds the 15 MB per-file upload limit.');
        return;
      }
      sendProcessError(res, 400, 'UPLOAD_ERROR', err.message);
      return;
    }
    if (err instanceof Error) {
      sendProcessError(res, 400, 'REQUEST_ERROR', err.message);
      return;
    }
    sendProcessError(res, 500, 'INTERNAL_SERVER_ERROR', 'Unexpected server error.');
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THE STARK FILES server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
