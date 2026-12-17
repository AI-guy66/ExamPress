import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import type {
  AssessmentSection,
  AssessmentType,
  GeneratedAssessment,
} from "../types/assessment";

export function sanitizeAssessmentId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  if (cleaned.length >= 3) {
    return cleaned;
  }
  return `asm_${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function buildEditablePayload(paper: GeneratedAssessment) {
  const safeDuration = Math.min(
    600,
    Math.max(5, Math.round(Number(paper.durationMinutes) || 60))
  );
  const safeMarks = Math.min(
    1000,
    Math.max(1, Math.round(Number(paper.totalMarks) || 30))
  );
  const safeType: AssessmentType =
    paper.assessmentType === "Exam" || paper.assessmentType === "Quiz"
      ? paper.assessmentType
      : "CAT";

  const safeSections: AssessmentSection[] = (paper.sections || [])
    .slice(0, 15)
    .map((sec) => stripUndefinedDeep(sec));

  return {
    assessmentType: safeType,
    title: (paper.title || paper.courseTitle || "Untitled Assessment").slice(
      0,
      300
    ),
    institutionName: (paper.institutionName || "").slice(0, 200),
    departmentName: (paper.departmentName || "").slice(0, 200),
    courseCode: (paper.courseCode || "").slice(0, 60),
    courseTitle: (paper.courseTitle || "Course Assessment").slice(0, 250),
    academicTerm: (paper.academicTerm || "").slice(0, 120),
    durationMinutes: safeDuration,
    totalMarks: safeMarks,
    instructions: (paper.instructions || []).slice(0, 25).map((s) => String(s)),
    sourceSummary: (paper.sourceSummary || "").slice(0, 4000),
    topicsCovered: (paper.topicsCovered || [])
      .slice(0, 50)
      .map((s) => String(s)),
    sourceFileNames: (paper.sourceFileNames || [])
      .slice(0, 30)
      .map((s) => String(s)),
    sections: safeSections,
    paperCreatedAt: (paper.createdAt || new Date().toISOString()).slice(0, 60),
  };
}

export function subscribeUserAssessments(
  userId: string,
  onData: (papers: GeneratedAssessment[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, "assessments"),
    where("ownerId", "==", userId),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: GeneratedAssessment[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: String(data.id || docSnap.id),
          createdAt: String(data.paperCreatedAt || new Date().toISOString()),
          assessmentType: (data.assessmentType as AssessmentType) || "CAT",
          title: String(data.title || ""),
          institutionName: String(data.institutionName || ""),
          departmentName: String(data.departmentName || ""),
          courseCode: String(data.courseCode || ""),
          courseTitle: String(data.courseTitle || ""),
          academicTerm: String(data.academicTerm || ""),
          durationMinutes: Number(data.durationMinutes || 60),
          totalMarks: Number(data.totalMarks || 30),
          instructions: Array.isArray(data.instructions)
            ? (data.instructions as string[])
            : [],
          sourceSummary: String(data.sourceSummary || ""),
          topicsCovered: Array.isArray(data.topicsCovered)
            ? (data.topicsCovered as string[])
            : [],
          sourceFileNames: Array.isArray(data.sourceFileNames)
            ? (data.sourceFileNames as string[])
            : [],
          sections: Array.isArray(data.sections)
            ? (data.sections as AssessmentSection[])
            : [],
        };
      });

      items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onData(items);
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, "assessments");
      }
    }
  );
}

export async function saveAssessmentToFirestore(
  userId: string,
  paper: GeneratedAssessment
): Promise<GeneratedAssessment> {
  const safeId = sanitizeAssessmentId(paper.id);
  const path = `assessments/${safeId}`;
  const docRef = doc(db, "assessments", safeId);
  const editable = buildEditablePayload(paper);

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        ...editable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: safeId,
        ownerId: userId,
        ...editable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...paper,
      id: safeId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteAssessmentFromFirestore(
  assessmentId: string
): Promise<void> {
  const safeId = sanitizeAssessmentId(assessmentId);
  const path = `assessments/${safeId}`;
  try {
    await deleteDoc(doc(db, "assessments", safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
