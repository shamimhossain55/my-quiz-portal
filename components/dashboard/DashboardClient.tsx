"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  updateDoc,
  where,
} from "firebase/firestore";
import { useRouter } from "next/navigation";
import {
  CLASS_OPTIONS,
  getClassDisplayLabel,
  sortClasses,
} from "@/lib/quizUtils";
import {
  PreparationModal,
  type PreparationItem,
} from "@/components/dashboard/PreparationModal";
import { AUTH_ENABLED, GUEST_USER_PROFILE } from "@/lib/authConfig";
import type { PublicDashboardData } from "@/lib/serverData";

type Subject = {
  id: string;
  name: string;
  examId: string;
  examDate: any;
  durationMinutes?: number;
  preparation?: PreparationItem[];
  classLevel: string;
};

type AttemptSummary = {
  examId: string;
  score: number;
  total: number;
  timestamp?: any;
};

// Score-based badge tiers matching profile/[uid]/page.tsx
const BADGE_TIERS = [
  { min: 500, label: "🏆 চ্যাম্পিয়ন", bar: "from-amber-400 to-orange-500" },
  { min: 250, label: "⭐ মেধাবী", bar: "from-blue-400 to-indigo-500" },
  { min: 50, label: "✅ ভালো অগ্রগতি", bar: "from-emerald-400 to-teal-500" },
  { min: 0, label: "📚 যাত্রা শুরু", bar: "from-slate-400 to-slate-500" },
];

function getNextBadgeInfo(score: number) {
  const currentIdx = BADGE_TIERS.findIndex((t) => score >= t.min);
  const current = BADGE_TIERS[currentIdx === -1 ? BADGE_TIERS.length - 1 : currentIdx];
  const next = currentIdx > 0 ? BADGE_TIERS[currentIdx - 1] : null;
  const progress = next
    ? Math.min(100, Math.round(((score - current.min) / (next.min - current.min)) * 100))
    : 100;
  return { current, next, progress };
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "সুপ্রভাত";
  if (h >= 12 && h < 16) return "শুভ দুপুর";
  if (h >= 16 && h < 19) return "শুভ অপরাহ্ন";
  return "শুভ সন্ধ্যা";
}

const DAILY_TIPS = [
  "প্রতিদিন অল্প অল্প অনুশীলন পরীক্ষার আগে চাপ অনেক কমিয়ে দেয়।",
  "ভুল উত্তরগুলো একবার দেখে নিলেই পরেরবার আর ভুল হবে না।",
  "ফ্ল্যাশকার্ড মোডে আগে নিজে উত্তর ভাবো, তারপর উত্তর দেখো।",
  "পরীক্ষা শুরুর ১০ মিনিট আগে প্রস্তুতি রিভিশন নিলে মনোযোগ বাড়ে।",
];

export default function DashboardClient({
  initialData,
}: {
  initialData: PublicDashboardData;
}) {
  const initialSubjects: Subject[] = initialData.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    examId: s.examId,
    examDate: s.examDateMs,
    durationMinutes: s.durationMinutes,
    preparation: s.preparation,
    classLevel: s.classLevel,
  }));
  const initialClasses = sortClasses(
    Array.from(new Set(initialSubjects.map((s) => s.classLevel)))
  );

  const [user, setUser] = useState<any>(!AUTH_ENABLED ? GUEST_USER_PROFILE : null);
  const [userData, setUserData] = useState<any>(
    !AUTH_ENABLED ? GUEST_USER_PROFILE : null
  );
  const [leaderboard, setLeaderboard] = useState<any[]>(initialData.leaderboard);
  const [subjects, setSubjects] = useState<Subject[]>(initialSubjects);
  const [attemptsList, setAttemptsList] = useState<AttemptSummary[]>([]);
  const [attemptedExamIds, setAttemptedExamIds] = useState<Set<string>>(new Set());
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [totalQuestionsSum, setTotalQuestionsSum] = useState(0);
  const [loading, setLoading] = useState(AUTH_ENABLED);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState(
    !AUTH_ENABLED ? GUEST_USER_PROFILE.name : ""
  );
  const [newStudentClass, setNewStudentClass] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [notice, setNotice] = useState<string | null>(initialData.notice);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [now, setNow] = useState<number>(initialData.fetchedAt);
  const [greeting, setGreeting] = useState<string>("স্বাগতম");
  const [preparationSubject, setPreparationSubject] = useState<Subject | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(
    !AUTH_ENABLED ? initialClasses[0] || null : null
  );
  const [examSearch, setExamSearch] = useState("");
  const [examStatusFilter, setExamStatusFilter] = useState<
    "all" | "live" | "upcoming" | "done"
  >("all");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const router = useRouter();

  // Theme init
  useEffect(() => {
    const saved =
      typeof window !== "undefined" ? localStorage.getItem("theme") : null;
    const initial = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("theme", next);
  };

  // Live countdown ticker & client greeting (avoids SSR/CSR hydration mismatch)
  useEffect(() => {
    setNow(Date.now());
    setGreeting(getGreeting());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (diffMs: number) => {
    const safe = Math.max(0, diffMs);
    const days = Math.floor(safe / (1000 * 60 * 60 * 24));
    const hours = Math.floor((safe % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((safe % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((safe % (1000 * 60)) / 1000);
    if (days > 0) return `${days}দি ${hours}ঘ ${minutes}মি`;
    if (hours > 0) return `${hours}ঘ ${minutes}মি ${seconds}সে`;
    return `${minutes}মি ${seconds}সে`;
  };

  const getExamTime = (examDate: any) =>
    examDate?.toDate ? examDate.toDate().getTime() : new Date(examDate).getTime();

  const formatExamDate = (examDate: any) => {
    const t = getExamTime(examDate);
    if (!examDate || isNaN(t)) return "";
    return new Date(t).toLocaleString("bn-BD", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Dhaka",
    });
  };

  const fetchData = async (currentUser: any) => {
    const isGuest = !currentUser?.uid || currentUser.uid === "guest";
    try {
      let currentUserData: any = null;
      if (!isGuest) {
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          currentUserData = data;
          setUserData(data);
          setNewName(data.name || "");
          setNewStudentClass(data.studentClass || "");
          setPhotoPreview(data.photoURL || null);
        }
      } else {
        currentUserData = GUEST_USER_PROFILE;
        setUserData(GUEST_USER_PROFILE);
        setNewName(GUEST_USER_PROFILE.name);
      }

      const [lbSnap, subjSnap, myAttemptsSnap, noticeSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, "users"),
            orderBy("total_score", "desc"),
            limit(25)
          )
        ),
        getDocs(query(collection(db, "subjects"), orderBy("examDate", "asc"))),
        !isGuest
          ? getDocs(
              query(
                collection(db, "user_attempts"),
                where("uid", "==", currentUser.uid)
              )
            )
          : Promise.resolve({ docs: [] as any[] }),
        getDoc(doc(db, "settings", "notice")),
      ]);

      const allUsers = lbSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      const board = allUsers
        .filter((u: any) => !u.hiddenFromLeaderboard)
        .slice(0, 20);
      setLeaderboard(board);
      const rankIdx = !isGuest
        ? board.findIndex((b: any) => b.id === currentUser.uid)
        : -1;
      setMyRank(rankIdx >= 0 ? rankIdx + 1 : null);

      const subjList: Subject[] = subjSnap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name || "নামহীন বিষয়",
          examId: data.examId || d.id,
          examDate: data.examDate,
          durationMinutes: data.durationMinutes || 30,
          preparation: Array.isArray(data.preparation) ? data.preparation : [],
          classLevel: (data.class || data.classLevel || "অন্যান্য")
            .toString()
            .trim(),
        };
      });
      setSubjects(subjList);

      setSelectedClass((prev) => {
        const isAdminUser = !!currentUserData?.isAdmin;
        if (!isAdminUser) return currentUserData?.studentClass || null;
        if (prev && subjList.some((s) => s.classLevel === prev)) return prev;
        const uniqueClasses = sortClasses(
          Array.from(new Set(subjList.map((s) => s.classLevel)))
        );
        return uniqueClasses[0] || null;
      });

      const myAttempts: AttemptSummary[] = myAttemptsSnap.docs.map((d) => {
        const data = d.data() as any;
        return {
          examId: data.examId,
          score: data.score || 0,
          total: data.total || 0,
          timestamp: data.timestamp,
        };
      });
      setAttemptsList(myAttempts);
      setAttemptedExamIds(new Set(myAttempts.map((a) => a.examId)));
      setTotalAttempts(myAttempts.length);
      setTotalQuestionsSum(
        myAttempts.reduce((sum, a) => sum + (a.total || 0), 0)
      );

      if (noticeSnap.exists()) {
        setNotice((noticeSnap as any).data()?.text || null);
      }
    } catch (error) {
      console.error("Data fetching error:", error);
    }
  };

  useEffect(() => {
    if (!AUTH_ENABLED) {
      setUser(GUEST_USER_PROFILE);
      fetchData(GUEST_USER_PROFILE).finally(() => setLoading(false));
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser?.uid) {
        setUser(currentUser);
        await fetchData(currentUser);
      } else {
        router.push("/");
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (
      AUTH_ENABLED &&
      !loading &&
      userData &&
      !userData.isAdmin &&
      !userData.studentClass
    ) {
      setIsModalOpen(true);
    }
  }, [loading, userData]);

  // Auto-close preparation modal once countdown expires
  useEffect(() => {
    if (!preparationSubject) return;
    const diff = getExamTime(preparationSubject.examDate) - now;
    if (diff <= 0) setPreparationSubject(null);
  }, [now, preparationSubject]);

  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_DIM = 512;
          let { width, height } = img;
          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas error"));
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        };
        img.onerror = () => reject(new Error("ছবি লোড হয়নি"));
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error("ফাইল পড়া যায়নি"));
      reader.readAsDataURL(file);
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("দয়া করে একটি ছবি ফাইল নির্বাচন করুন।");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      const compressed = await compressImage(file);
      setPhotoPreview(compressed);
    } catch {
      alert("ছবি প্রসেস করতে সমস্যা হয়েছে। অন্য একটি ছবি চেষ্টা করুন।");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!AUTH_ENABLED || user.uid === "guest") {
      setUserData((prev: any) => ({
        ...prev,
        name: newName,
        ...(newStudentClass ? { studentClass: newStudentClass } : {}),
        ...(photoPreview ? { photoURL: photoPreview } : {}),
      }));
      setIsModalOpen(false);
      return;
    }
    if (!userData?.isAdmin && !newStudentClass) {
      alert("দয়া করে আপনার ক্লাস নির্বাচন করুন!");
      return;
    }
    setIsUpdating(true);
    try {
      const payload: Record<string, any> = { name: newName };
      if (newStudentClass) payload.studentClass = newStudentClass;
      if (photoPreview) payload.photoURL = photoPreview;
      await updateDoc(doc(db, "users", user.uid), payload);
      await fetchData(user);
      setIsModalOpen(false);
    } catch {
      alert("আপডেট ব্যর্থ হয়েছে।");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/");
  };

  // Derived data (memoized)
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

  const recentAttempts = useMemo(() => {
    return [...attemptsList]
      .sort((a, b) => {
        const ta = a.timestamp?.toDate?.()?.getTime?.() || 0;
        const tb = b.timestamp?.toDate?.()?.getTime?.() || 0;
        return tb - ta;
      })
      .slice(0, 5);
  }, [attemptsList]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 dark:text-slate-400 font-bold text-sm">
            ড্যাশবোর্ড প্রস্তুত হচ্ছে...
          </p>
        </div>
      </div>
    );
  }

  const totalCorrect = userData?.total_score || 0;
  const avgScore =
    totalQuestionsSum > 0
      ? Math.round((totalCorrect / totalQuestionsSum) * 100)
      : 0;
  const { current: currentBadge, next: nextBadge, progress: badgeProgress } =
    getNextBadgeInfo(totalCorrect);

  const isAdminUser = !!userData?.isAdmin;
  const effectiveSubjects = isAdminUser
    ? subjects
    : subjects.filter((s) => s.classLevel === userData?.studentClass);

  const sortedClasses = sortClasses(
    Array.from(new Set(effectiveSubjects.map((s) => s.classLevel)))
  );

  // Counts for the currently selected class
  const classSubjects = effectiveSubjects.filter(
    (s) => s.classLevel === selectedClass
  );
  const liveCount = classSubjects.filter(
    (s) => getExamTime(s.examDate) - now <= 0 && !attemptedExamIds.has(s.examId)
  ).length;
  const upcomingCount = classSubjects.filter(
    (s) => getExamTime(s.examDate) - now > 0
  ).length;
  const doneCount = classSubjects.filter((s) =>
    attemptedExamIds.has(s.examId)
  ).length;

  // Smart "Focus / Next Up" card selection
  const nextLiveExam = classSubjects.find(
    (s) => getExamTime(s.examDate) - now <= 0 && !attemptedExamIds.has(s.examId)
  );
  const nextUpcomingExam = classSubjects.find(
    (s) => getExamTime(s.examDate) - now > 0
  );
  const dailyTip =
    DAILY_TIPS[new Date(initialData.fetchedAt).getUTCDate() % DAILY_TIPS.length];

  // Filtered exams
  const visibleSubjects = classSubjects.filter((s) => {
    if (
      examSearch.trim() &&
      !s.name.toLowerCase().includes(examSearch.trim().toLowerCase())
    ) {
      return false;
    }
    if (examStatusFilter !== "all") {
      const isLive = getExamTime(s.examDate) - now <= 0;
      const isDone = attemptedExamIds.has(s.examId);
      if (examStatusFilter === "live" && (!isLive || isDone)) return false;
      if (examStatusFilter === "upcoming" && isLive) return false;
      if (examStatusFilter === "done" && !isDone) return false;
    }
    return true;
  });

  const groupedBySubjectName = visibleSubjects.reduce(
    (acc: Record<string, Subject[]>, subject) => {
      if (!acc[subject.name]) acc[subject.name] = [];
      acc[subject.name].push(subject);
      return acc;
    },
    {}
  );
  const subjectNameGroups = Object.entries(groupedBySubjectName);

  const AvatarOrInitial = ({
    size = "w-14 h-14",
    textSize = "text-xl",
  }: {
    size?: string;
    textSize?: string;
  }) =>
    userData?.photoURL ? (
      <img
        src={userData.photoURL}
        alt="প্রোফাইল ছবি"
        className={`${size} rounded-full object-cover ring-2 ring-white dark:ring-slate-900 shadow-sm`}
      />
    ) : (
      <div
        className={`${size} rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center ${textSize} font-bold text-white ring-2 ring-white dark:ring-slate-900 shadow-sm`}
      >
        {userData?.name ? userData.name.charAt(0).toUpperCase() : "U"}
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-12 sm:pb-16 transition-colors duration-300">
      {/* Sticky Navbar */}
      <nav className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-sm shadow-sm">
              🎯
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 leading-none">
                কুইজ পোর্টাল
              </h1>
              <p className="text-[10px] text-slate-400 hidden sm:block mt-0.5">
                শিক্ষার্থী ড্যাশবোর্ড
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={toggleTheme}
              aria-label="থিম পরিবর্তন করুন"
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sm hover:scale-105 transition"
            >
              {theme === "dark" ? "🌙" : "☀️"}
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="প্রোফাইল"
            >
              <AvatarOrInitial size="w-7 h-7" textSize="text-xs" />
              <span className="hidden sm:block text-xs font-bold text-slate-700 dark:text-slate-200">
                প্রোফাইল
              </span>
            </button>
            {userData?.isAdmin && (
              <button
                onClick={() => router.push("/admin")}
                className="text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-2 rounded-xl transition shadow-sm"
              >
                🛡️ Admin
              </button>
            )}
            {AUTH_ENABLED ? (
              <button
                onClick={handleLogout}
                className="text-xs font-bold text-slate-500 dark:text-slate-400 px-2.5 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition"
              >
                লগআউট
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
                🌐 পাবলিক মোড
              </span>
            )}
          </div>
        </div>
      </nav>

      {/* Notice Banner */}
      {notice && (
        <div className="bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/60 px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex items-start gap-2.5">
            <span className="shrink-0 mt-0.5 w-5 h-5 rounded-full bg-amber-200/70 dark:bg-amber-900/70 flex items-center justify-center text-[10px]">
              📢
            </span>
            <p className="text-amber-800 dark:text-amber-300 text-xs leading-relaxed">
              <span className="font-bold">নোটিশ: </span>
              {notice}
            </p>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-3 sm:px-4 mt-5 sm:mt-7 space-y-5 sm:space-y-6">
        {/* ─── HERO PROFILE CARD ────────────────────────────────────────── */}
        <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm">
          <div className="pointer-events-none absolute -right-20 -top-20 w-72 h-72 rounded-full bg-emerald-400/15 dark:bg-emerald-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 w-52 h-52 rounded-full bg-teal-400/15 dark:bg-teal-500/10 blur-3xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: greeting + progress */}
            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-4">
                <AvatarOrInitial size="w-14 h-14 sm:w-16 sm:h-16" textSize="text-2xl" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2
                      className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-800 dark:text-white truncate"
                      suppressHydrationWarning
                    >
                      {greeting}, {userData?.name?.split(" ")[0] || "শিক্ষার্থী"}! 👋
                    </h2>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
                      {currentBadge.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    {userData?.studentClass && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        🎓 ক্লাস {getClassDisplayLabel(userData.studentClass)}
                      </span>
                    )}
                    <span className="text-xs text-slate-400 truncate">
                      {user?.email}
                    </span>
                  </div>
                </div>
              </div>

              {/* Next badge progress bar */}
              <div className="max-w-md bg-slate-50/90 dark:bg-slate-800/50 rounded-2xl px-4 py-2.5 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                  <span className="text-slate-600 dark:text-slate-300">
                    {nextBadge
                      ? `পরবর্তী লক্ষ্য: ${nextBadge.label}`
                      : "🎉 সর্বোচ্চ ব্যাজ অর্জিত!"}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                    {nextBadge
                      ? `আর ${Math.max(nextBadge.min - totalCorrect, 0)} pts`
                      : `${totalCorrect} pts`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${currentBadge.bar} transition-all duration-500`}
                    style={{ width: `${badgeProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right: 4 crisp stat tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:w-[400px] gap-2.5">
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 rounded-2xl p-3 text-center">
                <p className="text-xl sm:text-2xl font-extrabold font-mono text-slate-800 dark:text-white">
                  {totalCorrect}
                </p>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                  ⭐ মোট স্কোর
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 rounded-2xl p-3 text-center">
                <p className="text-xl sm:text-2xl font-extrabold font-mono text-slate-800 dark:text-white">
                  {totalAttempts}
                </p>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                  📝 পরীক্ষা
                </p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-400/10 border border-emerald-100 dark:border-emerald-900 rounded-2xl p-3 text-center">
                <p className="text-xl sm:text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                  {avgScore}%
                </p>
                <p className="text-[11px] font-bold text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
                  🎯 সঠিক হার
                </p>
              </div>
              <div className="bg-gradient-to-br from-amber-400 to-orange-500 border border-amber-300 dark:border-amber-700 rounded-2xl p-3 text-center shadow-sm">
                <p className="text-xl sm:text-2xl font-extrabold font-mono text-white drop-shadow">
                  #{myRank || "—"}
                </p>
                <p className="text-[11px] font-bold text-amber-50 mt-0.5">
                  🏅 র‍্যাঙ্ক
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ─── SMART FOCUS CARD (আজকের ফোকাস) ───────────────────────────── */}
        {(nextLiveExam || nextUpcomingExam || classSubjects.length > 0) && (
          <section>
            {nextLiveExam ? (
              <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-rose-600 via-rose-500 to-orange-500 text-white p-5 shadow-md shadow-rose-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    এখন লাইভ — আজকের ফোকাস
                  </span>
                  <h3 className="text-lg sm:text-xl font-extrabold">
                    {nextLiveExam.name}
                  </h3>
                  <p className="text-xs text-white/90">
                    ⏳ সময়কাল: {nextLiveExam.durationMinutes || 30} মিনিট · এখনো অংশ নেননি
                  </p>
                </div>
                <button
                  onClick={() =>
                    router.push(`/quiz?subject=${nextLiveExam.examId}`)
                  }
                  className="shrink-0 px-6 py-3 rounded-xl bg-white text-rose-600 font-extrabold text-sm hover:bg-rose-50 transition active:scale-95 shadow-sm"
                >
                  এখনই পরীক্ষা দিন →
                </button>
              </div>
            ) : nextUpcomingExam ? (
              <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white p-5 shadow-md shadow-emerald-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur">
                    🕒 পরবর্তী পরীক্ষা
                  </span>
                  <h3 className="text-lg sm:text-xl font-extrabold">
                    {nextUpcomingExam.name}
                  </h3>
                  <p className="text-xs text-emerald-50 flex items-center gap-2 flex-wrap">
                    <span>
                      শুরু হতে বাকি:{" "}
                      <strong className="font-mono">
                        {formatCountdown(
                          getExamTime(nextUpcomingExam.examDate) - now
                        )}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>⏳ {nextUpcomingExam.durationMinutes || 30} মিনিট</span>
                  </p>
                </div>
                {nextUpcomingExam.preparation &&
                nextUpcomingExam.preparation.length > 0 ? (
                  <button
                    onClick={() => setPreparationSubject(nextUpcomingExam)}
                    className="shrink-0 px-5 py-3 rounded-xl bg-white text-emerald-700 font-extrabold text-sm hover:bg-emerald-50 transition active:scale-95 shadow-sm"
                  >
                    🃏 ফ্ল্যাশকার্ড প্রস্তুতি ({nextUpcomingExam.preparation.length})
                  </button>
                ) : (
                  <span className="shrink-0 px-4 py-2 rounded-xl bg-white/15 text-xs font-bold">
                    📅 {formatExamDate(nextUpcomingExam.examDate)}
                  </span>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-indigo-950/30 dark:via-slate-900 dark:to-emerald-950/20 border border-indigo-100 dark:border-slate-800 px-5 py-3.5 flex items-center gap-3">
                <span className="text-2xl shrink-0">💡</span>
                <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    আজকের টিপস:
                  </strong>{" "}
                  {dailyTip}
                </p>
              </div>
            )}
          </section>
        )}

        {/* ─── MAIN 2-COLUMN WORKSPACE ──────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* LEFT: Exams (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xl">📖</span>
                <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-lg tracking-tight">
                  পরীক্ষাসমূহ
                </h3>
              </div>

              {effectiveSubjects.length > 0 && (
                <div className="relative w-full sm:w-52">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                    🔍
                  </span>
                  <input
                    value={examSearch}
                    onChange={(e) => setExamSearch(e.target.value)}
                    placeholder="বিষয় খুঁজুন..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-emerald-500 shadow-sm"
                  />
                </div>
              )}
            </div>

            {/* Admin Class Tabs */}
            {isAdminUser && sortedClasses.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {sortedClasses.map((cls) => (
                  <button
                    key={cls}
                    onClick={() => setSelectedClass(cls)}
                    className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                      selectedClass === cls
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-300"
                    }`}
                  >
                    {cls === "অন্যান্য"
                      ? cls
                      : `ক্লাস ${getClassDisplayLabel(cls)}`}
                  </button>
                ))}
              </div>
            )}

            {/* Quick Clickable Status Summary Pills */}
            {classSubjects.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    {
                      id: "all",
                      label: "সব",
                      count: classSubjects.length,
                      active: "bg-slate-800 dark:bg-white text-white dark:text-slate-900",
                    },
                    {
                      id: "live",
                      label: "🔴 লাইভ",
                      count: liveCount,
                      active: "bg-rose-600 text-white",
                    },
                    {
                      id: "upcoming",
                      label: "🕒 আসন্ন",
                      count: upcomingCount,
                      active: "bg-blue-600 text-white",
                    },
                    {
                      id: "done",
                      label: "✅ সম্পন্ন",
                      count: doneCount,
                      active: "bg-emerald-600 text-white",
                    },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    onClick={() => setExamStatusFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                      examStatusFilter === pill.id
                        ? `${pill.active} shadow-sm`
                        : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-300"
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono ${
                        examStatusFilter === pill.id
                          ? "bg-white/25"
                          : "bg-slate-100 dark:bg-slate-800"
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Exam Lists / Empty states */}
            {!isAdminUser && !userData?.studentClass ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center">
                <p className="text-4xl mb-2">🎓</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  পরীক্ষা দেখতে হলে আগে আপনার ক্লাস নির্বাচন করুন।
                </p>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition"
                >
                  ক্লাস নির্বাচন করুন
                </button>
              </div>
            ) : visibleSubjects.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center">
                <p className="text-3xl mb-2">🗒️</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {examSearch || examStatusFilter !== "all"
                    ? "এই ফিল্টারে কোনো পরীক্ষা পাওয়া যায়নি।"
                    : "এই ক্লাসে এখনো কোনো বিষয়/পরীক্ষা যুক্ত করা হয়নি।"}
                </p>
                {(examSearch || examStatusFilter !== "all") && (
                  <button
                    onClick={() => {
                      setExamSearch("");
                      setExamStatusFilter("all");
                    }}
                    className="mt-3 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    সব পরীক্ষা দেখুন
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {subjectNameGroups.map(([subjectName, subjectsInGroup]) => (
                  <div key={subjectName}>
                    <div className="flex items-center gap-2 mb-3">
                      <span className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-xs">
                        📚
                      </span>
                      <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm sm:text-base">
                        {subjectName}
                      </h4>
                      <span className="text-[11px] font-bold text-slate-400">
                        ({subjectsInGroup.length}টি)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {subjectsInGroup.map((subject) => {
                        const examTime = getExamTime(subject.examDate);
                        const diff = examTime - now;
                        const isLive = diff <= 0;
                        const isDone = attemptedExamIds.has(subject.examId);
                        const prevAttempt = attemptByExamId[subject.examId];
                        const prevPct =
                          prevAttempt && prevAttempt.total > 0
                            ? Math.round(
                                (prevAttempt.score / prevAttempt.total) * 100
                              )
                            : 0;
                        const prepCount = subject.preparation?.length || 0;

                        return (
                          <div
                            key={subject.id}
                            className="group relative overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between hover:shadow-lg hover:shadow-slate-200/50 dark:hover:shadow-none hover:border-emerald-300 dark:hover:border-emerald-800 hover:-translate-y-0.5 transition-all duration-200"
                          >
                            {/* Left accent bar */}
                            <div
                              className={`absolute left-0 top-0 bottom-0 w-1 ${
                                isLive && !isDone
                                  ? "bg-rose-500"
                                  : isDone
                                  ? "bg-emerald-500"
                                  : "bg-blue-400"
                              }`}
                            />

                            <div>
                              <div className="flex items-start justify-between gap-2 mb-3">
                                <div className="min-w-0">
                                  <h4 className="font-bold text-slate-800 dark:text-slate-100 leading-snug truncate">
                                    {subject.name}
                                  </h4>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    📅 {formatExamDate(subject.examDate)}
                                  </p>
                                </div>
                                {isLive && !isDone ? (
                                  <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300 shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                                    লাইভ
                                  </span>
                                ) : isDone ? (
                                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300 shrink-0">
                                    ✅ সম্পন্ন
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300 shrink-0">
                                    আসছে
                                  </span>
                                )}
                              </div>

                              {/* Status panel */}
                              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-800">
                                {isDone && prevAttempt ? (
                                  <div className="flex items-center justify-center gap-2">
                                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                      আপনার স্কোর:
                                    </span>
                                    <span
                                      className={`text-sm font-extrabold font-mono ${
                                        prevPct >= 70
                                          ? "text-emerald-600 dark:text-emerald-400"
                                          : prevPct >= 40
                                          ? "text-amber-600 dark:text-amber-400"
                                          : "text-rose-500"
                                      }`}
                                    >
                                      {prevAttempt.score}/{prevAttempt.total} ({prevPct}%)
                                    </span>
                                  </div>
                                ) : isLive ? (
                                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                    পরীক্ষা চলছে — এখনই অংশ নিন!
                                  </p>
                                ) : (
                                  <>
                                    <p className="text-[10px] text-slate-400 mb-0.5">
                                      শুরু হতে বাকি
                                    </p>
                                    <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                                      {formatCountdown(diff)}
                                    </p>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-400">
                                <span>⏳ {subject.durationMinutes || 30} মিনিট</span>
                                {prepCount > 0 && !isLive && (
                                  <span className="font-bold text-amber-600 dark:text-amber-400">
                                    📘 {prepCount}টি প্রস্তুতি প্রশ্ন
                                  </span>
                                )}
                                {isDone && (
                                  <span className="font-bold text-amber-600 dark:text-amber-400">
                                    🔁 প্র্যাকটিস চালু
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Action buttons */}
                            <div className="mt-4 flex gap-2">
                              <button
                                onClick={() => setPreparationSubject(subject)}
                                disabled={isLive || prepCount === 0}
                                className={`flex-1 py-2.5 rounded-xl font-bold text-xs transition ${
                                  isLive || prepCount === 0
                                    ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                                    : "bg-amber-50 dark:bg-amber-400/10 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-400/20 active:scale-95"
                                }`}
                              >
                                🃏 প্রস্তুতি
                              </button>
                              <button
                                onClick={() =>
                                  router.push(`/quiz?subject=${subject.examId}`)
                                }
                                disabled={!isLive}
                                className={`flex-1 py-2.5 rounded-xl font-bold text-xs text-white transition ${
                                  !isLive
                                    ? "bg-slate-300 dark:bg-slate-700 cursor-not-allowed"
                                    : isDone
                                    ? "bg-amber-600 hover:bg-amber-700 active:scale-95"
                                    : "bg-emerald-600 hover:bg-emerald-700 active:scale-95 shadow-sm"
                                }`}
                              >
                                {!isLive
                                  ? "অপেক্ষা করুন"
                                  : isDone
                                  ? "প্র্যাকটিস ↻"
                                  : "পরীক্ষা দিন →"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR: Recent Activity + Leaderboard (4 cols) */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Recent Performance History */}
            {recentAttempts.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-lg">📈</span>
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                    সাম্প্রতিক পারফরম্যান্স
                  </h3>
                </div>
                <div className="space-y-3">
                  {recentAttempts.map((a) => {
                    const pct =
                      a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
                    return (
                      <div key={a.examId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                            {subjectNameByExamId[a.examId] || a.examId}
                          </span>
                          <span
                            className={`font-mono font-bold shrink-0 ${
                              pct >= 70
                                ? "text-emerald-600 dark:text-emerald-400"
                                : pct >= 40
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-500"
                            }`}
                          >
                            {a.score}/{a.total}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 70
                                ? "bg-emerald-500"
                                : pct >= 40
                                ? "bg-amber-400"
                                : "bg-rose-400"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Leaderboard */}
            <div className="relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 overflow-hidden shadow-sm">
              <div className="pointer-events-none absolute -top-16 -right-16 w-40 h-40 rounded-full bg-amber-300/15 dark:bg-amber-400/10 blur-3xl" />

              <div className="relative flex items-center gap-2 mb-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-lg">🏆</span>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                  লিডারবোর্ড
                </h3>
                <span className="ml-auto text-[11px] font-bold text-slate-400">
                  টপ {leaderboard.length}
                </span>
              </div>

              {leaderboard.length > 0 ? (
                <div className="relative space-y-4">
                  {/* Podium top 3 */}
                  {(() => {
                    const top3 = leaderboard.slice(0, 3);
                    const order =
                      top3.length === 3 ? [1, 0, 2] : top3.map((_, i) => i);
                    const podiumStyle = [
                      {
                        h: "h-20",
                        ring: "ring-amber-300 dark:ring-amber-500",
                        grad: "from-amber-300 to-amber-500",
                        crown: "👑",
                      },
                      {
                        h: "h-14",
                        ring: "ring-slate-300 dark:ring-slate-500",
                        grad: "from-slate-300 to-slate-400",
                        crown: "🥈",
                      },
                      {
                        h: "h-10",
                        ring: "ring-orange-300 dark:ring-orange-500",
                        grad: "from-orange-300 to-orange-500",
                        crown: "🥉",
                      },
                    ];
                    return (
                      <div className="flex items-end justify-center gap-2 pt-3">
                        {order.map((origIdx) => {
                          const leader = top3[origIdx];
                          if (!leader) return null;
                          const isMe = leader.id === user?.uid;
                          const style = podiumStyle[origIdx];
                          return (
                            <button
                              key={leader.id}
                              onClick={() => router.push(`/profile/${leader.id}`)}
                              className="flex flex-col items-center gap-1 w-1/3 hover:scale-105 transition cursor-pointer"
                            >
                              <div className="relative">
                                <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-base">
                                  {style.crown}
                                </span>
                                {leader.photoURL ? (
                                  <img
                                    src={leader.photoURL}
                                    alt=""
                                    className={`w-11 h-11 rounded-full object-cover ring-3 ${style.ring} ${
                                      isMe ? "ring-emerald-400" : ""
                                    }`}
                                  />
                                ) : (
                                  <div
                                    className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-extrabold text-white bg-gradient-to-br ${style.grad} ring-3 ${style.ring} ${
                                      isMe ? "ring-emerald-400" : ""
                                    }`}
                                  >
                                    {leader.name?.charAt(0).toUpperCase() || "?"}
                                  </div>
                                )}
                              </div>
                              <p
                                className={`text-[11px] font-bold truncate w-full text-center ${
                                  isMe
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-slate-700 dark:text-slate-200"
                                }`}
                              >
                                {leader.name?.split(" ")[0] || "অজানা"}
                              </p>
                              <p className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400">
                                {leader.total_score || 0}
                              </p>
                              <div
                                className={`w-full ${style.h} rounded-t-xl bg-gradient-to-b ${style.grad} flex items-start justify-center pt-1`}
                              >
                                <span className="text-white font-extrabold text-xs drop-shadow">
                                  {origIdx + 1}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Ranks #4+ */}
                  <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-0.5">
                    {leaderboard.slice(3).map((leader, i) => {
                      const index = i + 3;
                      const isMe = leader.id === user?.uid;
                      return (
                        <button
                          key={leader.id}
                          onClick={() => router.push(`/profile/${leader.id}`)}
                          className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border transition text-left ${
                            isMe
                              ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900"
                              : "bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                          }`}
                        >
                          <span className="text-xs font-extrabold w-5 text-center text-slate-400 font-mono">
                            {index + 1}
                          </span>
                          {leader.photoURL ? (
                            <img
                              src={leader.photoURL}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                              {leader.name?.charAt(0).toUpperCase() || "?"}
                            </div>
                          )}
                          <p
                            className={`text-xs font-bold truncate flex-1 ${
                              isMe
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {leader.name || "অজানা"}
                            {isMe && " (আমি)"}
                          </p>
                          <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">
                            {leader.total_score || 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {myRank && myRank > 3 && (
                    <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-[11px] font-bold flex items-center gap-2">
                      <span>🚀</span>
                      <span>
                        আপনি এখন #{myRank} — আরও পরীক্ষায় অংশ নিয়ে টপ ৩-এ উঠে আসুন!
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-6">
                  কোনো ডেটা নেই
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Profile Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100">
                ⚙️ প্রোফাইল আপডেট
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="flex flex-col items-center gap-2.5">
                <div className="relative">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="প্রোফাইল প্রিভিউ"
                      className="w-24 h-24 rounded-full object-cover ring-4 ring-emerald-100 dark:ring-emerald-950"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-2xl font-bold text-white">
                      {newName ? newName.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center text-sm shadow"
                    aria-label="ছবি পরিবর্তন করুন"
                  >
                    📷
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <p className="text-[11px] text-slate-400">
                  ছবি অটো-কম্প্রেস হয়ে সেভ হবে
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1 block">
                  আপনার নাম
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3 text-sm focus:outline-none focus:border-emerald-500"
                  placeholder="আপনার নাম লিখুন"
                />
              </div>

              {!userData?.isAdmin && (
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1 block">
                    আপনার ক্লাস
                  </label>
                  <select
                    required
                    value={newStudentClass}
                    onChange={(e) => setNewStudentClass(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3 text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">— ক্লাস নির্বাচন করুন —</option>
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        ক্লাস {getClassDisplayLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-1/2 rounded-xl border border-slate-200 dark:border-slate-700 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="w-1/2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-sm font-bold text-white transition disabled:opacity-60"
                >
                  {isUpdating ? "সেভ হচ্ছে..." : "সেভ করুন ✓"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive Preparation / Flashcard Modal */}
      {preparationSubject && (
        <PreparationModal
          subjectName={preparationSubject.name}
          items={preparationSubject.preparation || []}
          countdownText={formatCountdown(
            getExamTime(preparationSubject.examDate) - now
          )}
          onClose={() => setPreparationSubject(null)}
        />
      )}
    </div>
  );
}
