"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { AUTH_ENABLED, GUEST_USER_PROFILE } from "@/lib/authConfig";
import { sortClasses } from "@/lib/quizUtils";
import type { PublicDashboardData } from "@/lib/serverData";
import type { PreparationItem } from "@/components/dashboard/PreparationModal";

export type DashboardSubject = {
  id: string;
  name: string;
  examId: string;
  examDate: unknown;
  durationMinutes: number;
  preparation: PreparationItem[];
  classLevel: string;
};

export type AttemptSummary = {
  examId: string;
  score: number;
  total: number;
  timestamp?: unknown;
};

export type LeaderboardEntry = {
  id: string;
  name?: string;
  photoURL?: string;
  studentClass?: string;
  total_score?: number;
  hiddenFromLeaderboard?: boolean;
};

export type DashboardUserProfile = {
  uid?: string;
  name?: string;
  email?: string;
  photoURL?: string | null;
  studentClass?: string;
  total_score?: number;
  isAdmin?: boolean;
};

const BADGE_TIERS = [
  { min: 500, label: "চ্যাম্পিয়ন" },
  { min: 250, label: "মেধাবী" },
  { min: 50, label: "ভালো অগ্রগতি" },
  { min: 0, label: "যাত্রা শুরু" },
];

export function getBadgeProgress(score: number) {
  const currentIdx = BADGE_TIERS.findIndex((t) => score >= t.min);
  const current =
    BADGE_TIERS[currentIdx === -1 ? BADGE_TIERS.length - 1 : currentIdx];
  const next = currentIdx > 0 ? BADGE_TIERS[currentIdx - 1] : null;
  const progress = next
    ? Math.min(
        100,
        Math.max(0, Math.round(((score - current.min) / (next.min - current.min)) * 100))
      )
    : 100;
  return { current, next, progress };
}

export function getExamTimeMs(examDate: unknown): number {
  if (!examDate) return NaN;
  if (typeof examDate === "number") return examDate;
  if (typeof examDate === "object" && examDate !== null) {
    const maybe = examDate as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === "function") return maybe.toDate().getTime();
    if (typeof maybe.seconds === "number") return maybe.seconds * 1000;
  }
  return new Date(examDate as string).getTime();
}

export function formatCountdown(diffMs: number): string {
  const safe = Math.max(0, diffMs);
  const days = Math.floor(safe / (1000 * 60 * 60 * 24));
  const hours = Math.floor((safe % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((safe % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((safe % (1000 * 60)) / 1000);
  if (days > 0) return `${days}দি ${hours}ঘ ${minutes}মি`;
  if (hours > 0) return `${hours}ঘ ${minutes}মি ${seconds}সে`;
  return `${minutes}মি ${seconds}সে`;
}

export function formatExamDate(examDate: unknown): string {
  const t = getExamTimeMs(examDate);
  if (!examDate || Number.isNaN(t)) return "";
  return new Date(t).toLocaleString("bn-BD", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });
}

export function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "শুভ সকাল";
  if (h >= 12 && h < 16) return "শুভ দুপুর";
  if (h >= 16 && h < 19) return "শুভ অপরাহ্ন";
  return "শুভ সন্ধ্যা";
}

const subscribeTheme = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener("quiz-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("quiz-theme-change", callback);
  };
};

const getThemeSnapshot = (): "light" | "dark" =>
  localStorage.getItem("theme") === "dark" ? "dark" : "light";

const getServerThemeSnapshot = (): "light" | "dark" => "light";

export function useDashboardData(initialData?: PublicDashboardData) {
  const router = useRouter();

  const initialSubjects: DashboardSubject[] = useMemo(
    () =>
      (initialData?.subjects || []).map((s) => ({
        id: s.id,
        name: s.name,
        examId: s.examId,
        examDate: s.examDateMs,
        durationMinutes: s.durationMinutes || 30,
        preparation: s.preparation || [],
        classLevel: s.classLevel,
      })),
    [initialData?.subjects]
  );

  const initialClasses = useMemo(
    () => sortClasses(Array.from(new Set(initialSubjects.map((s) => s.classLevel)))),
    [initialSubjects]
  );

  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    window.dispatchEvent(new Event("quiz-theme-change"));
  }, [theme]);

  const [user, setUser] = useState<{ uid?: string; email?: string | null } | null>(
    !AUTH_ENABLED ? GUEST_USER_PROFILE : null
  );
  const [userData, setUserData] = useState<DashboardUserProfile | null>(
    !AUTH_ENABLED ? GUEST_USER_PROFILE : null
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(
    initialData?.leaderboard || []
  );
  const [subjects, setSubjects] = useState<DashboardSubject[]>(initialSubjects);
  const [attemptsList, setAttemptsList] = useState<AttemptSummary[]>([]);
  const [notice, setNotice] = useState<string | null>(initialData?.notice ?? null);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(AUTH_ENABLED);
  const [error, setError] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(
    !AUTH_ENABLED ? initialClasses[0] || null : null
  );
  const [now, setNow] = useState<number>(initialData?.fetchedAt || 0);
  const [greeting, setGreeting] = useState<string>("স্বাগতম");

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setNow(Date.now());
      setGreeting(getGreeting());
    });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, []);

  const fetchData = useCallback(
    async (currentUser: { uid?: string; email?: string | null } | null) => {
      const isGuest = !currentUser?.uid || currentUser.uid === "guest";
      try {
        let currentUserData: DashboardUserProfile | null = null;

        if (!isGuest && currentUser?.uid) {
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data() as DashboardUserProfile;
            currentUserData = data;
            setUserData(data);
          }
        } else {
          currentUserData = GUEST_USER_PROFILE;
          setUserData(GUEST_USER_PROFILE);
        }

        const [lbSnap, subjSnap, myAttemptsSnap, noticeSnap] = await Promise.all([
          getDocs(
            query(collection(db, "users"), orderBy("total_score", "desc"), limit(25))
          ),
          getDocs(query(collection(db, "subjects"), orderBy("examDate", "asc"))),
          !isGuest && currentUser?.uid
            ? getDocs(
                query(
                  collection(db, "user_attempts"),
                  where("uid", "==", currentUser.uid)
                )
              )
            : Promise.resolve({ docs: [] }),
          getDoc(doc(db, "settings", "notice")),
        ]);
        setError(null);

        const allUsers: LeaderboardEntry[] = lbSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LeaderboardEntry, "id">),
        }));
        const board = allUsers.filter((u) => !u.hiddenFromLeaderboard).slice(0, 20);
        setLeaderboard(board);

        const rankIdx = !isGuest
          ? board.findIndex((b) => b.id === currentUser?.uid)
          : -1;
        setMyRank(rankIdx >= 0 ? rankIdx + 1 : null);

        const subjList: DashboardSubject[] = subjSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            name: (typeof data.name === "string" && data.name) || "নামহীন বিষয়",
            examId: (typeof data.examId === "string" && data.examId) || d.id,
            examDate: data.examDate,
            durationMinutes:
              typeof data.durationMinutes === "number" && data.durationMinutes > 0
                ? data.durationMinutes
                : 30,
            preparation: Array.isArray(data.preparation)
              ? (data.preparation as PreparationItem[])
              : [],
            classLevel: String(data.class ?? data.classLevel ?? "অন্যান্য").trim(),
          };
        });
        setSubjects(subjList);

        setSelectedClass((prev) => {
          const canBrowseAll =
            Boolean(currentUserData?.isAdmin) || (!AUTH_ENABLED && isGuest);
          if (!canBrowseAll) return currentUserData?.studentClass || null;
          if (prev && subjList.some((s) => s.classLevel === prev)) return prev;
          const uniqueClasses = sortClasses(
            Array.from(new Set(subjList.map((s) => s.classLevel)))
          );
          return uniqueClasses[0] || null;
        });

        const myAttempts: AttemptSummary[] = myAttemptsSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            examId: String(data.examId ?? ""),
            score: typeof data.score === "number" ? data.score : 0,
            total: typeof data.total === "number" ? data.total : 0,
            timestamp: data.timestamp,
          };
        });
        setAttemptsList(myAttempts);

        if (noticeSnap.exists()) {
          const n = noticeSnap.data() as { text?: string };
          setNotice(n?.text?.trim() ? n.text : null);
        }
      } catch (err) {
        console.error("Dashboard data fetch error:", err);
        setError("তথ্য লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।");
      }
    },
    []
  );

  useEffect(() => {
    if (!AUTH_ENABLED) {
      let active = true;
      const timer = setTimeout(() => {
        fetchData(GUEST_USER_PROFILE).finally(() => {
          if (active) setLoading(false);
        });
      }, 0);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser?.uid) {
        setUser({ uid: currentUser.uid, email: currentUser.email });
        await fetchData({ uid: currentUser.uid, email: currentUser.email });
      } else {
        router.push("/");
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [fetchData, router]);

  const handleUpdateProfile = useCallback(
    async (payload: {
      name: string;
      studentClass?: string;
      photoURL?: string | null;
    }) => {
      if (!user) return { ok: false, message: "ব্যবহারকারী পাওয়া যায়নি।" };
      if (!AUTH_ENABLED || user.uid === "guest") {
        setUserData((prev) => ({
          ...prev,
          name: payload.name,
          ...(payload.studentClass ? { studentClass: payload.studentClass } : {}),
          ...(payload.photoURL ? { photoURL: payload.photoURL } : {}),
        }));
        return { ok: true };
      }
      if (!userData?.isAdmin && !payload.studentClass) {
        return { ok: false, message: "দয়া করে আপনার ক্লাস নির্বাচন করুন!" };
      }
      try {
        const updatePayload: Record<string, string> = { name: payload.name };
        if (payload.studentClass) updatePayload.studentClass = payload.studentClass;
        if (payload.photoURL) updatePayload.photoURL = payload.photoURL;
        await updateDoc(doc(db, "users", user.uid as string), updatePayload);
        await fetchData(user);
        return { ok: true };
      } catch {
        return { ok: false, message: "আপডেট ব্যর্থ হয়েছে।" };
      }
    },
    [fetchData, user, userData?.isAdmin]
  );

  const handleLogout = useCallback(async () => {
    await signOut(auth);
    router.push("/");
  }, [router]);

  const attemptedExamIds = useMemo(
    () => new Set(attemptsList.map((a) => a.examId)),
    [attemptsList]
  );

  const attemptByExamId = useMemo(() => {
    const map: Record<string, AttemptSummary> = {};
    for (const a of attemptsList) map[a.examId] = a;
    return map;
  }, [attemptsList]);

  const subjectNameByExamId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of subjects) map[s.examId] = s.name;
    return map;
  }, [subjects]);

  const totalAttempts = attemptsList.length;
  const totalQuestionsSum = useMemo(
    () => attemptsList.reduce((sum, a) => sum + (a.total || 0), 0),
    [attemptsList]
  );
  const totalScore = userData?.total_score || 0;
  const accuracyRate =
    totalQuestionsSum > 0 ? Math.round((totalScore / totalQuestionsSum) * 100) : 0;

  const isAdminUser = Boolean(userData?.isAdmin);
  const canBrowseAllClasses =
    isAdminUser || (!AUTH_ENABLED && (!user?.uid || user.uid === "guest"));
  const effectiveSubjects = useMemo(
    () =>
      canBrowseAllClasses
        ? subjects
        : subjects.filter((s) => s.classLevel === userData?.studentClass),
    [canBrowseAllClasses, subjects, userData?.studentClass]
  );

  const sortedClasses = useMemo(
    () => sortClasses(Array.from(new Set(effectiveSubjects.map((s) => s.classLevel)))),
    [effectiveSubjects]
  );

  const classSubjects = useMemo(
    () =>
      selectedClass
        ? effectiveSubjects.filter((s) => s.classLevel === selectedClass)
        : effectiveSubjects,
    [effectiveSubjects, selectedClass]
  );

  const recentAttempts = useMemo(() => {
    return [...attemptsList]
      .sort((a, b) => {
        const ta = getExamTimeMs(a.timestamp) || 0;
        const tb = getExamTimeMs(b.timestamp) || 0;
        return tb - ta;
      })
      .slice(0, 5);
  }, [attemptsList]);

  return {
    user,
    userData,
    leaderboard,
    subjects,
    effectiveSubjects,
    classSubjects,
    sortedClasses,
    selectedClass,
    setSelectedClass,
    attemptsList,
    recentAttempts,
    attemptedExamIds,
    attemptByExamId,
    subjectNameByExamId,
    totalAttempts,
    totalQuestionsSum,
    totalScore,
    accuracyRate,
    myRank,
    notice,
    loading,
    error,
    theme,
    toggleTheme,
    now,
    greeting,
    isAdminUser,
    canBrowseAllClasses,
    refresh: () => fetchData(user),
    handleUpdateProfile,
    handleLogout,
  };
}
