import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  UploadCloud,
  ScanSearch,
  FolderArchive,
  CalendarClock,
  Scale,
  MessagesSquare,
  FileCheck2,
  Menu,
  X,
  LogIn,
  LogOut,
  Loader2,
  Trash2,
  Compass,
} from 'lucide-react';
import {
  auth,
  deleteCollectionItems,
  deleteContradictionDoc,
  deleteEvidenceAndRelated,
  ensureUserProfile,
  loadUserWorkspace,
  persistActivity,
  persistChatMessage,
  persistContradictionsBatch,
  persistDocumentAndEvents,
  persistReport,
  replaceTimelineEventsBatch,
  signInWithGooglePopup,
  signOutUser,
  updateContradictionVerification,
  updateDocumentIntelligence,
} from './lib/firebase';
import {
  buildProjectNightfallDataset,
  INVESTIGATOR_AVATAR_PATH,
} from './data/projectNightfall';
import type {
  ActivityEntry,
  ChatMessage,
  ContradictionFinding,
  EvidenceDocument,
  NavSection,
  StructuredReport,
  TimelineEvent,
  VerificationStatus,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { UploadView } from './components/UploadView';
import { DocumentIntelligenceView } from './components/DocumentIntelligenceView';
import { EvidenceLibraryView } from './components/EvidenceLibraryView';
import { TimelineView } from './components/TimelineView';
import { ContradictionsView } from './components/ContradictionsView';
import { AskEvidenceView } from './components/AskEvidenceView';
import { ReportView } from './components/ReportView';
import { AboutProjectView } from './components/AboutProjectView';
import { StarkEmblem } from './components/StarkEmblem';

const WORKSPACE_NAV: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload Evidence', icon: UploadCloud },
  { id: 'library', label: 'Evidence Library', icon: FolderArchive },
  { id: 'intelligence', label: 'Document Intelligence', icon: ScanSearch },
];

const ANALYSIS_NAV: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'timeline', label: 'Timeline Generator', icon: CalendarClock },
  { id: 'contradictions', label: 'Contradiction Detector', icon: Scale },
  { id: 'ask', label: 'Ask the Evidence', icon: MessagesSquare },
  { id: 'report', label: 'Investigation Report', icon: FileCheck2 },
  { id: 'about', label: 'About Project', icon: Compass },
];

const ALL_NAV_ITEMS = [...WORKSPACE_NAV, ...ANALYSIS_NAV];
const LOCAL_WORKSPACE_KEY = 'stark_files_local_workspace_v1';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function StarkFilesWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncingWorkspace, setSyncingWorkspace] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedPageRef, setSelectedPageRef] = useState<string | null>(null);

  const [documents, setDocuments] = useState<EvidenceDocument[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [contradictions, setContradictions] = useState<ContradictionFinding[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeReport, setActiveReport] = useState<StructuredReport | null>(null);

  const [loadingDemo, setLoadingDemo] = useState(false);
  const [rebuildingTimeline, setRebuildingTimeline] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [analyzingContradictions, setAnalyzingContradictions] = useState(false);
  const [contradictionError, setContradictionError] = useState<string | null>(null);
  const [askingEvidence, setAskingEvidence] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [citationNotice, setCitationNotice] = useState<string | null>(null);
  const [analyzingDocId, setAnalyzingDocId] = useState<string | null>(null);
  const [docAnalyzeError, setDocAnalyzeError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [localHydrated, setLocalHydrated] = useState(false);

  const demoLoaded = documents.some((d) => d.isDemo);

  const recordActivity = async (action: string, detail: string) => {
    const entry: ActivityEntry = {
      id: makeId('act'),
      action,
      detail,
      createdAt: new Date().toISOString(),
    };
    setActivities((prev) => [entry, ...prev]);
    if (user) {
      await persistActivity(user.uid, entry);
    }
  };

  const handleAnalyzeDocument = async (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    setAnalyzingDocId(docId);
    setDocAnalyzeError(null);
    try {
      const response = await fetch('/api/evidence/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: target.id,
          filename: target.filename,
          fileType: target.fileType,
          extractedText: target.extractedText,
          pageCount: target.pageCount,
        }),
      });
      const json = await response.json();
      if (!response.ok || json.success === false) {
        throw new Error(json.error || 'AI Document Intelligence analysis failed.');
      }

      const now = new Date().toISOString();
      const updatedDoc: EvidenceDocument = {
        ...target,
        extractionMethod: json.extractionMethod || target.extractionMethod,
        aiEnriched: true,
        aiStatusNote: '',
        summary: json.summary || target.summary,
        summaryDetails: json.summaryDetails || target.summaryDetails,
        entities: Array.isArray(json.entities) ? json.entities : target.entities,
        facts: Array.isArray(json.facts) ? json.facts : target.facts,
        interpretations: Array.isArray(json.interpretations)
          ? json.interpretations
          : target.interpretations,
        classifiedEvidence: Array.isArray(json.classifiedEvidence)
          ? json.classifiedEvidence
          : target.classifiedEvidence,
        extractedEvents: Array.isArray(json.extractedEvents)
          ? json.extractedEvents
          : target.extractedEvents,
        updatedAt: now,
      };

      const refreshedEvents: TimelineEvent[] = Array.isArray(json.events)
        ? json.events.map(
            (
              ev: {
                pageRef?: string;
                dateRaw?: string;
                time?: string;
                location?: string;
                isoSortKey?: string;
                dateCertainty?: 'exact' | 'approximate' | 'uncertain';
                title?: string;
                description?: string;
                claimQuote?: string;
              },
              idx: number
            ) => ({
              id: `${target.id}_ev_${idx}`,
              documentId: target.id,
              evidenceId: target.evidenceId,
              sourceFilename: target.filename,
              pageRef: ev.pageRef || 'Page 1',
              dateRaw: ev.dateRaw || 'Date Unspecified',
              time: ev.time || undefined,
              location: ev.location || undefined,
              isoSortKey: ev.isoSortKey || '9999-12-31T23:59',
              dateCertainty: ev.dateCertainty || 'uncertain',
              title: ev.title || 'Extracted Event',
              description: ev.description || '',
              claimQuote: ev.claimQuote || ev.description || '',
              isDemo: target.isDemo,
              createdAt: now,
            })
          )
        : [];

      setDocuments((prev) => prev.map((d) => (d.id === target.id ? updatedDoc : d)));
      if (refreshedEvents.length > 0) {
        setTimelineEvents((prev) =>
          prev
            .filter((e) => e.documentId !== target.id)
            .concat(refreshedEvents)
            .sort((a, b) => a.isoSortKey.localeCompare(b.isoSortKey))
        );
      }

      if (user) {
        try {
          if (refreshedEvents.length > 0) {
            await persistDocumentAndEvents(user.uid, updatedDoc, refreshedEvents);
          } else {
            await updateDocumentIntelligence(updatedDoc);
          }
        } catch (err) {
          console.warn('Firestore sync warning after re-analysis:', err);
        }
      }

      await recordActivity(
        'Document Intelligence Updated',
        `Completed Phase 2 AI extraction for ${target.evidenceId} (${target.filename}).`
      );
    } catch (err) {
      setDocAnalyzeError(
        err instanceof Error ? err.message : 'Unable to complete AI Document Intelligence analysis.'
      );
    } finally {
      setAnalyzingDocId(null);
    }
  };

  // Restore local workspace snapshot when signed out so records survive browser refresh
  useEffect(() => {
    if (!authReady) return;
    if (user) {
      setLocalHydrated(true);
      return;
    }
    try {
      const raw = localStorage.getItem(LOCAL_WORKSPACE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          documents?: EvidenceDocument[];
          timelineEvents?: TimelineEvent[];
          contradictions?: ContradictionFinding[];
          activities?: ActivityEntry[];
          chatMessages?: ChatMessage[];
          activeReport?: StructuredReport | null;
          selectedDocId?: string | null;
        };
        const restoredDocs = Array.isArray(parsed.documents)
          ? parsed.documents.map((d) => ({ ...d, originalObjectUrl: undefined }))
          : [];
        setDocuments(restoredDocs);
        setTimelineEvents(Array.isArray(parsed.timelineEvents) ? parsed.timelineEvents : []);
        setContradictions(Array.isArray(parsed.contradictions) ? parsed.contradictions : []);
        setActivities(Array.isArray(parsed.activities) ? parsed.activities : []);
        setChatMessages(Array.isArray(parsed.chatMessages) ? parsed.chatMessages : []);
        setActiveReport(parsed.activeReport || null);
        setSelectedDocId(parsed.selectedDocId || restoredDocs[0]?.id || null);
      }
    } catch {
      // Ignore corrupt localStorage cache
    } finally {
      setLocalHydrated(true);
    }
  }, [authReady, user]);

  // Persist local guest workspace automatically to localStorage when signed out
  useEffect(() => {
    if (!authReady || !localHydrated || user) return;
    const payload = {
      documents: documents.map((d) => ({ ...d, originalObjectUrl: undefined })),
      timelineEvents,
      contradictions,
      activities: activities.slice(0, 40),
      chatMessages: chatMessages.slice(-30),
      activeReport,
      selectedDocId,
    };
    try {
      localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(payload));
    } catch {
      // Quota fallback: strip base64 image thumbnails from non-demo docs if needed
      try {
        const compactPayload = {
          ...payload,
          documents: payload.documents.map((d) =>
            d.isDemo ? d : { ...d, imagePreviewUrl: '' }
          ),
        };
        localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(compactPayload));
      } catch {
        // Ignore storage errors if quota is completely exhausted
      }
    }
  }, [
    authReady,
    localHydrated,
    user,
    documents,
    timelineEvents,
    contradictions,
    activities,
    chatMessages,
    activeReport,
    selectedDocId,
  ]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setSyncingWorkspace(true);
        setAuthError(null);
        try {
          await ensureUserProfile(
            nextUser.uid,
            nextUser.displayName || 'Investigator',
            nextUser.email || ''
          );
          const snap = await loadUserWorkspace(nextUser.uid);
          setDocuments(snap.documents);
          setTimelineEvents(snap.timelineEvents);
          setContradictions(snap.contradictions);
          setActivities(snap.activities);
          setChatMessages(snap.chatMessages);
          setActiveReport(snap.reports[0] || null);
          if (snap.documents[0]) {
            setSelectedDocId(snap.documents[0].id);
          }
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Unable to load cloud workspace.'
          );
        } finally {
          setSyncingWorkspace(false);
        }
      }
    });
    return unsub;
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    localStorage.removeItem(LOCAL_WORKSPACE_KEY);
    setDocuments([]);
    setTimelineEvents([]);
    setContradictions([]);
    setActivities([]);
    setChatMessages([]);
    setActiveReport(null);
    setSelectedDocId(null);
  };

  const handleDocumentProcessed = async (docItem: EvidenceDocument, events: TimelineEvent[]) => {
    setDocuments((prev) =>
      prev.some((d) => d.id === docItem.id)
        ? prev.map((d) => (d.id === docItem.id ? docItem : d))
        : [docItem, ...prev]
    );
    setTimelineEvents((prev) =>
      prev
        .filter((e) => e.documentId !== docItem.id)
        .concat(events)
        .sort((a, b) => a.isoSortKey.localeCompare(b.isoSortKey))
    );
    setSelectedDocId(docItem.id);

    if (user) {
      try {
        await persistDocumentAndEvents(user.uid, docItem, events);
      } catch (err) {
        console.warn('Firestore sync warning for uploaded document:', err);
      }
    }
    try {
      await recordActivity(
        'Evidence Processed',
        `${docItem.evidenceId} (${docItem.filename}) indexed with ${events.length} timeline event(s).`
      );
    } catch (err) {
      console.warn('Activity log warning:', err);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    const relatedEvents = timelineEvents.filter((e) => e.documentId === docId);

    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    setTimelineEvents((prev) => prev.filter((e) => e.documentId !== docId));
    if (selectedDocId === docId) {
      const remaining = documents.filter((d) => d.id !== docId);
      setSelectedDocId(remaining[0]?.id || null);
    }

    if (user) {
      await deleteEvidenceAndRelated(
        docId,
        relatedEvents.map((e) => e.id)
      );
    }
    if (target) {
      await recordActivity('Document Removed', `Removed ${target.evidenceId} (${target.filename}).`);
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const dataset = buildProjectNightfallDataset();
      const nonDemoDocs = documents.filter((d) => !d.isDemo);
      const nonDemoEvents = timelineEvents.filter((e) => !e.isDemo);
      const nonDemoCons = contradictions.filter((c) => !c.isDemo);

      setDocuments([...dataset.documents, ...nonDemoDocs]);
      setTimelineEvents(
        [...dataset.timelineEvents, ...nonDemoEvents].sort((a, b) =>
          a.isoSortKey.localeCompare(b.isoSortKey)
        )
      );
      setContradictions([...dataset.contradictions, ...nonDemoCons]);
      setSelectedDocId(dataset.documents[0].id);

      if (user) {
        for (const docItem of dataset.documents) {
          const docEvents = dataset.timelineEvents.filter((e) => e.documentId === docItem.id);
          await persistDocumentAndEvents(user.uid, docItem, docEvents);
        }
        await persistContradictionsBatch(user.uid, dataset.contradictions);
      }

      await recordActivity(
        'Project Nightfall Loaded',
        'Loaded 4 fictional sample files (3 reports + 1 harbor frame) and 4 cross-source contradictions.'
      );
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleClearDemo = async () => {
    const demoDocs = documents.filter((d) => d.isDemo);
    const demoEvents = timelineEvents.filter((e) => e.isDemo);
    const demoCons = contradictions.filter((c) => c.isDemo);

    setDocuments((prev) => prev.filter((d) => !d.isDemo));
    setTimelineEvents((prev) => prev.filter((e) => !e.isDemo));
    setContradictions((prev) => prev.filter((c) => !c.isDemo));

    if (user) {
      await deleteCollectionItems(
        'timelineEvents',
        demoEvents.map((e) => e.id)
      );
      await deleteCollectionItems(
        'documents',
        demoDocs.map((d) => d.id)
      );
      await deleteCollectionItems(
        'contradictions',
        demoCons.map((c) => c.id)
      );
    }
    await recordActivity('Demo Data Cleared', 'Removed fictional Project Nightfall sample files.');
  };

  const handleRunContradictionScan = async () => {
    setAnalyzingContradictions(true);
    setContradictionError(null);
    try {
      const response = await fetch('/api/contradictions/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents: documents.map((d) => ({
            id: d.id,
            evidenceId: d.evidenceId,
            filename: d.filename,
            fileType: d.fileType,
            pageCount: d.pageCount,
            extractedText: d.extractedText,
            summary: d.summary,
          })),
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || 'Contradiction analysis failed.');
      }

      const now = new Date().toISOString();
      const newFindings: ContradictionFinding[] = (json.findings || []).map(
        (
          f: Omit<
            ContradictionFinding,
            'id' | 'verificationStatus' | 'humanNotes' | 'isDemo' | 'createdAt' | 'updatedAt'
          >,
          idx: number
        ) => ({
          id: makeId('con'),
          findingId: f.findingId || `FND-${String(idx + 1).padStart(3, '0')}`,
          category: f.category,
          inconsistencyType: f.inconsistencyType,
          confidenceLevel: f.confidenceLevel,
          title: f.title,
          subjectEvent: f.subjectEvent,
          claims: f.claims,
          claimAText: f.claimAText,
          claimASource: f.claimASource,
          claimAPage: f.claimAPage,
          claimBText: f.claimBText,
          claimBSource: f.claimBSource,
          claimBPage: f.claimBPage,
          explanation: f.explanation,
          requiresHumanVerification: f.requiresHumanVerification ?? true,
          verificationStatus: 'under_review',
          humanNotes: '',
          isDemo: documents.every((d) => d.isDemo),
          createdAt: now,
          updatedAt: now,
        })
      );

      const previousIds = contradictions.map((c) => c.id);
      setContradictions(newFindings);

      if (user) {
        for (const oldId of previousIds) {
          await deleteContradictionDoc(oldId);
        }
        if (newFindings.length > 0) {
          await persistContradictionsBatch(user.uid, newFindings);
        }
      }

      await recordActivity(
        'Contradiction Scan Completed',
        `Compared ${documents.length} documents and surfaced ${newFindings.length} finding(s) for human verification.`
      );
    } catch (err) {
      setContradictionError(
        err instanceof Error ? err.message : 'Unable to run contradiction analysis.'
      );
    } finally {
      setAnalyzingContradictions(false);
    }
  };

  const handleRebuildTimeline = async () => {
    if (documents.length === 0) return;
    setRebuildingTimeline(true);
    setTimelineError(null);
    try {
      const response = await fetch('/api/timeline/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents: documents.map((d) => ({
            id: d.id,
            evidenceId: d.evidenceId,
            filename: d.filename,
            fileType: d.fileType,
            pageCount: d.pageCount,
            extractedText: d.extractedText,
            summary: d.summary,
          })),
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || 'Timeline extraction failed.');
      }

      const now = new Date().toISOString();
      const docMap = new Map(documents.map((d) => [d.id, d]));
      const rebuiltEvents: TimelineEvent[] = (json.events || []).map(
        (
          ev: Omit<TimelineEvent, 'id' | 'isDemo' | 'createdAt'>,
          idx: number
        ) => {
          const parentDoc = docMap.get(ev.documentId);
          return {
            id: makeId(`ev_${idx}`),
            documentId: ev.documentId,
            evidenceId: ev.evidenceId,
            sourceFilename: ev.sourceFilename,
            pageRef: ev.pageRef || 'Page 1',
            dateRaw: ev.dateRaw,
            time: ev.time || undefined,
            location: ev.location || undefined,
            category: ev.category || undefined,
            claimType: ev.claimType || 'document_content',
            isoSortKey: ev.isoSortKey,
            dateCertainty: ev.dateCertainty,
            title: ev.title,
            description: ev.description,
            claimQuote: ev.claimQuote,
            isDemo: Boolean(parentDoc?.isDemo),
            createdAt: now,
          };
        }
      );

      const previousIds = timelineEvents.map((e) => e.id);
      setTimelineEvents(rebuiltEvents);

      if (user) {
        await replaceTimelineEventsBatch(user.uid, previousIds, rebuiltEvents);
      }

      await recordActivity(
        'Timeline Rebuilt',
        `Extracted and normalized ${rebuiltEvents.length} chronological event(s) across ${documents.length} source(s).`
      );
    } catch (err) {
      setTimelineError(
        err instanceof Error ? err.message : 'Unable to rebuild timeline from documents.'
      );
    } finally {
      setRebuildingTimeline(false);
    }
  };

  const handleVerifyContradiction = async (
    id: string,
    status: VerificationStatus,
    notes: string
  ) => {
    const now = new Date().toISOString();
    setContradictions((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, verificationStatus: status, humanNotes: notes, updatedAt: now } : c
      )
    );
    if (user) {
      await updateContradictionVerification(id, status, notes);
    }
    await recordActivity(
      'Human Verification Recorded',
      `Marked finding as "${status.replace(/_/g, ' ')}".`
    );
  };

  const handleAskQuestion = async (question: string) => {
    const userMsg: ChatMessage = {
      id: makeId('msg_u'),
      role: 'user',
      content: question,
      citations: [],
      insufficientEvidence: false,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setAskingEvidence(true);

    if (user) {
      void persistChatMessage(user.uid, userMsg);
    }

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          documents: documents.map((d) => ({
            id: d.id,
            evidenceId: d.evidenceId,
            filename: d.filename,
            fileType: d.fileType,
            pageCount: d.pageCount,
            extractedText: d.extractedText,
            summary: d.summary,
          })),
          contradictions: contradictions.map((c) => ({
            title: c.title,
            category: c.category,
            verificationStatus: c.verificationStatus,
            explanation: c.explanation,
          })),
          history: chatMessages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || 'Failed to query evidence.');
      }

      const assistantMsg: ChatMessage = {
        id: makeId('msg_a'),
        role: 'assistant',
        content: json.answer || 'Insufficient evidence.',
        citations: Array.isArray(json.citations) ? json.citations : [],
        sourceClaims: Array.isArray(json.sourceClaims) ? json.sourceClaims : [],
        aiInterpretation:
          typeof json.aiInterpretation === 'string' ? json.aiInterpretation : undefined,
        retrievedPassagesCount:
          typeof json.retrievedPassagesCount === 'number'
            ? json.retrievedPassagesCount
            : undefined,
        retrievalMode:
          json.retrievalMode === 'hybrid' || json.retrievalMode === 'keyword'
            ? json.retrievalMode
            : undefined,
        insufficientEvidence: Boolean(json.insufficientEvidence),
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
      if (user) {
        await persistChatMessage(user.uid, assistantMsg);
      }
      await recordActivity('Evidence Query', `Answered: "${question.slice(0, 70)}"`);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: makeId('msg_err'),
        role: 'assistant',
        content:
          err instanceof Error
            ? `Unable to process query: ${err.message}`
            : 'Unable to process query.',
        citations: [],
        sourceClaims: [],
        insufficientEvidence: true,
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, errMsg]);
    } finally {
      setAskingEvidence(false);
    }
  };

  const handleClearChat = async () => {
    const ids = chatMessages.map((m) => m.id);
    setChatMessages([]);
    if (user && ids.length > 0) {
      await deleteCollectionItems('chatMessages', ids);
    }
  };

  const handleGenerateReport = async (caseName: string, title: string) => {
    setGeneratingReport(true);
    setReportError(null);
    try {
      const response = await fetch('/api/report/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseName,
          documents: documents.map((d) => ({
            id: d.id,
            evidenceId: d.evidenceId,
            filename: d.filename,
            fileType: d.fileType,
            pageCount: d.pageCount,
            extractedText: d.extractedText,
            summary: d.summary,
          })),
          timelineEvents,
          contradictions,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || 'Failed to compile investigation report.');
      }

      const compiled: StructuredReport = {
        id: makeId('rep'),
        title: title.trim() || `Investigation Summary — ${caseName}`,
        caseName: caseName.trim() || 'Active Investigation',
        generatedAt: new Date().toISOString(),
        executiveSummary: json.executiveSummary || '',
        methodologyNote: json.methodologyNote || '',
        keyFindings: json.keyFindings || [],
        timelineOverview: [...timelineEvents]
          .sort((a, b) => a.isoSortKey.localeCompare(b.isoSortKey))
          .map((ev) => ({
            dateRaw: ev.dateRaw,
            certainty: ev.dateCertainty,
            event: `${ev.title}: ${ev.description}`,
            source: `${ev.sourceFilename} (${ev.pageRef})`,
          })),
        unresolvedInconsistencies: contradictions.map((c) => ({
          title: c.findingId ? `[${c.findingId}] ${c.title}` : c.title,
          category: c.category.replace(/_/g, ' '),
          verificationStatus: c.verificationStatus.replace(/_/g, ' '),
          summary: c.explanation,
          sources:
            c.claims && c.claims.length > 0
              ? c.claims
                  .map((cl) => `${cl.sourceFilename} (${cl.pageRef})`)
                  .join(' vs. ')
              : `${c.claimASource} (${c.claimAPage}) vs. ${c.claimBSource} (${c.claimBPage})`,
        })),
        sourceReferences: documents.map((d) => ({
          evidenceId: d.evidenceId,
          filename: d.filename,
          fileType: d.fileType,
          sourceLabel: d.sourceLabel,
          pageCount: d.pageCount,
          isDemo: d.isDemo,
        })),
        recommendedNextSteps: json.recommendedNextSteps || [],
      };

      setActiveReport(compiled);
      if (user) {
        await persistReport(user.uid, compiled);
      }
      await recordActivity('Report Compiled', `Generated investigation report "${compiled.title}".`);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Report generation failed.');
    } finally {
      setGeneratingReport(false);
    }
  };

  const inspectDoc = (docId: string, pageRef?: string) => {
    setCitationNotice(null);
    setSelectedDocId(docId);
    setSelectedPageRef(pageRef || null);
    setActiveNav('intelligence');
  };

  const inspectDocByFilename = (filename: string, pageRef?: string) => {
    const clean = filename.trim().toLowerCase();
    const match =
      documents.find((d) => d.filename.trim().toLowerCase() === clean) ||
      documents.find((d) => d.filename.toLowerCase().includes(clean));
    if (match) {
      setCitationNotice(null);
      setSelectedDocId(match.id);
      setSelectedPageRef(pageRef || null);
      setActiveNav('intelligence');
    } else {
      setCitationNotice(
        `Cited source "${filename}" is not currently in the Evidence Library (it may have been deleted).`
      );
    }
  };

  const currentNavLabel = ALL_NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'Dashboard';

  const renderNavGroup = (
    heading: string,
    items: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }>
  ) => (
    <div className="space-y-1.5">
      <p className="px-3 text-[11px] font-semibold text-[#766B60]/90 tracking-wide">
        {heading}
      </p>
      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`stark-btn-press w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[42px] rounded-xl text-[13.5px] font-medium cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#711F22] text-white shadow-[0_3px_10px_rgba(113,31,34,0.2)] border border-[#C69A4A]/45'
                  : 'text-[#59524A] hover:text-[#302D2A] hover:bg-white/75 border border-transparent hover:border-[#E8DFD2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  strokeWidth={isActive ? 2 : 1.75}
                  className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                    isActive ? 'text-[#E7D9C3]' : 'text-[#C69A4A]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'contradictions' && contradictions.length > 0 && (
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    isActive ? 'text-[#E7D9C3]' : 'text-[#9F2929]'
                  }`}
                >
                  {contradictions.length}
                </span>
              )}
              {item.id === 'library' && documents.length > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-[#E7D9C3]/90' : 'text-[#766B60]'
                  }`}
                >
                  {documents.length}
                </span>
              )}
              {item.id === 'timeline' && timelineEvents.length > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-[#E7D9C3]/90' : 'text-[#766B60]'
                  }`}
                >
                  {timelineEvents.length}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F2E9] text-[#766B60] flex border-t-[3px] border-[#711F22]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-[#302D2A]/30 backdrop-blur-[1px] z-30 lg:hidden"
        />
      )}

      {/* Futuristic Red & Gold Executive Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[276px] shrink-0 bg-[#FCF9F4] border-r border-[#E8DFD2] shadow-[1px_0_12px_rgba(48,45,42,0.03)] flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-[#E8DFD2]">
            <div className="flex items-center gap-3 min-w-0">
              <StarkEmblem size="md" />
              <div className="min-w-0">
                <p className="font-display text-[17px] font-bold tracking-tight text-[#302D2A] leading-tight truncate">
                  THE STARK FILES
                </p>
                <p className="text-[9.5px] font-mono font-semibold tracking-[0.06em] text-[#8F6A26] truncate mt-0.5 uppercase">
                  Intelligence Beyond the Evidence
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-2 rounded-lg text-[#302D2A] hover:bg-[#F7F2E9] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav aria-label="Main Navigation" className="space-y-6">
            {renderNavGroup('Case Workspace', WORKSPACE_NAV)}
            {renderNavGroup('Analysis & Output', ANALYSIS_NAV)}
          </nav>
        </div>

        {/* Account & Persistence Card */}
        <div className="p-4 border-t border-[#E8DFD2] bg-[#EBE2D3]/60 space-y-3">
          {authError && (
            <p className="text-xs text-[#C69A4A] leading-snug">{authError}</p>
          )}

          {!authReady ? (
            <div className="flex items-center gap-2 text-xs text-[#766B60]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Checking workspace session...
            </div>
          ) : user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {!avatarError ? (
                  <img
                    src={user.photoURL || INVESTIGATOR_AVATAR_PATH}
                    alt={user.displayName || 'Investigator'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-9 h-9 rounded-full object-cover border border-[#E8DFD2] shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#C69A4A]/40 flex items-center justify-center text-xs font-semibold text-[#302D2A] shrink-0">
                    {(user.displayName || 'I')[0]}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#302D2A] truncate">
                    {user.displayName || 'Investigator'}
                  </p>
                  <p className="text-[11px] text-[#711F22] truncate">
                    {syncingWorkspace ? 'Syncing Firestore...' : 'Cloud Archive Synced'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white hover:bg-[#F7F2E9] border border-[#E8DFD2] text-xs font-medium text-[#302D2A] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-[#766B60] leading-relaxed">
                Local workspace active. Sign in with Google to persist dossiers to Firestore.
              </p>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="stark-btn-press w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#711F22] hover:bg-[#5A171A] border border-[#C69A4A]/35 text-white text-xs font-medium cursor-pointer shadow-[0_2px_8px_rgba(113,31,34,0.16)]"
              >
                <LogIn className="w-3.5 h-3.5 text-[#E7D9C3]" />
                Sign In to Save Dossiers
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left — Primary Actions Right */}
        <header className="sticky top-0 z-20 bg-[#F7F2E9]/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 border-b border-[#E8DFD2]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E7D9C3] bg-white text-[#711F22] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0 truncate">
              <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#766B60] hidden sm:inline uppercase">
                THE STARK FILES
              </span>
              <span className="text-[#C69A4A] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#302D2A] truncate">{currentNavLabel}</span>
              {demoLoaded && (
                <>
                  <span className="text-[#E8DFD2] hidden md:inline" aria-hidden="true">·</span>
                  <span className="text-xs text-[#8F6A26] font-medium whitespace-nowrap hidden md:inline">
                    Sample Demo Active
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {demoLoaded && (
              <button
                type="button"
                onClick={() => void handleClearDemo()}
                className="stark-btn-press hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F0E8DA] border border-[#E8DFD2] text-xs font-medium text-[#766B60] hover:text-[#302D2A] whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#9F2929]" />
                Clear Demo
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveNav('upload')}
              className="stark-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#711F22] hover:bg-[#5A171A] border border-[#C69A4A]/35 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_8px_rgba(113,31,34,0.18)]"
            >
              <UploadCloud className="w-4 h-4 text-[#E7D9C3]" />
              Upload
            </button>
          </div>
          <div className="stark-metallic-rule absolute inset-x-0 bottom-0 pointer-events-none" aria-hidden="true" />
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <div key={activeNav} className="stark-view-enter">
          {citationNotice && (
            <div
              role="status"
              className="mb-5 bg-[#C69A4A]/12 border border-[#E7D9C3] rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-[#302D2A]"
            >
              <span>{citationNotice}</span>
              <button
                type="button"
                onClick={() => setCitationNotice(null)}
                className="text-xs font-semibold text-[#302D2A] hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeNav === 'dashboard' && (
            <DashboardView
              documents={documents}
              timelineEvents={timelineEvents}
              contradictions={contradictions}
              activities={activities}
              demoLoaded={demoLoaded}
              loadingDemo={loadingDemo}
              syncingWorkspace={syncingWorkspace}
              onLoadDemo={() => void handleLoadDemo()}
              onClearDemo={() => void handleClearDemo()}
              onNavigate={setActiveNav}
              onInspectDocument={inspectDoc}
            />
          )}

          {activeNav === 'upload' && (
            <UploadView
              existingCount={documents.length}
              existingDocuments={documents}
              onDocumentProcessed={handleDocumentProcessed}
              onOpenDocument={inspectDoc}
            />
          )}

          {activeNav === 'intelligence' && (
            <DocumentIntelligenceView
              documents={documents}
              selectedDocId={selectedDocId}
              selectedPageRef={selectedPageRef}
              analyzingDocId={analyzingDocId}
              analyzeError={docAnalyzeError}
              onAnalyzeDocument={(id) => void handleAnalyzeDocument(id)}
              onSelectDoc={(id) => {
                setSelectedDocId(id);
                setSelectedPageRef(null);
                setDocAnalyzeError(null);
              }}
              onGoToUpload={() => setActiveNav('upload')}
            />
          )}

          {activeNav === 'library' && (
            <EvidenceLibraryView
              documents={documents}
              onOpenDocument={inspectDoc}
              onDeleteDocument={handleDeleteDocument}
              onGoToUpload={() => setActiveNav('upload')}
            />
          )}

          {activeNav === 'timeline' && (
            <TimelineView
              documents={documents}
              events={timelineEvents}
              contradictions={contradictions}
              rebuilding={rebuildingTimeline}
              errorMessage={timelineError}
              onRebuildTimeline={handleRebuildTimeline}
              onInspectDocument={inspectDoc}
            />
          )}

          {activeNav === 'contradictions' && (
            <ContradictionsView
              documents={documents}
              contradictions={contradictions}
              analyzing={analyzingContradictions}
              errorMessage={contradictionError}
              onRunScan={handleRunContradictionScan}
              onVerifyContradiction={handleVerifyContradiction}
              onInspectDocumentByFilename={inspectDocByFilename}
            />
          )}

          {activeNav === 'ask' && (
            <AskEvidenceView
              documents={documents}
              messages={chatMessages}
              asking={askingEvidence}
              onAskQuestion={handleAskQuestion}
              onClearChat={handleClearChat}
              onInspectDocumentByFilename={inspectDocByFilename}
            />
          )}

          {activeNav === 'report' && (
            <ReportView
              documents={documents}
              timelineEvents={timelineEvents}
              contradictions={contradictions}
              activeReport={activeReport}
              generating={generatingReport}
              errorMessage={reportError}
              onGenerateReport={handleGenerateReport}
              onLogExport={async (format, title) => {
                await recordActivity('Report Exported', `Downloaded ${format} dossier: "${title}".`);
              }}
            />
          )}

          {activeNav === 'about' && (
            <AboutProjectView
              demoLoaded={demoLoaded}
              loadingDemo={loadingDemo}
              onLaunchDemo={() => {
                void handleLoadDemo();
                setActiveNav('dashboard');
              }}
              onNavigate={setActiveNav}
            />
          )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StarkFilesWorkspace />
    </ErrorBoundary>
  );
}
