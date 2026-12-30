import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import type { PreparationItem } from "@/components/dashboard/PreparationModal";

export type PublicSubject = {
  id: string;
  name: string;
  examId: string;
  /** Serialized epoch milliseconds (or null if missing/invalid). */
  examDateMs: number | null;
  durationMinutes: number;
  preparation: PreparationItem[];
  classLevel: string;
};

export type PublicLeaderboardEntry = {
  id: string;
  name: string;
  photoURL?: string;
  studentClass?: string;
  total_score: number;
};

export type PublicDashboardData = {
  subjects: PublicSubject[];
  leaderboard: PublicLeaderboardEntry[];
  notice: string | null;
  /** Epoch ms when the server fetched this snapshot (prevents SSR/CSR hydration mismatch). */
  fetchedAt: number;
};

export type PublicProfileAttempt = {
  id: string;
  examId: string;
  score: number | null;
  total: number;
  timestampMs: number;
};

export type PublicProfileData = {
  profile: {
    id: string;
    name: string;
    photoURL: string | null;
    studentClass: string | null;
    total_score: number;
  };
  rank: number | null;
  attempts: PublicProfileAttempt[];
  subjectNames: Record<string, string>;
  totalQuestionsSum: number;
};

function toMillis(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof value === "object") {
    const maybe = value as { toMillis?: () => number; toDate?: () => Date; seconds?: number };
    if (typeof maybe.toMillis === "function") return maybe.toMillis();
    if (typeof maybe.toDate === "function") return maybe.toDate().getTime();
    if (typeof maybe.seconds === "number") return maybe.seconds * 1000;
  }
  return null;
}

function sanitizePreparation(raw: unknown): PreparationItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { question: unknown; answer: unknown } =>
        Boolean(item) && typeof item === "object"
    )
    .map((item) => ({
      question: String(item.question ?? ""),
      answer: String(item.answer ?? ""),
    }))
    .filter((item) => item.question.trim().length > 0 || item.answer.trim().length > 0);
}

/**
 * Fetches strictly public, JSON-serializable dashboard data on the server.
 * Never returns quiz answers (`questions`), emails, admin flags, or hidden users.
 */
export async function getPublicDashboardData(): Promise<PublicDashboardData> {
  const fetchedAt = Date.now();
  try {
    const [lbSnap, subjSnap, noticeSnap] = await Promise.all([
      getDocs(
        query(collection(db, "users"), orderBy("total_score", "desc"), limit(25))
      ),
      getDocs(query(collection(db, "subjects"), orderBy("examDate", "asc"))),
      getDoc(doc(db, "settings", "notice")),
    ]);

    const leaderboard: PublicLeaderboardEntry[] = lbSnap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        if (data.hiddenFromLeaderboard) return null;
        const entry: PublicLeaderboardEntry = {
          id: d.id,
          name: typeof data.name === "string" && data.name.trim() ? data.name : "শিক্ষার্থী",
          total_score: typeof data.total_score === "number" ? data.total_score : 0,
        };
        if (typeof data.photoURL === "string" && data.photoURL) {
          entry.photoURL = data.photoURL;
        }
        if (typeof data.studentClass === "string" && data.studentClass) {
          entry.studentClass = data.studentClass;
        }
        return entry;
      })
      .filter((u): u is PublicLeaderboardEntry => u !== null)
      .slice(0, 20);

    const subjects: PublicSubject[] = subjSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawClass = data.class ?? data.classLevel ?? "অন্যান্য";
      return {
        id: d.id,
        name: typeof data.name === "string" && data.name.trim() ? data.name : "নামহীন বিষয়",
        examId: typeof data.examId === "string" && data.examId ? data.examId : d.id,
        examDateMs: toMillis(data.examDate),
        durationMinutes:
          typeof data.durationMinutes === "number" && data.durationMinutes > 0
            ? data.durationMinutes
            : 30,
        preparation: sanitizePreparation(data.preparation),
        classLevel: String(rawClass).trim() || "অন্যান্য",
      };
    });

    const noticeData = noticeSnap.exists()
      ? (noticeSnap.data() as Record<string, unknown>)
      : null;
    const notice =
      noticeData && typeof noticeData.text === "string" && noticeData.text.trim()
        ? noticeData.text
        : null;

    return { subjects, leaderboard, notice, fetchedAt };
  } catch (error) {
    console.error("Failed to fetch public dashboard data on server:", error);
    return { subjects: [], leaderboard: [], notice: null, fetchedAt };
  }
}

/**
 * Fetches strictly public, JSON-serializable profile data for `/profile/[uid]`.
 * Returns `null` if the user does not exist or is hidden from the leaderboard.
 */
export async function getPublicProfileData(
  uid: string
): Promise<PublicProfileData | null> {
  if (!uid) return null;
  try {
    const userDoc = await getDoc(doc(db, "users", uid));
    if (!userDoc.exists()) return null;

    const data = userDoc.data() as Record<string, unknown>;
    if (data.hiddenFromLeaderboard) return null;

    const [lbSnap, attemptsSnap, subjSnap] = await Promise.all([
      getDocs(
        query(collection(db, "users"), orderBy("total_score", "desc"), limit(100))
      ),
      getDocs(query(collection(db, "user_attempts"), where("uid", "==", uid))),
      getDocs(collection(db, "subjects")),
    ]);

    const board = lbSnap.docs
      .filter((d) => !(d.data() as Record<string, unknown>).hiddenFromLeaderboard)
      .map((d) => d.id);
    const rankIdx = board.indexOf(uid);
    const rank = rankIdx >= 0 ? rankIdx + 1 : null;

    const attempts: PublicProfileAttempt[] = attemptsSnap.docs.map((d) => {
      const a = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        examId: typeof a.examId === "string" ? a.examId : "",
        score: typeof a.score === "number" ? a.score : null,
        total: typeof a.total === "number" ? a.total : 0,
        timestampMs: toMillis(a.createdAt) ?? toMillis(a.timestamp) ?? 0,
      };
    });

    const totalQuestionsSum = attempts.reduce((sum, a) => sum + a.total, 0);

    const subjectNames: Record<string, string> = {};
    subjSnap.docs.forEach((d) => {
      const s = d.data() as Record<string, unknown>;
      const key = typeof s.examId === "string" && s.examId ? s.examId : d.id;
      subjectNames[key] =
        typeof s.name === "string" && s.name.trim() ? s.name : "নামহীন বিষয়";
    });

    return {
      profile: {
        id: userDoc.id,
        name:
          typeof data.name === "string" && data.name.trim()
            ? data.name
            : "অজানা শিক্ষার্থী",
        photoURL: typeof data.photoURL === "string" && data.photoURL ? data.photoURL : null,
        studentClass:
          typeof data.studentClass === "string" && data.studentClass
            ? data.studentClass
            : null,
        total_score: typeof data.total_score === "number" ? data.total_score : 0,
      },
      rank,
      attempts,
      subjectNames,
      totalQuestionsSum,
    };
  } catch (error) {
    console.error("Failed to fetch public profile data on server:", error);
    return null;
  }
}
