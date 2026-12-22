import type { ContradictionFinding, EvidenceDocument, TimelineEvent } from '../types';

export const NIGHTFALL_IMAGE_PATH = '/src/assets/images/nightfall_dock_evidence_1797597626644.jpg';
export const INVESTIGATOR_AVATAR_PATH = '/src/assets/images/investigator_avatar_1797597627274.jpg';

export function buildProjectNightfallDataset(): {
  documents: EvidenceDocument[];
  timelineEvents: TimelineEvent[];
  contradictions: ContradictionFinding[];
} {
  const now = new Date().toISOString();

  const doc1Id = 'demo_nf_doc_001';
  const doc2Id = 'demo_nf_doc_002';
  const doc3Id = 'demo_nf_doc_003';
  const doc4Id = 'demo_nf_doc_004';

  const documents: EvidenceDocument[] = [
    {
      id: doc1Id,
      evidenceId: 'EV-NF-001',
      filename: 'Harbor_Security_Log_Nov14.pdf',
      fileType: 'PDF',
      sizeBytes: 184320,
      sourceLabel: 'Blackwood Port Authority · Gate B Ledger',
      caseName: 'Project Nightfall (Sample Demo)',
      isDemo: true,
      status: 'processed',
      pageCount: 2,
      extractedText: `[Page 1]
BLACKWOOD PORT AUTHORITY — NIGHT SHIFT SECURITY LOG
Date: November 14, 2024 | Officer on Duty: Marcus Vance (Badge #409)
Gate Sector: Pier 4, Bay 4B Access Road

21:45 — Perimeter floodlights checked; all Pier 4 sodium lamps operational.
22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).
22:25 — Vehicle parked adjacent to Bay 4B loading door. Dr. Rostova exited carrying a brushed-aluminum instrument case and entered Bay 4B via side keypad.
23:40 — Silver station wagon departed Gate B heading north onto Harbor Boulevard.

[Page 2]
INCIDENT & POWER NOTES:
23:55 — Brief voltage dip recorded on Pier 4 auxiliary meter (approx. 15 seconds); main streetlamps and Gate B CCTV remained active throughout the entire 21:00–00:00 shift.
Note: No other vehicles cleared Gate B between 21:30 and 00:00. Officer Vance signed off at 00:10.`,
      summary:
        'Fictional port security log by Officer Marcus Vance recording Dr. Elena Rostova arriving alone at Blackwood Pier 4 (Bay 4B) in a silver Volvo station wagon at 22:15 and departing at 23:40, with continuous lighting and Gate B CCTV coverage.',
      summaryDetails: {
        mainSubject: 'Blackwood Port Authority Gate B vehicle & personnel log for Pier 4 / Bay 4B on November 14, 2024.',
        keyFindings: [
          'Silver Volvo station wagon (7KTR-419) driven by Dr. Elena Rostova cleared Gate B at 22:15 as sole occupant.',
          'Dr. Rostova entered Bay 4B carrying a brushed-aluminum instrument case at 22:25 and departed Gate B at 23:40.',
          'Main streetlamps and Gate B CCTV stayed active all 21:00–00:00 shift despite a 15-second voltage dip at 23:55.',
        ],
        preservedDates: ['November 14, 2024', '21:45', '22:15', '22:25', '23:40', '23:55'],
        preservedLocations: ['Blackwood Port Authority', 'Pier 4, Bay 4B', 'Gate B checkpoint', 'Harbor Boulevard'],
      },
      entities: [
        { category: 'person', value: 'Marcus Vance (Officer, Badge #409)', pageRef: 'Page 1' },
        { category: 'person', value: 'Dr. Elena Rostova', pageRef: 'Page 1' },
        { category: 'organization', value: 'Blackwood Port Authority', pageRef: 'Page 1' },
        { category: 'location', value: 'Blackwood Pier 4, Bay 4B / Gate B', pageRef: 'Page 1' },
        { category: 'date', value: 'November 14, 2024 · 22:15–23:40', pageRef: 'Page 1' },
        { category: 'object', value: 'Brushed-aluminum instrument case', pageRef: 'Page 1' },
        { category: 'identifier', value: 'Plate 7KTR-419 (Silver Volvo station wagon)', pageRef: 'Page 1' },
        { category: 'event', value: 'Gate B arrival & departure of vehicle 7KTR-419', pageRef: 'Page 1' },
      ],
      facts: [
        {
          statement: 'Gate B log records a silver Volvo station wagon (7KTR-419) entering Pier 4 at 22:15 and exiting at 23:40.',
          pageRef: 'Page 1',
          sourceQuote: '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint.',
        },
        {
          statement: 'Officer Vance wrote that main streetlamps and Gate B CCTV remained active all shift apart from a 15-second voltage dip at 23:55.',
          pageRef: 'Page 2',
          sourceQuote: 'main streetlamps and Gate B CCTV remained active throughout the entire 21:00–00:00 shift.',
        },
      ],
      interpretations: [
        {
          observation: 'Ledger portrays single-occupant entry and uninterrupted lighting at Pier 4.',
          reasoning: 'If Gate B CCTV remained active as logged, camera footage from 22:15 should directly verify occupant count and vehicle color.',
          confidence: 'high',
        },
      ],
      classifiedEvidence: [
        {
          classification: 'stated_fact',
          statement: 'Gate B log records silver Volvo station wagon (7KTR-419) entering at 22:15 with Dr. Elena Rostova as sole occupant.',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 1',
          supportingQuote: '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).',
        },
        {
          classification: 'stated_fact',
          statement: 'Log asserts main streetlamps and Gate B CCTV operated continuously from 21:00 to 00:00.',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 2',
          supportingQuote: 'main streetlamps and Gate B CCTV remained active throughout the entire 21:00–00:00 shift.',
        },
        {
          classification: 'ai_inference',
          statement: 'Gate B CCTV footage from 22:15–23:40 should independently confirm vehicle color and occupant count.',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 2',
          supportingQuote: 'Gate B CCTV remained active throughout the entire 21:00–00:00 shift.',
          reasoning: 'Corroborating video frames would resolve conflicts with witness testimony.',
        },
      ],
      extractedEvents: [
        {
          description: 'Silver Volvo station wagon (7KTR-419) driven by Dr. Elena Rostova cleared Gate B checkpoint.',
          date: 'November 14, 2024',
          time: '22:15',
          location: 'Pier 4, Gate B Checkpoint',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 1',
          supportingText: '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).',
        },
        {
          description: 'Silver station wagon departed Gate B heading north onto Harbor Boulevard.',
          date: 'November 14, 2024',
          time: '23:40',
          location: 'Gate B / Harbor Boulevard',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 1',
          supportingText: '23:40 — Silver station wagon departed Gate B heading north onto Harbor Boulevard.',
        },
      ],
      aiEnriched: true,
      imagePreviewUrl: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: doc2Id,
      evidenceId: 'EV-NF-002',
      filename: 'Witness_Statement_T_Keller.docx',
      fileType: 'DOCX',
      sizeBytes: 62410,
      sourceLabel: 'Port Crane Operations · Voluntary Witness Deposition',
      caseName: 'Project Nightfall (Sample Demo)',
      isDemo: true,
      status: 'processed',
      pageCount: 2,
      extractedText: `[Page 1]
TRANSCRIBED WITNESS STATEMENT — THOMAS KELLER (CRANE OPERATOR)
Recorded: November 16, 2024 | Case Ref: Project Nightfall (Fictional Sample)

I was finishing maintenance checks on gantry crane #2 overlooking the south slips on the evening of November 14. Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4. She was not alone—an unidentified man in a long grey wool coat walked beside her toward the Pier 7 cold-storage annex.

[Page 2]
At approximately 22:10, all the streetlamps across Pier 4 went completely dark for at least forty minutes due to a blown transformer. I remember thinking nobody could even see the loading bays at Pier 4 until nearly 22:50. I did not see any station wagon anywhere on the docks that night, though my view of the Gate B road was partially blocked by stacked containers after 22:30. As for the shipment manifest date mentioned by the harbor clerk, I think it was either November 11 or November 12, sometime around mid-afternoon.`,
      summary:
        'Fictional witness statement from crane operator Thomas Keller claiming Dr. Rostova arrived at Pier 7 (not Pier 4) at 21:50 in a dark blue sedan with an unidentified companion, and claiming Pier 4 suffered a total blackout from 22:10 to ~22:50.',
      summaryDetails: {
        mainSubject: 'Voluntary witness deposition by Crane Operator Thomas Keller covering events on November 14, 2024.',
        keyFindings: [
          'Keller reports seeing Dr. Rostova exit a dark blue four-door sedan at Pier 7 around 21:50 with an unidentified man.',
          'Keller claims Pier 4 streetlamps suffered a 40-minute total blackout starting around 22:10.',
          'Keller expresses uncertainty whether the shipment manifest date was November 11 or November 12.',
        ],
        preservedDates: ['November 14', '21:50', '22:10', '22:30', '22:50', 'November 11 or November 12'],
        preservedLocations: ['Pier 7 cold-storage annex', 'Pier 4 loading bays', 'Gate B road'],
      },
      entities: [
        { category: 'person', value: 'Thomas Keller (Crane Operator)', pageRef: 'Page 1' },
        { category: 'person', value: 'Dr. Elena Rostova', pageRef: 'Page 1' },
        { category: 'person', value: 'Unidentified man in grey wool coat', pageRef: 'Page 1' },
        { category: 'location', value: 'Pier 7 cold-storage annex / Pier 4', pageRef: 'Page 1' },
        { category: 'date', value: 'November 14, 2024 · 21:50 & 22:10', pageRef: 'Page 1' },
        { category: 'object', value: 'Dark blue four-door sedan', pageRef: 'Page 1' },
        { category: 'event', value: 'Alleged Pier 4 streetlamp blackout (~22:10–22:50)', pageRef: 'Page 2' },
      ],
      facts: [
        {
          statement: 'Keller states he observed Dr. Rostova arrive at Pier 7 at 21:50 in a dark blue four-door sedan accompanied by a man in a grey coat.',
          pageRef: 'Page 1',
          sourceQuote: 'Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4.',
        },
        {
          statement: 'Keller claims Pier 4 streetlamps went completely dark from 22:10 until nearly 22:50.',
          pageRef: 'Page 2',
          sourceQuote: 'At approximately 22:10, all the streetlamps across Pier 4 went completely dark for at least forty minutes',
        },
      ],
      interpretations: [
        {
          observation: 'Keller admits container stacks partially obstructed his view of Gate B road after 22:30.',
          reasoning: 'Obstruction may explain why he missed a departing vehicle, though it does not resolve the conflicting Pier 4 lighting or 21:50 Pier 7 sighting.',
          confidence: 'moderate',
        },
      ],
      classifiedEvidence: [
        {
          classification: 'witness_statement',
          statement: 'Thomas Keller reports observing Dr. Rostova at Pier 7 at ~21:50 arriving in a dark blue sedan with a companion.',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 1',
          supportingQuote: 'Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4.',
        },
        {
          classification: 'unverified_info',
          statement: 'Keller gives an uncertain recollection of the shipment manifest date (Nov 11 or Nov 12).',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 2',
          supportingQuote: 'I think it was either November 11 or November 12, sometime around mid-afternoon.',
        },
      ],
      extractedEvents: [
        {
          description: 'Witness Thomas Keller reported seeing Dr. Rostova step out of a dark blue sedan at Pier 7.',
          date: 'November 14, 2024',
          time: 'Around 21:50',
          location: 'Pier 7',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 1',
          supportingText: 'Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4.',
        },
        {
          description: 'Alleged 40-minute streetlamp blackout across Pier 4 loading bays.',
          date: 'November 14, 2024',
          time: 'Approximately 22:10',
          location: 'Pier 4',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 2',
          supportingText: 'At approximately 22:10, all the streetlamps across Pier 4 went completely dark for at least forty minutes due to a blown transformer.',
        },
      ],
      aiEnriched: true,
      imagePreviewUrl: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: doc3Id,
      evidenceId: 'EV-NF-003',
      filename: 'Metro_Transit_Card_Audit_Rostova.txt',
      fileType: 'TXT',
      sizeBytes: 4120,
      sourceLabel: 'Central Rail Authority · Automated Fare Audit',
      caseName: 'Project Nightfall (Sample Demo)',
      isDemo: true,
      status: 'processed',
      pageCount: 1,
      extractedText: `[Page 1]
CENTRAL RAIL AUTHORITY — AUTOMATED ACCESS LOG (EXCERPT)
Cardholder Registered: Dr. Elena Rostova | Card ID: MRT-88421
Date: 2024-11-14

18:04:12 — Turnstile Entry: University Station (Inbound)
22:18:47 — Turnstile Exit: Central Rail Terminal, Concourse C (12.4 miles inland from Blackwood Harbor)
22:21:05 — Secondary Locker Kiosk Access Attempt (Card ID: MRT-88421, Denied: Expired PIN)

UNVERIFIED DISPATCH NOTE ATTACHED:
Operator margin note (unsigned): "Harbor liaison S. Mercer reportedly collected a courier parcel from Concourse C at some point earlier that week, possibly Nov 12, though no turnstile log confirms Mercer's presence."`,
      summary:
        'Fictional automated transit log showing Dr. Rostova’s rail card scanned at Central Rail Terminal (12.4 miles inland) at 22:18:47 on November 14, overlapping directly with both harbor sightings. Also contains an unsigned margin note referencing S. Mercer.',
      entities: [
        { category: 'person', value: 'Dr. Elena Rostova', pageRef: 'Page 1' },
        { category: 'person', value: 'S. Mercer (unverified note)', pageRef: 'Page 1' },
        { category: 'location', value: 'Central Rail Terminal, Concourse C', pageRef: 'Page 1' },
        { category: 'date', value: '2024-11-14 22:18:47', pageRef: 'Page 1' },
        { category: 'identifier', value: 'MRT-88421', pageRef: 'Page 1' },
      ],
      facts: [
        {
          statement: 'Card ID MRT-88421 registered to Dr. Elena Rostova exited Central Rail Terminal Concourse C at 22:18:47 on Nov 14.',
          pageRef: 'Page 1',
          sourceQuote: '22:18:47 — Turnstile Exit: Central Rail Terminal, Concourse C (12.4 miles inland from Blackwood Harbor)',
        },
        {
          statement: 'An unsigned margin note mentions S. Mercer collecting a parcel around Nov 12 without turnstile verification.',
          pageRef: 'Page 1',
          sourceQuote: 'Harbor liaison S. Mercer reportedly collected a courier parcel... no turnstile log confirms Mercer\'s presence.',
        },
      ],
      interpretations: [
        {
          observation: 'Physical presence at both Central Rail Terminal (22:18) and Pier 4 (22:15–22:25) is impossible for a single person.',
          reasoning: 'Either the transit card MRT-88421 was carried by another individual, Gate B timekeeping was offset, or the harbor identification was mistaken.',
          confidence: 'high',
        },
      ],
      imagePreviewUrl: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: doc4Id,
      evidenceId: 'EV-NF-004',
      filename: 'Pier4_Surveillance_Frame_2232.jpg',
      fileType: 'JPG',
      sizeBytes: 428900,
      sourceLabel: 'Harbor External Cam #12 · Archival Still Frame',
      caseName: 'Project Nightfall (Sample Demo)',
      isDemo: true,
      status: 'processed',
      pageCount: 1,
      extractedText: `[Visual Frame / OCR]
Visible Signage: "PIER 4", Bay marker "4B" above roll-up cargo door.
Vessel visible in harbor fog: Bulk carrier hull lettering "MV SEAFARER".
Vehicle: Silver Volvo-style station wagon parked diagonally outside Bay 4B loading dock. Rear license plate partially legible ("7K...").
Lighting Condition: Overhead amber wall-mounted streetlamp next to Pier 4 sign is actively illuminated, casting clear reflections across wet asphalt.`,
      summary:
        'Fictional archival night photograph at Pier 4, Bay 4B showing an illuminated amber wall lamp and a silver station wagon parked outside the cargo door—visually conflicting with Keller’s blackout claim and dark blue sedan description.',
      entities: [
        { category: 'location', value: 'Pier 4, Bay 4B Loading Dock', pageRef: 'Visual Frame' },
        { category: 'identifier', value: 'MV SEAFARER (cargo vessel)', pageRef: 'Visual Frame' },
        { category: 'identifier', value: 'Silver station wagon', pageRef: 'Visual Frame' },
      ],
      facts: [
        {
          statement: 'Signage on the concrete facade reads "PIER 4" above bay marker "4B".',
          pageRef: 'Visual Frame',
          sourceQuote: 'Wall stencil "PIER 4" and bay placard "4B" above loading door.',
        },
        {
          statement: 'A silver station wagon is parked in front of Bay 4B while the amber wall lamp is actively lit.',
          pageRef: 'Visual Frame',
          sourceQuote: 'Silver station wagon illuminated by working amber lamp.',
        },
      ],
      interpretations: [
        {
          observation: 'Supports Gate B log regarding vehicle type and Pier 4 illumination, assuming frame capture time (~22:32) is accurate.',
          reasoning: 'Photo metadata timestamp should be cross-checked independently since embedded image EXIF headers are not shown in this print.',
          confidence: 'moderate',
        },
      ],
      imagePreviewUrl: NIGHTFALL_IMAGE_PATH,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const timelineEvents: TimelineEvent[] = [
    {
      id: 'demo_nf_ev_001',
      documentId: doc2Id,
      evidenceId: 'EV-NF-002',
      sourceFilename: 'Witness_Statement_T_Keller.docx',
      pageRef: 'Page 2',
      dateRaw: 'Nov 11 or Nov 12, mid-afternoon (uncertain)',
      time: 'Mid-afternoon (uncertain)',
      location: 'Blackwood Harbor',
      category: 'witness_report',
      claimType: 'document_content',
      isoSortKey: '2024-11-11T15:00',
      dateCertainty: 'uncertain',
      title: 'Uncertain Harbor Shipment Manifest Date',
      description: 'Thomas Keller recalls the shipment manifest date was either November 11 or November 12, mid-afternoon.',
      claimQuote: 'I think it was either November 11 or November 12, sometime around mid-afternoon.',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_002',
      documentId: doc3Id,
      evidenceId: 'EV-NF-003',
      sourceFilename: 'Metro_Transit_Card_Audit_Rostova.txt',
      pageRef: 'Page 1',
      dateRaw: 'Nov 12, 2024 (unverified)',
      time: 'Unspecified',
      location: 'Central Rail Terminal, Concourse C',
      category: 'investigation_note',
      claimType: 'document_content',
      isoSortKey: '2024-11-12T12:00',
      dateCertainty: 'uncertain',
      title: 'Unverified Parcel Pickup by S. Mercer',
      description: 'Unsigned margin note mentions S. Mercer picking up a courier parcel at Concourse C without turnstile confirmation.',
      claimQuote: 'Harbor liaison S. Mercer reportedly collected a courier parcel from Concourse C at some point earlier that week, possibly Nov 12.',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_003',
      documentId: doc3Id,
      evidenceId: 'EV-NF-003',
      sourceFilename: 'Metro_Transit_Card_Audit_Rostova.txt',
      pageRef: 'Page 1',
      dateRaw: '2024-11-14 18:04:12',
      time: '18:04:12',
      location: 'University Station (Inbound)',
      category: 'transit_movement',
      claimType: 'document_content',
      isoSortKey: '2024-11-14T18:04',
      dateCertainty: 'exact',
      title: 'Transit Card MRT-88421 University Entry',
      description: 'Dr. Rostova’s registered transit card scanned inbound at University Station.',
      claimQuote: '18:04:12 — Turnstile Entry: University Station (Inbound)',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_004',
      documentId: doc2Id,
      evidenceId: 'EV-NF-002',
      sourceFilename: 'Witness_Statement_T_Keller.docx',
      pageRef: 'Page 1',
      dateRaw: '2024-11-14 ~21:50',
      time: '~21:50',
      location: 'Pier 7',
      category: 'witness_report',
      claimType: 'document_content',
      isoSortKey: '2024-11-14T21:50',
      dateCertainty: 'approximate',
      title: 'Reported Pier 7 Arrival in Dark Blue Sedan',
      description: 'Crane operator Thomas Keller reports seeing Dr. Rostova arrive at Pier 7 with an unidentified man in a grey coat.',
      claimQuote: 'Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4.',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_005',
      documentId: doc2Id,
      evidenceId: 'EV-NF-002',
      sourceFilename: 'Witness_Statement_T_Keller.docx',
      pageRef: 'Page 2',
      dateRaw: '2024-11-14 ~22:10–22:50',
      time: '~22:10–22:50',
      location: 'Pier 4',
      category: 'site_condition',
      claimType: 'document_content',
      isoSortKey: '2024-11-14T22:10',
      dateCertainty: 'approximate',
      title: 'Alleged Pier 4 Transformer Blackout',
      description: 'Keller states Pier 4 streetlamps went completely dark for 40 minutes starting at 22:10.',
      claimQuote: 'At approximately 22:10, all the streetlamps across Pier 4 went completely dark for at least forty minutes.',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_006',
      documentId: doc1Id,
      evidenceId: 'EV-NF-001',
      sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
      pageRef: 'Page 1',
      dateRaw: '2024-11-14 22:15',
      time: '22:15',
      location: 'Gate B / Pier 4',
      category: 'delivery_arrival',
      claimType: 'document_content',
      isoSortKey: '2024-11-14T22:15',
      dateCertainty: 'exact',
      title: 'Silver Volvo Cleared Gate B at Pier 4',
      description: 'Officer Vance logged Dr. Rostova entering Gate B alone in silver Volvo station wagon (7KTR-419).',
      claimQuote: '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint.',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_007',
      documentId: doc3Id,
      evidenceId: 'EV-NF-003',
      sourceFilename: 'Metro_Transit_Card_Audit_Rostova.txt',
      pageRef: 'Page 1',
      dateRaw: '2024-11-14 22:18:47',
      time: '22:18:47',
      location: 'Central Rail Terminal, Concourse C',
      category: 'transit_movement',
      claimType: 'document_content',
      isoSortKey: '2024-11-14T22:18',
      dateCertainty: 'exact',
      title: 'Transit Card Exit 12.4 Miles Inland',
      description: 'Transit card MRT-88421 scanned exiting Central Rail Terminal Concourse C at 22:18:47.',
      claimQuote: '22:18:47 — Turnstile Exit: Central Rail Terminal, Concourse C (12.4 miles inland from Blackwood Harbor)',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'demo_nf_ev_008',
      documentId: doc1Id,
      evidenceId: 'EV-NF-001',
      sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
      pageRef: 'Page 1',
      dateRaw: '2024-11-14 23:40',
      time: '23:40',
      location: 'Gate B / Harbor Boulevard',
      category: 'security_log',
      claimType: 'document_content',
      isoSortKey: '2024-11-14T23:40',
      dateCertainty: 'exact',
      title: 'Silver Station Wagon Departed Gate B',
      description: 'Officer Vance logged vehicle 7KTR-419 exiting Gate B north onto Harbor Boulevard.',
      claimQuote: '23:40 — Silver station wagon departed Gate B heading north onto Harbor Boulevard.',
      isDemo: true,
      createdAt: now,
    },
  ];

  const contradictions: ContradictionFinding[] = [
    {
      id: 'demo_nf_con_001',
      findingId: 'FND-001',
      category: 'direct_contradiction',
      inconsistencyType: 'conflicting_locations',
      confidenceLevel: 'high',
      title: 'Dr. Rostova Logged at Pier 4 vs. Rail Exit 12.4 Miles Away (22:15–22:25)',
      subjectEvent: 'Dr. Elena Rostova location at ~22:15–22:25 on November 14, 2024',
      claims: [
        {
          evidenceId: 'EV-NF-001',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 1',
          extractedValue: '22:15',
          originalStatement:
            '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).',
        },
        {
          evidenceId: 'EV-NF-003',
          sourceFilename: 'Metro_Transit_Card_Audit_Rostova.txt',
          pageRef: 'Page 1',
          extractedValue: '22:18:47 — Turnstile Exit: Central Rail Terminal',
          originalStatement:
            '22:18:47 — Turnstile Exit: Central Rail Terminal, Concourse C (12.4 miles inland from Blackwood Harbor)',
        },
      ],
      claimAText:
        '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).',
      claimASource: 'Harbor_Security_Log_Nov14.pdf',
      claimAPage: 'Page 1',
      claimBText:
        '22:18:47 — Turnstile Exit: Central Rail Terminal, Concourse C (12.4 miles inland from Blackwood Harbor)',
      claimBSource: 'Metro_Transit_Card_Audit_Rostova.txt',
      claimBPage: 'Page 1',
      explanation:
        'A single individual cannot physically clear a harbor gate at 22:15–22:25 while simultaneously scanning out of a rail terminal 12.4 miles inland at 22:18:47. Neither record is assumed definitive: another person may have used Dr. Rostova’s transit card, a clock offset may exist, or the harbor driver may have been misidentified.',
      requiresHumanVerification: true,
      verificationStatus: 'under_review',
      humanNotes: '',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo_nf_con_002',
      findingId: 'FND-002',
      category: 'direct_contradiction',
      inconsistencyType: 'conflicting_identities',
      confidenceLevel: 'high',
      title: 'Pier 4 Operational Lighting vs. Alleged 40-Minute Blackout (3-Source Check)',
      subjectEvent: 'Pier 4 streetlamp illumination between 22:10 and 22:50 on November 14',
      claims: [
        {
          evidenceId: 'EV-NF-001',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 2',
          extractedValue: 'remained active throughout the entire 21:00–00:00 shift',
          originalStatement:
            'main streetlamps and Gate B CCTV remained active throughout the entire 21:00–00:00 shift.',
        },
        {
          evidenceId: 'EV-NF-004',
          sourceFilename: 'Pier4_Surveillance_Frame_2232.jpg',
          pageRef: 'Visual Frame',
          extractedValue: 'actively illuminated',
          originalStatement:
            'Lighting Condition: Overhead amber wall-mounted streetlamp next to Pier 4 sign is actively illuminated, casting clear reflections across wet asphalt.',
        },
        {
          evidenceId: 'EV-NF-002',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 2',
          extractedValue: 'went completely dark for at least forty minutes',
          originalStatement:
            'At approximately 22:10, all the streetlamps across Pier 4 went completely dark for at least forty minutes due to a blown transformer.',
        },
      ],
      claimAText:
        'main streetlamps and Gate B CCTV remained active throughout the entire 21:00–00:00 shift.',
      claimASource: 'Harbor_Security_Log_Nov14.pdf',
      claimAPage: 'Page 2',
      claimBText:
        'At approximately 22:10, all the streetlamps across Pier 4 went completely dark for at least forty minutes due to a blown transformer.',
      claimBSource: 'Witness_Statement_T_Keller.docx',
      claimBPage: 'Page 2',
      explanation:
        'Both the port security log and the archival photograph at Bay 4B describe active streetlamp illumination at Pier 4, conflicting with Keller’s recollection of a 40-minute total blackout starting at 22:10 (unless the photograph was captured outside the reported blackout window). Human verification is required.',
      requiresHumanVerification: true,
      verificationStatus: 'under_review',
      humanNotes: '',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo_nf_con_003',
      findingId: 'FND-003',
      category: 'possible_inconsistency',
      inconsistencyType: 'conflicting_times',
      confidenceLevel: 'moderate',
      title: 'Arrival Time, Location, Vehicle & Companion Discrepancy',
      subjectEvent: 'Dr. Rostova harbor arrival on November 14, 2024',
      claims: [
        {
          evidenceId: 'EV-NF-001',
          sourceFilename: 'Harbor_Security_Log_Nov14.pdf',
          pageRef: 'Page 1',
          extractedValue: '22:15 — Silver Volvo station wagon',
          originalStatement:
            '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).',
        },
        {
          evidenceId: 'EV-NF-002',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 1',
          extractedValue: 'Around 21:50',
          originalStatement:
            'Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4. She was not alone—an unidentified man in a long grey wool coat walked beside her toward the Pier 7 cold-storage annex.',
        },
      ],
      claimAText:
        '22:15 — Silver Volvo station wagon (Plate 7KTR-419) cleared Gate B checkpoint. Driver identified via visitor pass as Dr. Elena Rostova (sole occupant observed in cabin).',
      claimASource: 'Harbor_Security_Log_Nov14.pdf',
      claimAPage: 'Page 1',
      claimBText:
        'Around 21:50, I saw Dr. Elena Rostova step out of a dark blue four-door sedan over at Pier 7, not Pier 4. She was not alone—an unidentified man in a long grey wool coat walked beside her toward the Pier 7 cold-storage annex.',
      claimBSource: 'Witness_Statement_T_Keller.docx',
      claimBPage: 'Page 1',
      explanation:
        'These accounts differ across time (22:15 vs. around 21:50), location (Pier 4 vs. Pier 7), vehicle (silver wagon vs. dark blue sedan), and occupant count (alone vs. accompanied). While theoretically compatible if a vehicle change occurred, no second vehicle cleared Gate B.',
      requiresHumanVerification: true,
      verificationStatus: 'under_review',
      humanNotes: '',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo_nf_con_004',
      findingId: 'FND-004',
      category: 'missing_information',
      inconsistencyType: 'missing_detail',
      confidenceLevel: 'low',
      title: 'Missing Harbor Shipment Manifest & Unverified S. Mercer Parcel Note',
      subjectEvent: 'Nov 11–12 Harbor Shipment Manifest & Courier Handoff',
      claims: [
        {
          evidenceId: 'EV-NF-003',
          sourceFilename: 'Metro_Transit_Card_Audit_Rostova.txt',
          pageRef: 'Page 1',
          extractedValue: 'possibly Nov 12',
          originalStatement:
            'Harbor liaison S. Mercer reportedly collected a courier parcel from Concourse C at some point earlier that week, possibly Nov 12, though no turnstile log confirms Mercer\'s presence.',
        },
        {
          evidenceId: 'EV-NF-002',
          sourceFilename: 'Witness_Statement_T_Keller.docx',
          pageRef: 'Page 2',
          extractedValue: 'either November 11 or November 12',
          originalStatement:
            'As for the shipment manifest date mentioned by the harbor clerk, I think it was either November 11 or November 12, sometime around mid-afternoon.',
        },
      ],
      claimAText:
        'Harbor liaison S. Mercer reportedly collected a courier parcel from Concourse C at some point earlier that week, possibly Nov 12, though no turnstile log confirms Mercer\'s presence.',
      claimASource: 'Metro_Transit_Card_Audit_Rostova.txt',
      claimAPage: 'Page 1',
      claimBText:
        'As for the shipment manifest date mentioned by the harbor clerk, I think it was either November 11 or November 12, sometime around mid-afternoon.',
      claimBSource: 'Witness_Statement_T_Keller.docx',
      claimBPage: 'Page 2',
      explanation:
        'Both sources point to an earlier November 11–12 handoff involving a shipment manifest and S. Mercer, but neither provides verifiable primary records. Marked as requiring more evidence pending upload of the original harbor manifest.',
      requiresHumanVerification: true,
      verificationStatus: 'requires_more_evidence',
      humanNotes: '',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { documents, timelineEvents, contradictions };
}
