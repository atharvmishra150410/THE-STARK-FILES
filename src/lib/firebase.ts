import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  query,
  where,
  limit,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ActivityEntry,
  ChatMessage,
  ContradictionFinding,
  EvidenceDocument,
  StructuredReport,
  TimelineEvent,
  VerificationStatus,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfile(uid: string, displayName: string, email: string) {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await setDoc(
      ref,
      {
        uid,
        displayName: (displayName || 'Investigator').slice(0, 120),
        email: (email || 'investigator@starkfiles.local').slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    ).catch(async () => {
      await updateDoc(ref, {
        displayName: (displayName || 'Investigator').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface WorkspaceSnapshot {
  documents: EvidenceDocument[];
  timelineEvents: TimelineEvent[];
  contradictions: ContradictionFinding[];
  activities: ActivityEntry[];
  chatMessages: ChatMessage[];
  reports: StructuredReport[];
}

function serializeFactsPayload(docItem: EvidenceDocument): string {
  const rich = {
    facts: docItem.facts || [],
    summaryDetails: docItem.summaryDetails,
    classifiedEvidence: docItem.classifiedEvidence || [],
    extractedEvents: docItem.extractedEvents || [],
    aiEnriched: docItem.aiEnriched,
    aiStatusNote: docItem.aiStatusNote,
    extractionMethod: docItem.extractionMethod,
  };
  const str = JSON.stringify(rich);
  if (str.length <= 58000) return str;
  const compact = {
    ...rich,
    classifiedEvidence: rich.classifiedEvidence.slice(0, 12),
    extractedEvents: rich.extractedEvents.slice(0, 12),
  };
  const compactStr = JSON.stringify(compact);
  return compactStr.length <= 58000 ? compactStr : JSON.stringify(docItem.facts || []).slice(0, 58000);
}

function parseFactsPayload(raw: string): Pick<
  EvidenceDocument,
  | 'facts'
  | 'summaryDetails'
  | 'classifiedEvidence'
  | 'extractedEvents'
  | 'aiEnriched'
  | 'aiStatusNote'
  | 'extractionMethod'
> {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) {
      return { facts: parsed };
    }
    if (parsed && typeof parsed === 'object') {
      return {
        facts: Array.isArray(parsed.facts) ? parsed.facts : [],
        summaryDetails: parsed.summaryDetails,
        classifiedEvidence: Array.isArray(parsed.classifiedEvidence)
          ? parsed.classifiedEvidence
          : undefined,
        extractedEvents: Array.isArray(parsed.extractedEvents)
          ? parsed.extractedEvents
          : undefined,
        aiEnriched: typeof parsed.aiEnriched === 'boolean' ? parsed.aiEnriched : undefined,
        aiStatusNote: typeof parsed.aiStatusNote === 'string' ? parsed.aiStatusNote : undefined,
        extractionMethod:
          typeof parsed.extractionMethod === 'string' ? parsed.extractionMethod : undefined,
      };
    }
  } catch {
    // Ignore malformed JSON
  }
  return { facts: [] };
}

export async function loadUserWorkspace(uid: string): Promise<WorkspaceSnapshot> {
  const docsPath = 'documents';
  const eventsPath = 'timelineEvents';
  const contradictionsPath = 'contradictions';
  const activitiesPath = 'activities';
  const chatPath = 'chatMessages';
  const reportsPath = 'reports';

  try {
    const [docsSnap, eventsSnap, contradictionsSnap, activitiesSnap, chatSnap, reportsSnap] = await Promise.all([
      getDocs(query(collection(db, docsPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, eventsPath), where('ownerId', '==', uid), limit(250))),
      getDocs(query(collection(db, contradictionsPath), where('ownerId', '==', uid), limit(150))),
      getDocs(query(collection(db, activitiesPath), where('ownerId', '==', uid), limit(80))),
      getDocs(query(collection(db, chatPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, reportsPath), where('ownerId', '==', uid), limit(25))),
    ]);

    const documents: EvidenceDocument[] = docsSnap.docs
      .map((d) => {
        const data = d.data();
        const factsMeta = parseFactsPayload(String(data.factsJson || '[]'));
        return {
          id: d.id,
          evidenceId: String(data.evidenceId || ''),
          filename: String(data.filename || ''),
          fileType: data.fileType,
          sizeBytes: Number(data.sizeBytes || 0),
          sourceLabel: String(data.sourceLabel || ''),
          caseName: String(data.caseName || ''),
          isDemo: Boolean(data.isDemo),
          status: data.status || 'processed',
          pageCount: Number(data.pageCount || 1),
          extractedText: String(data.extractedText || ''),
          summary: String(data.summary || ''),
          summaryDetails: factsMeta.summaryDetails,
          entities: JSON.parse(String(data.entitiesJson || '[]')),
          facts: factsMeta.facts,
          interpretations: JSON.parse(String(data.interpretationsJson || '[]')),
          classifiedEvidence: factsMeta.classifiedEvidence,
          extractedEvents: factsMeta.extractedEvents,
          aiEnriched: factsMeta.aiEnriched,
          aiStatusNote: factsMeta.aiStatusNote,
          extractionMethod: factsMeta.extractionMethod,
          imagePreviewUrl: String(data.imagePreviewUrl || ''),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        } as EvidenceDocument;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const timelineEvents: TimelineEvent[] = eventsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          documentId: String(data.documentId || ''),
          evidenceId: String(data.evidenceId || ''),
          sourceFilename: String(data.sourceFilename || ''),
          pageRef: String(data.pageRef || ''),
          dateRaw: String(data.dateRaw || ''),
          time: typeof data.time === 'string' && data.time ? data.time : undefined,
          location: typeof data.location === 'string' && data.location ? data.location : undefined,
          category: typeof data.category === 'string' ? data.category : undefined,
          claimType:
            data.claimType === 'document_content' || data.claimType === 'ai_interpretation'
              ? data.claimType
              : 'document_content',
          isoSortKey: String(data.isoSortKey || ''),
          dateCertainty: data.dateCertainty || 'uncertain',
          title: String(data.title || ''),
          description: String(data.description || ''),
          claimQuote: String(data.claimQuote || ''),
          isDemo: Boolean(data.isDemo),
          createdAt: tsToIso(data.createdAt),
        } as TimelineEvent;
      })
      .sort((a, b) => a.isoSortKey.localeCompare(b.isoSortKey));

    const contradictions: ContradictionFinding[] = contradictionsSnap.docs
      .map((d, idx) => {
        const data = d.data();
        const rawClaims = Array.isArray(data.claims) ? data.claims : null;
        return {
          id: d.id,
          findingId:
            typeof data.findingId === 'string' && data.findingId.trim()
              ? data.findingId
              : `FND-${String(idx + 1).padStart(3, '0')}`,
          category: data.category,
          inconsistencyType:
            typeof data.inconsistencyType === 'string' ? data.inconsistencyType : undefined,
          confidenceLevel:
            data.confidenceLevel === 'high' ||
            data.confidenceLevel === 'moderate' ||
            data.confidenceLevel === 'low'
              ? data.confidenceLevel
              : undefined,
          title: String(data.title || ''),
          subjectEvent: typeof data.subjectEvent === 'string' ? data.subjectEvent : undefined,
          claims: rawClaims
            ? rawClaims.map((c: Record<string, unknown>) => ({
                evidenceId: String(c.evidenceId || ''),
                sourceFilename: String(c.sourceFilename || ''),
                pageRef: String(c.pageRef || ''),
                originalStatement: String(c.originalStatement || ''),
                extractedValue: typeof c.extractedValue === 'string' ? c.extractedValue : undefined,
              }))
            : undefined,
          claimAText: String(data.claimAText || ''),
          claimASource: String(data.claimASource || ''),
          claimAPage: String(data.claimAPage || ''),
          claimBText: String(data.claimBText || ''),
          claimBSource: String(data.claimBSource || ''),
          claimBPage: String(data.claimBPage || ''),
          explanation: String(data.explanation || ''),
          requiresHumanVerification:
            typeof data.requiresHumanVerification === 'boolean'
              ? data.requiresHumanVerification
              : true,
          verificationStatus: data.verificationStatus || 'under_review',
          humanNotes: String(data.humanNotes || ''),
          isDemo: Boolean(data.isDemo),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        } as ContradictionFinding;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const activities: ActivityEntry[] = activitiesSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          action: String(data.action || ''),
          detail: String(data.detail || ''),
          createdAt: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const chatMessages: ChatMessage[] = chatSnap.docs
      .map((d) => {
        const data = d.data();
        let citations = [];
        let sourceClaims = undefined;
        let aiInterpretation = undefined;
        let retrievedPassagesCount = undefined;
        let retrievalMode = undefined;
        try {
          const parsedCit = JSON.parse(String(data.citationsJson || '[]'));
          if (Array.isArray(parsedCit)) {
            citations = parsedCit;
          } else if (parsedCit && typeof parsedCit === 'object') {
            citations = Array.isArray(parsedCit.citations) ? parsedCit.citations : [];
            sourceClaims = Array.isArray(parsedCit.sourceClaims)
              ? parsedCit.sourceClaims
              : undefined;
            aiInterpretation =
              typeof parsedCit.aiInterpretation === 'string'
                ? parsedCit.aiInterpretation
                : undefined;
            retrievedPassagesCount =
              typeof parsedCit.retrievedPassagesCount === 'number'
                ? parsedCit.retrievedPassagesCount
                : undefined;
            retrievalMode =
              parsedCit.retrievalMode === 'hybrid' || parsedCit.retrievalMode === 'keyword'
                ? parsedCit.retrievalMode
                : undefined;
          }
        } catch {
          citations = [];
        }
        return {
          id: d.id,
          role: data.role,
          content: String(data.content || ''),
          citations,
          sourceClaims,
          aiInterpretation,
          retrievedPassagesCount,
          retrievalMode,
          insufficientEvidence: Boolean(data.insufficientEvidence),
          createdAt: tsToIso(data.createdAt),
        } as ChatMessage;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const reports: StructuredReport[] = reportsSnap.docs
      .map((d) => JSON.parse(String(d.data().reportJson || '{}')) as StructuredReport)
      .sort((a, b) => (b.generatedAt || '').localeCompare(a.generatedAt || ''));

    return { documents, timelineEvents, contradictions, activities, chatMessages, reports };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, docsPath);
  }
}

export async function persistDocumentAndEvents(
  uid: string,
  docItem: EvidenceDocument,
  events: TimelineEvent[]
) {
  const path = `documents/${docItem.id}`;
  try {
    const batch = writeBatch(db);
    const docRef = doc(db, 'documents', docItem.id);
    batch.set(docRef, {
      ownerId: uid,
      evidenceId: docItem.evidenceId.slice(0, 64),
      filename: docItem.filename.slice(0, 255),
      fileType: docItem.fileType,
      sizeBytes: Math.round(docItem.sizeBytes),
      sourceLabel: docItem.sourceLabel.slice(0, 160),
      caseName: docItem.caseName.slice(0, 120),
      isDemo: docItem.isDemo,
      status: docItem.status,
      pageCount: Math.max(1, Math.round(docItem.pageCount)),
      extractedText: docItem.extractedText.slice(0, 250000),
      summary: docItem.summary.slice(0, 12000),
      entitiesJson: JSON.stringify(docItem.entities).slice(0, 40000),
      factsJson: serializeFactsPayload(docItem),
      interpretationsJson: JSON.stringify(docItem.interpretations).slice(0, 40000),
      imagePreviewUrl: (docItem.imagePreviewUrl || '').slice(0, 120000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const ev of events) {
      const evRef = doc(db, 'timelineEvents', ev.id);
      const evPayload: Record<string, unknown> = {
        ownerId: uid,
        documentId: docItem.id,
        evidenceId: ev.evidenceId.slice(0, 64),
        sourceFilename: ev.sourceFilename.slice(0, 255),
        pageRef: ev.pageRef.slice(0, 64),
        dateRaw: ev.dateRaw.slice(0, 120),
        isoSortKey: ev.isoSortKey.slice(0, 64),
        dateCertainty: ev.dateCertainty,
        title: ev.title.slice(0, 240),
        description: ev.description.slice(0, 2000),
        claimQuote: ev.claimQuote.slice(0, 2000),
        isDemo: ev.isDemo,
        createdAt: serverTimestamp(),
      };
      if (ev.time) evPayload.time = ev.time.slice(0, 64);
      if (ev.location) evPayload.location = ev.location.slice(0, 200);
      if (ev.category) evPayload.category = ev.category;
      if (ev.claimType) evPayload.claimType = ev.claimType;
      batch.set(evRef, evPayload);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDocumentIntelligence(docItem: EvidenceDocument) {
  const path = `documents/${docItem.id}`;
  try {
    await updateDoc(doc(db, 'documents', docItem.id), {
      summary: docItem.summary.slice(0, 12000),
      entitiesJson: JSON.stringify(docItem.entities).slice(0, 40000),
      factsJson: serializeFactsPayload(docItem),
      interpretationsJson: JSON.stringify(docItem.interpretations).slice(0, 40000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistContradictionsBatch(uid: string, items: ContradictionFinding[]) {
  const path = 'contradictions';
  try {
    const batch = writeBatch(db);
    for (const c of items) {
      const normalizedClaims = (c.claims && c.claims.length > 0
        ? c.claims
        : [
            {
              evidenceId: '',
              sourceFilename: c.claimASource,
              pageRef: c.claimAPage,
              originalStatement: c.claimAText,
              extractedValue: '',
            },
            {
              evidenceId: '',
              sourceFilename: c.claimBSource,
              pageRef: c.claimBPage,
              originalStatement: c.claimBText,
              extractedValue: '',
            },
          ]
      )
        .slice(0, 12)
        .map((cl) => ({
          evidenceId: (cl.evidenceId || '').slice(0, 64),
          sourceFilename: (cl.sourceFilename || '').slice(0, 255),
          pageRef: (cl.pageRef || '').slice(0, 64),
          originalStatement: (cl.originalStatement || '').slice(0, 2000),
          extractedValue: (cl.extractedValue || '').slice(0, 240),
        }));

      const payload: Record<string, unknown> = {
        ownerId: uid,
        category: c.category,
        title: c.title.slice(0, 240),
        subjectEvent: (c.subjectEvent || '').slice(0, 240),
        claims: normalizedClaims,
        claimAText: c.claimAText.slice(0, 2000),
        claimASource: c.claimASource.slice(0, 255),
        claimAPage: c.claimAPage.slice(0, 64),
        claimBText: c.claimBText.slice(0, 2000),
        claimBSource: c.claimBSource.slice(0, 255),
        claimBPage: c.claimBPage.slice(0, 64),
        explanation: c.explanation.slice(0, 3000),
        requiresHumanVerification: c.requiresHumanVerification ?? true,
        verificationStatus: c.verificationStatus,
        humanNotes: (c.humanNotes || '').slice(0, 2000),
        isDemo: c.isDemo,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (c.findingId && /^[a-zA-Z0-9_-]{1,64}$/.test(c.findingId)) {
        payload.findingId = c.findingId;
      }
      if (c.inconsistencyType) {
        payload.inconsistencyType = c.inconsistencyType;
      }
      if (c.confidenceLevel) {
        payload.confidenceLevel = c.confidenceLevel;
      }

      batch.set(doc(db, 'contradictions', c.id), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateContradictionVerification(
  contradictionId: string,
  verificationStatus: VerificationStatus,
  humanNotes: string
) {
  const path = `contradictions/${contradictionId}`;
  try {
    await updateDoc(doc(db, 'contradictions', contradictionId), {
      verificationStatus,
      humanNotes: humanNotes.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistActivity(uid: string, entry: ActivityEntry) {
  const path = `activities/${entry.id}`;
  try {
    await setDoc(doc(db, 'activities', entry.id), {
      ownerId: uid,
      action: entry.action.slice(0, 120),
      detail: entry.detail.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistChatMessage(uid: string, msg: ChatMessage) {
  const path = `chatMessages/${msg.id}`;
  try {
    let serializedPayload = JSON.stringify({
      citations: msg.citations || [],
      sourceClaims: msg.sourceClaims || [],
      aiInterpretation: (msg.aiInterpretation || '').slice(0, 4000),
      retrievedPassagesCount: msg.retrievedPassagesCount,
      retrievalMode: msg.retrievalMode,
    });
    if (serializedPayload.length > 15900) {
      serializedPayload = JSON.stringify({
        citations: (msg.citations || []).slice(0, 12),
        sourceClaims: (msg.sourceClaims || []).slice(0, 10),
        aiInterpretation: (msg.aiInterpretation || '').slice(0, 2000),
        retrievedPassagesCount: msg.retrievedPassagesCount,
        retrievalMode: msg.retrievalMode,
      });
    }
    if (serializedPayload.length > 15900) {
      serializedPayload = JSON.stringify((msg.citations || []).slice(0, 8));
    }
    await setDoc(doc(db, 'chatMessages', msg.id), {
      ownerId: uid,
      role: msg.role,
      content: msg.content.slice(0, 16000),
      citationsJson: serializedPayload.slice(0, 16000),
      insufficientEvidence: msg.insufficientEvidence,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistReport(uid: string, report: StructuredReport) {
  const path = `reports/${report.id}`;
  try {
    await setDoc(doc(db, 'reports', report.id), {
      ownerId: uid,
      title: report.title.slice(0, 240),
      caseName: report.caseName.slice(0, 120),
      reportJson: JSON.stringify(report).slice(0, 120000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteEvidenceAndRelated(
  docId: string,
  relatedEventIds: string[]
) {
  const path = `documents/${docId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'documents', docId));
    for (const evId of relatedEventIds) {
      batch.delete(doc(db, 'timelineEvents', evId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteCollectionItems(collectionName: string, ids: string[]) {
  if (ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids) {
      batch.delete(doc(db, collectionName, id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionName);
  }
}

export async function deleteContradictionDoc(id: string) {
  try {
    await deleteDoc(doc(db, 'contradictions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `contradictions/${id}`);
  }
}

export async function replaceTimelineEventsBatch(
  uid: string,
  oldIds: string[],
  newEvents: TimelineEvent[]
) {
  const path = 'timelineEvents';
  try {
    if (oldIds.length > 0) {
      await deleteCollectionItems('timelineEvents', oldIds);
    }
    if (newEvents.length === 0) return;
    const batch = writeBatch(db);
    for (const ev of newEvents) {
      const evPayload: Record<string, unknown> = {
        ownerId: uid,
        documentId: ev.documentId,
        evidenceId: ev.evidenceId.slice(0, 64),
        sourceFilename: ev.sourceFilename.slice(0, 255),
        pageRef: ev.pageRef.slice(0, 64),
        dateRaw: ev.dateRaw.slice(0, 120),
        isoSortKey: ev.isoSortKey.slice(0, 64),
        dateCertainty: ev.dateCertainty,
        title: ev.title.slice(0, 240),
        description: ev.description.slice(0, 2000),
        claimQuote: ev.claimQuote.slice(0, 2000),
        isDemo: ev.isDemo,
        createdAt: serverTimestamp(),
      };
      if (ev.time) evPayload.time = ev.time.slice(0, 64);
      if (ev.location) evPayload.location = ev.location.slice(0, 200);
      if (ev.category) evPayload.category = ev.category;
      if (ev.claimType) evPayload.claimType = ev.claimType;
      batch.set(doc(db, 'timelineEvents', ev.id), evPayload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

