import { jsPDF } from 'jspdf';
import {
  Document as DocxDocument,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} from 'docx';
import type { StructuredReport } from '../types';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileName(base: string, ext: string): string {
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return `${slug || 'stark_files_report'}.${ext}`;
}

function formatLabel(raw: string): string {
  return (raw || 'under_review')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function exportReportAsPdf(report: StructuredReport): void {
  if (!report || !report.title) {
    throw new Error('No compiled investigation report data is available to export.');
  }
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 54;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 54;
    }
  };

  const addWrappedText = (
    text: string,
    fontSize: number,
    color: [number, number, number],
    fontStyle: 'normal' | 'bold' = 'normal',
    lineHeight = 1.45
  ) => {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    const step = fontSize * lineHeight;
    for (const line of lines) {
      ensureSpace(step + 4);
      doc.text(line, margin, y);
      y += step;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(36);
    y += 10;
    doc.setDrawColor(231, 217, 195);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
    addWrappedText(title, 13, [113, 31, 34], 'bold', 1.3);
    y += 4;
  };

  // Header Banner
  doc.setFillColor(247, 242, 233);
  doc.rect(0, 0, pageWidth, 114, 'F');
  doc.setFillColor(113, 31, 34);
  doc.rect(0, 0, pageWidth, 6, 'F');
  doc.setFillColor(198, 154, 74);
  doc.rect(0, 6, pageWidth, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(198, 154, 74);
  doc.text('THE STARK FILES  |  INTELLIGENCE BEYOND THE EVIDENCE', margin, 40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(48, 45, 42);
  doc.text(report.title.slice(0, 68), margin, 68);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(118, 107, 96);
  doc.text(
    `Case: ${report.caseName}   •   Generated: ${new Date(report.generatedAt).toLocaleString()}`,
    margin,
    90
  );

  y = 136;

  // Executive Summary
  addSectionHeading('1. Executive Summary');
  addWrappedText(report.executiveSummary, 10.5, [48, 45, 42], 'normal');
  y += 6;
  addWrappedText(`Methodology Note: ${report.methodologyNote}`, 9.5, [118, 107, 96], 'normal');

  // Key Findings
  addSectionHeading('2. Key Findings & Source Distinction');
  if (report.keyFindings.length === 0) {
    addWrappedText('No key findings recorded.', 10, [118, 107, 96]);
  } else {
    report.keyFindings.forEach((kf, idx) => {
      ensureSpace(40);
      const badge = kf.distinction === 'verified_fact' ? '[Extracted Source Fact]' : '[AI Synthesis — Verify]';
      addWrappedText(`${idx + 1}. ${badge} ${kf.finding}`, 10.5, [48, 45, 42], 'bold', 1.35);
      addWrappedText(`   Citations: ${kf.citations}`, 9.5, [118, 107, 96], 'normal', 1.35);
      y += 4;
    });
  }

  // Chronological Timeline
  addSectionHeading('3. Chronological Timeline');
  if (report.timelineOverview.length === 0) {
    addWrappedText('No timeline events extracted.', 10, [118, 107, 96]);
  } else {
    report.timelineOverview.forEach((ev) => {
      ensureSpace(34);
      addWrappedText(`${ev.dateRaw} (${ev.certainty.toUpperCase()}) — ${ev.event}`, 10, [48, 45, 42], 'bold', 1.35);
      addWrappedText(`   Source: ${ev.source}`, 9.5, [118, 107, 96], 'normal', 1.35);
      y += 3;
    });
  }

  // Unresolved Inconsistencies
  addSectionHeading('4. Contradictions & Unresolved Inconsistencies');
  if (report.unresolvedInconsistencies.length === 0) {
    addWrappedText('No cross-document contradictions recorded.', 10, [118, 107, 96]);
  } else {
    report.unresolvedInconsistencies.forEach((c, idx) => {
      ensureSpace(48);
      addWrappedText(
        `${idx + 1}. ${c.title} [${formatLabel(c.category)} · Human Review: ${formatLabel(c.verificationStatus)}]`,
        10.5,
        [159, 41, 41],
        'bold',
        1.35
      );
      addWrappedText(`   Analysis: ${c.summary}`, 10, [48, 45, 42], 'normal', 1.35);
      addWrappedText(`   Sources Compared: ${c.sources}`, 9.5, [118, 107, 96], 'normal', 1.35);
      y += 5;
    });
  }

  // Source References
  addSectionHeading('5. Source Evidence Inventory');
  if (report.sourceReferences.length === 0) {
    addWrappedText('No source documents recorded.', 10, [118, 107, 96]);
  } else {
    report.sourceReferences.forEach((src) => {
      ensureSpace(22);
      const label = src.isDemo ? ' [Sample Demo Data]' : '';
      addWrappedText(
        `• [${src.evidenceId}] ${src.filename} (${src.fileType}, ${src.pageCount} pg) — ${src.sourceLabel}${label}`,
        9.5,
        [48, 45, 42],
        'normal',
        1.35
      );
    });
  }

  // Next Steps
  if (report.recommendedNextSteps.length > 0) {
    addSectionHeading('6. Recommended Next Investigative Steps');
    report.recommendedNextSteps.forEach((step, idx) => {
      ensureSpace(22);
      addWrappedText(`${idx + 1}. ${step}`, 10, [48, 45, 42], 'normal', 1.35);
    });
  }

  // Footer page numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(118, 107, 96);
    doc.text(`THE STARK FILES — Intelligence Beyond the Evidence`, margin, pageHeight - 24);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 52, pageHeight - 24);
  }

  const blob = doc.output('blob');
  triggerDownload(blob, safeFileName(report.title, 'pdf'));
}

export async function exportReportAsDocx(report: StructuredReport): Promise<void> {
  if (!report || !report.title) {
    throw new Error('No compiled investigation report data is available to export.');
  }
  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'E8DFD2' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E8DFD2' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'E8DFD2' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'E8DFD2' },
  };

  const timelineTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: ['Date / Time', 'Certainty', 'Event', 'Source'].map(
          (header) =>
            new TableCell({
              borders: cellBorder,
              children: [
                new Paragraph({
                  children: [new TextRun({ text: header, bold: true, color: '711F22', size: 20 })],
                }),
              ],
            })
        ),
      }),
      ...report.timelineOverview.map(
        (ev) =>
          new TableRow({
            children: [ev.dateRaw, ev.certainty, ev.event, ev.source].map(
              (val) =>
                new TableCell({
                  borders: cellBorder,
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: val, color: '302D2A', size: 19 })],
                    }),
                  ],
                })
            ),
          })
      ),
    ],
  });

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      children: [
        new TextRun({
          text: 'THE STARK FILES — INTELLIGENCE BEYOND THE EVIDENCE',
          bold: true,
          color: 'C69A4A',
          size: 20,
        }),
      ],
      spacing: { after: 120 },
    }),
    new Paragraph({
      text: report.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Case: ${report.caseName}   |   Generated: ${new Date(report.generatedAt).toLocaleString()}`,
          color: '766B60',
          size: 20,
        }),
      ],
      spacing: { after: 320 },
    }),

    new Paragraph({ text: '1. Executive Summary', heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 120 } }),
    new Paragraph({
      children: [new TextRun({ text: report.executiveSummary, color: '302D2A', size: 22 })],
      spacing: { after: 140 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Methodology Note: ', bold: true, color: '766B60', size: 20 }),
        new TextRun({ text: report.methodologyNote, color: '766B60', size: 20 }),
      ],
      spacing: { after: 240 },
    }),

    new Paragraph({ text: '2. Key Findings & Citations', heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 120 } }),
    ...report.keyFindings.flatMap((kf, idx) => [
      new Paragraph({
        children: [
          new TextRun({
            text: `${idx + 1}. [${kf.distinction === 'verified_fact' ? 'Extracted Fact' : 'AI Synthesis'}] `,
            bold: true,
            color: 'C69A4A',
            size: 21,
          }),
          new TextRun({ text: kf.finding, bold: true, color: '302D2A', size: 21 }),
        ],
        spacing: { after: 60 },
      }),
      new Paragraph({
        children: [new TextRun({ text: `Citations: ${kf.citations}`, color: '766B60', size: 19 })],
        spacing: { after: 160 },
      }),
    ]),

    new Paragraph({ text: '3. Chronological Timeline', heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 120 } }),
    ...(report.timelineOverview.length > 0
      ? [timelineTable]
      : [new Paragraph({ text: 'No timeline events extracted.' })]),

    new Paragraph({
      text: '4. Contradictions & Unresolved Inconsistencies',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 280, after: 120 },
    }),
    ...(report.unresolvedInconsistencies.length === 0
      ? [new Paragraph({ text: 'No contradictions recorded.' })]
      : report.unresolvedInconsistencies.flatMap((c, idx) => [
          new Paragraph({
            children: [
              new TextRun({
                text: `${idx + 1}. ${c.title} (${formatLabel(c.category)} · Human Status: ${formatLabel(c.verificationStatus)})`,
                bold: true,
                color: '9F2929',
                size: 22,
              }),
            ],
            spacing: { after: 60 },
          }),
          new Paragraph({
            children: [new TextRun({ text: c.summary, color: '302D2A', size: 20 })],
            spacing: { after: 60 },
          }),
          new Paragraph({
            children: [new TextRun({ text: `Sources Compared: ${c.sources}`, color: '766B60', size: 19 })],
            spacing: { after: 180 },
          }),
        ])),

    new Paragraph({ text: '5. Source References', heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } }),
    ...(report.sourceReferences.length === 0
      ? [new Paragraph({ text: 'No source documents recorded.' })]
      : report.sourceReferences.map(
          (src) =>
            new Paragraph({
              children: [
                new TextRun({
                  text: `[${src.evidenceId}] ${src.filename} (${src.fileType}, ${src.pageCount} pg) — ${src.sourceLabel}${
                    src.isDemo ? ' [Sample Demo Data]' : ''
                  }`,
                  color: '302D2A',
                  size: 20,
                }),
              ],
              spacing: { after: 80 },
            })
        )),

    new Paragraph({
      text: '6. Recommended Next Steps',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 240, after: 120 },
    }),
    ...report.recommendedNextSteps.map(
      (step, idx) =>
        new Paragraph({
          children: [new TextRun({ text: `${idx + 1}. ${step}`, color: '302D2A', size: 20 })],
          spacing: { after: 80 },
        })
    ),
  ];

  const docx = new DocxDocument({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(docx);
  triggerDownload(blob, safeFileName(report.title, 'docx'));
}
