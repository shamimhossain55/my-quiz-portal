"use client";
import { useEffect, useState, useCallback, useMemo } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  increment,
  setDoc,
  getDoc,
  addDoc,
  writeBatch,
  query,
  orderBy,
  where,
  Timestamp,
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import {
  CLASS_OPTIONS,
  downloadTextFile,
  escapeCsvCell,
  generateExamIdSlug,
  getClassDisplayLabel,
  sortClasses,
} from "@/lib/quizUtils";
import type {
  AdminTab,
  Attempt,
  Question,
  Subject,
  UserData,
} from "@/components/admin/types";
import { QuestionModal } from "@/components/admin/QuestionModal";
import { SubjectModal } from "@/components/admin/SubjectModal";
import { SmartUploadModal } from "@/components/admin/SmartUploadModal";
import { AUTH_ENABLED } from "@/lib/authConfig";

const Spinner = () => (
  <div className="flex items-center justify-center py-20">
    <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
  </div>
);

const Badge = ({
  children,
  color,
}: {
  children: React.ReactNode;
  color: string;
}) => (
  <span
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${color}`}
  >
    {children}
  </span>
);

export default function AdminClient() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [users, setUsers] = useState<UserData[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [notice, setNotice] = useState("");
  const [examConfigId, setExamConfigId] = useState("");
  const [loadingTab, setLoadingTab] = useState(false);

  // Modals
  const [qModal, setQModal] = useState<{
    open: boolean;
    data?: Question;
    defaultExamId?: string;
  }>({ open: false });
  const [sModal, setSModal] = useState<{ open: boolean; data?: Subject }>({
    open: false,
  });
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    msg: string;
    onOk: () => void;
  } | null>(null);
  const [retakeModal, setRetakeModal] = useState<{
    open: boolean;
    user?: UserData;
  }>({ open: false });
  const [scoreModal, setScoreModal] = useState<{
    open: boolean;
    user?: UserData;
  }>({ open: false });
  const [uploadModal, setUploadModal] = useState<{
    open: boolean;
    type: "mcq" | "preparation";
    defaultSubjectId?: string;
  } | null>(null);

  // Filters & search
  const [questionFilterExamId, setQuestionFilterExamId] = useState("");
  const [questionSearch, setQuestionSearch] = useState("");
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<Set<string>>(
    new Set()
  );
  const [bulkMoveTargetExamId, setBulkMoveTargetExamId] = useState("");

  const [subjectClassFilter, setSubjectClassFilter] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userClassFilter, setUserClassFilter] = useState("");

  const [resultSearch, setResultSearch] = useState("");
  const [resultExamFilter, setResultExamFilter] = useState("");
  const [resultFlaggedOnly, setResultFlaggedOnly] = useState(false);

  const showToast = useCallback(
    (msg: string, type: "success" | "error" = "success") => {
      setToast({ msg, type });
      setTimeout(() => setToast(null), 3500);
    },
    []
  );

  // Theme sync with dashboard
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

  useEffect(() => {
    if (!AUTH_ENABLED) {
      // Never grant Admin privileges in Public Preview Mode.
      setIsAdmin(false);
      setAuthChecked(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setIsAdmin(false);
        setAuthChecked(true);
        router.push("/");
        return;
      }
      try {
        // NOTE: This client-side check is for UX only. Real authorization must
        // be enforced by Firestore Security Rules using server-controlled claims.
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.data()?.isAdmin === true) {
          setIsAdmin(true);
        } else {
          setIsAdmin(false);
          router.push("/dashboard");
        }
      } catch {
        setIsAdmin(false);
        router.push("/dashboard");
      } finally {
        setAuthChecked(true);
      }
    });
    return () => unsub();
  }, [router]);

  const fetchTab = useCallback(
    async (tab: AdminTab) => {
      if (!AUTH_ENABLED || !isAdmin) return;
      setLoadingTab(true);
      try {
        if (tab === "overview") {
          const [qSnap, sSnap, uSnap, aSnap, noticeSnap, configSnap] =
            await Promise.all([
              getDocs(collection(db, "questions")),
              getDocs(
                query(collection(db, "subjects"), orderBy("examDate", "asc"))
              ),
              getDocs(collection(db, "users")),
              getDocs(collection(db, "user_attempts")),
              getDoc(doc(db, "settings", "notice")),
              getDoc(doc(db, "settings", "exam_config")),
            ]);
          setQuestions(
            qSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Question))
          );
          setSubjects(
            sSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject))
          );
          setUsers(
            uSnap.docs.map((d) => ({ id: d.id, ...d.data() } as UserData))
          );
          setAttempts(
            aSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Attempt))
          );
          setNotice(noticeSnap.data()?.text || "");
          setExamConfigId(configSnap.data()?.current_exam_id || "");
        } else if (tab === "questions") {
          const [snap, subSnap] = await Promise.all([
            getDocs(collection(db, "questions")),
            getDocs(
              query(collection(db, "subjects"), orderBy("examDate", "asc"))
            ),
          ]);
          setQuestions(
            snap.docs.map((d) => ({ id: d.id, ...d.data() } as Question))
          );
          setSubjects(
            subSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject))
          );
        } else if (tab === "subjects") {
          const [snap, qSnap] = await Promise.all([
            getDocs(
              query(collection(db, "subjects"), orderBy("examDate", "asc"))
            ),
            getDocs(collection(db, "questions")),
          ]);
          setSubjects(
            snap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject))
          );
          setQuestions(
            qSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Question))
          );
        } else if (tab === "users") {
          const [snap, subSnap] = await Promise.all([
            getDocs(collection(db, "users")),
            getDocs(
              query(collection(db, "subjects"), orderBy("examDate", "asc"))
            ),
          ]);
          setUsers(
            snap.docs.map((d) => ({ id: d.id, ...d.data() } as UserData))
          );
          setSubjects(
            subSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject))
          );
        } else if (tab === "results") {
          const [aSnap, uSnap, sSnap] = await Promise.all([
            getDocs(collection(db, "user_attempts")),
            getDocs(collection(db, "users")),
            getDocs(
              query(collection(db, "subjects"), orderBy("examDate", "asc"))
            ),
          ]);
          setAttempts(
            aSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Attempt))
          );
          setUsers(
            uSnap.docs.map((d) => ({ id: d.id, ...d.data() } as UserData))
          );
          setSubjects(
            sSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject))
          );
        } else if (tab === "settings") {
          const [noticeSnap, configSnap] = await Promise.all([
            getDoc(doc(db, "settings", "notice")),
            getDoc(doc(db, "settings", "exam_config")),
          ]);
          setNotice(noticeSnap.data()?.text || "");
          setExamConfigId(configSnap.data()?.current_exam_id || "");
        }
      } catch {
        showToast("ডেটা লোড করতে সমস্যা হয়েছে", "error");
      } finally {
        setLoadingTab(false);
      }
    },
    [isAdmin, showToast]
  );

  useEffect(() => {
    if (AUTH_ENABLED && isAdmin) fetchTab(activeTab);
  }, [isAdmin, activeTab, fetchTab]);

  // Clear selection when switching filter
  useEffect(() => {
    setSelectedQuestionIds(new Set());
  }, [questionFilterExamId, activeTab]);

  // Derived maps
  const questionCountByExamId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of questions) {
      const key = q.examId || "__none__";
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [questions]);

  const subjectByExamId = useMemo(() => {
    const map: Record<string, Subject> = {};
    for (const s of subjects) map[s.examId] = s;
    return map;
  }, [subjects]);

  const filteredQuestions = useMemo(() => {
    const term = questionSearch.trim().toLowerCase();
    return questions.filter((q) => {
      if (questionFilterExamId === "__none__" && q.examId) return false;
      if (
        questionFilterExamId &&
        questionFilterExamId !== "__none__" &&
        q.examId !== questionFilterExamId
      )
        return false;
      if (!term) return true;
      return (
        q.q?.toLowerCase().includes(term) ||
        q.a?.toLowerCase().includes(term) ||
        q.b?.toLowerCase().includes(term) ||
        q.c?.toLowerCase().includes(term) ||
        q.d?.toLowerCase().includes(term) ||
        q.explanation?.toLowerCase().includes(term)
      );
    });
  }, [questions, questionFilterExamId, questionSearch]);

  const subjectClasses = useMemo(
    () =>
      sortClasses(
        Array.from(
          new Set(subjects.map((s) => s.classLevel).filter(Boolean))
        )
      ),
    [subjects]
  );

  const filteredSubjects = useMemo(() => {
    if (!subjectClassFilter) return subjects;
    return subjects.filter((s) => s.classLevel === subjectClassFilter);
  }, [subjects, subjectClassFilter]);

  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    return [...users]
      .filter((u) => {
        if (userClassFilter === "__none__" && u.studentClass) return false;
        if (
          userClassFilter &&
          userClassFilter !== "__none__" &&
          u.studentClass !== userClassFilter
        )
          return false;
        if (!term) return true;
        return (
          u.name?.toLowerCase().includes(term) ||
          u.email?.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => (b.total_score || 0) - (a.total_score || 0));
  }, [users, userSearch, userClassFilter]);

  const filteredAttempts = useMemo(() => {
    const term = resultSearch.trim().toLowerCase();
    return [...attempts]
      .filter((a) => {
        if (resultExamFilter && a.examId !== resultExamFilter) return false;
        if (resultFlaggedOnly && !a.flaggedForCheating) return false;
        if (!term) return true;
        return (
          a.displayName?.toLowerCase().includes(term) ||
          a.email?.toLowerCase().includes(term) ||
          a.examId?.toLowerCase().includes(term)
        );
      })
      .sort(
        (a, b) =>
          (b.timestamp?.toDate?.()?.getTime() || 0) -
          (a.timestamp?.toDate?.()?.getTime() || 0)
      );
  }, [attempts, resultSearch, resultExamFilter, resultFlaggedOnly]);

  // ─── CRUD handlers ──────────────────────────────────────────────────────────
  const saveQuestion = async (
    data: Omit<Question, "id">,
    id?: string,
    keepOpen?: boolean
  ) => {
    if (id) {
      await updateDoc(doc(db, "questions", id), data as any);
      setQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, ...data } : q))
      );
      showToast("প্রশ্ন আপডেট হয়েছে ✅");
      setQModal({ open: false });
    } else {
      const ref = await addDoc(collection(db, "questions"), data);
      setQuestions((prev) => [{ id: ref.id, ...data }, ...prev]);
      showToast(
        keepOpen
          ? "প্রশ্ন সেভ হয়েছে — পরেরটি লিখুন! ⚡"
          : "নতুন প্রশ্ন যোগ হয়েছে ✅"
      );
      if (!keepOpen) setQModal({ open: false });
    }
  };

  const duplicateQuestion = async (q: Question) => {
    const { id: _id, ...rest } = q;
    const payload = { ...rest, q: `${rest.q} (কপি)` };
    const ref = await addDoc(collection(db, "questions"), payload);
    setQuestions((prev) => [{ id: ref.id, ...payload }, ...prev]);
    showToast("প্রশ্নটি ডুপ্লিকেট করা হয়েছে 📄");
  };

  const deleteQuestion = async (id: string) => {
    await deleteDoc(doc(db, "questions", id));
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setSelectedQuestionIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    showToast("প্রশ্ন মুছে গেছে", "error");
  };

  const bulkDeleteQuestions = async () => {
    const ids = Array.from(selectedQuestionIds);
    if (ids.length === 0) return;
    const chunkSize = 400;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const batch = writeBatch(db);
      ids.slice(i, i + chunkSize).forEach((id) =>
        batch.delete(doc(db, "questions", id))
      );
      await batch.commit();
    }
    const idSet = new Set(ids);
    setQuestions((prev) => prev.filter((q) => !idSet.has(q.id)));
    setSelectedQuestionIds(new Set());
    showToast(`${ids.length}টি প্রশ্ন মুছে ফেলা হয়েছে 🗑️`, "error");
  };

  const bulkMoveQuestions = async () => {
    if (!bulkMoveTargetExamId) {
      showToast("কোন বিষয়ে সরাবেন তা নির্বাচন করুন!", "error");
      return;
    }
    const ids = Array.from(selectedQuestionIds);
    if (ids.length === 0) return;
    const chunkSize = 400;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const batch = writeBatch(db);
      ids.slice(i, i + chunkSize).forEach((id) =>
        batch.update(doc(db, "questions", id), {
          examId: bulkMoveTargetExamId,
        })
      );
      await batch.commit();
    }
    const idSet = new Set(ids);
    setQuestions((prev) =>
      prev.map((q) =>
        idSet.has(q.id) ? { ...q, examId: bulkMoveTargetExamId } : q
      )
    );
    setSelectedQuestionIds(new Set());
    setBulkMoveTargetExamId("");
    showToast(`${ids.length}টি প্রশ্ন নতুন বিষয়ে সরানো হয়েছে ✅`);
  };

  const exportQuestionsJson = () => {
    const list = filteredQuestions.map(({ id: _id, ...rest }) => rest);
    if (list.length === 0) {
      showToast("এক্সপোর্ট করার মতো কোনো প্রশ্ন নেই!", "error");
      return;
    }
    const name = questionFilterExamId
      ? `questions_${questionFilterExamId}.json`
      : `all_questions_${new Date().toISOString().slice(0, 10)}.json`;
    downloadTextFile(
      name,
      JSON.stringify(list, null, 2),
      "application/json;charset=utf-8"
    );
    showToast(`${list.length}টি প্রশ্ন JSON হিসেবে ডাউনলোড হচ্ছে 📥`);
  };

  const saveSubject = async (data: Record<string, unknown>, id?: string) => {
    if (id) {
      await updateDoc(doc(db, "subjects", id), data);
      showToast("বিষয় আপডেট হয়েছে ✅");
    } else {
      await addDoc(collection(db, "subjects"), data);
      showToast("নতুন বিষয় যোগ হয়েছে ✅");
    }
    setSModal({ open: false });
    fetchTab("subjects");
  };

  const duplicateSubject = async (s: Subject) => {
    const newExamId = generateExamIdSlug(s.name);
    await addDoc(collection(db, "subjects"), {
      name: s.name,
      examId: newExamId,
      examDate: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
      durationMinutes: s.durationMinutes || 30,
      maxWarnings: s.maxWarnings ?? 3,
      classLevel: s.classLevel || "",
      preparation: s.preparation || [],
    });
    showToast(`"${s.name}" ডুপ্লিকেট হয়েছে (নতুন ID: ${newExamId}) 📄`);
    fetchTab("subjects");
  };

  const setSubjectLiveNow = async (s: Subject) => {
    await updateDoc(doc(db, "subjects", s.id), {
      examDate: Timestamp.fromDate(new Date()),
    });
    showToast(`"${s.name}" এখনই লাইভ করা হয়েছে 🔴`);
    fetchTab("subjects");
  };

  const deleteSubject = async (id: string) => {
    const subSnap = await getDoc(doc(db, "subjects", id));
    const examId = subSnap.data()?.examId;

    if (examId) {
      const qSnap = await getDocs(
        query(collection(db, "questions"), where("examId", "==", examId))
      );
      if (!qSnap.empty) {
        const batch = writeBatch(db);
        qSnap.docs.forEach((d) => batch.delete(doc(db, "questions", d.id)));
        await batch.commit();
      }
    }

    await deleteDoc(doc(db, "subjects", id));
    showToast("বিষয় এবং সংশ্লিষ্ট সব প্রশ্ন মুছে গেছে 🗑️", "error");
    fetchTab("subjects");
  };

  const toggleAdmin = async (u: UserData) => {
    await updateDoc(doc(db, "users", u.id), { isAdmin: !u.isAdmin });
    showToast(
      !u.isAdmin
        ? `${u.name} কে Admin বানানো হয়েছে ✅`
        : `${u.name} এর Admin সরানো হয়েছে`
    );
    fetchTab("users");
  };

  const updateUserClass = async (u: UserData, newClass: string) => {
    await updateDoc(doc(db, "users", u.id), { studentClass: newClass });
    setUsers((prev) =>
      prev.map((x) => (x.id === u.id ? { ...x, studentClass: newClass } : x))
    );
    showToast(
      newClass
        ? `${u.name} এর ক্লাস "ক্লাস ${getClassDisplayLabel(newClass)}" সেট করা হয়েছে ✅`
        : `${u.name} এর ক্লাস সরানো হয়েছে`
    );
  };

  const updateUserScore = async (u: UserData, newScore: number) => {
    const cleanScore = Math.max(0, Math.round(newScore));
    await updateDoc(doc(db, "users", u.id), { total_score: cleanScore });
    setUsers((prev) =>
      prev.map((x) => (x.id === u.id ? { ...x, total_score: cleanScore } : x))
    );
    showToast(`${u.name} এর স্কোর ${cleanScore} করা হয়েছে ✅`);
  };

  const resetSubjectScore = async (u: UserData, examId: string) => {
    const attemptRef = doc(db, "user_attempts", `${u.id}_${examId}`);
    const attemptSnap = await getDoc(attemptRef);
    const subjectName = subjectByExamId[examId]?.name || examId;

    if (!attemptSnap.exists()) {
      showToast(
        `${u.name} এর "${subjectName}" বিষয়ে এখনো কোনো পরীক্ষা দেওয়া নেই।`
      );
      return;
    }

    const prevScore = attemptSnap.data()?.score || 0;
    await deleteDoc(attemptRef);
    await updateDoc(doc(db, "users", u.id), {
      total_score: increment(-prevScore),
    });

    showToast(
      `${u.name} এর "${subjectName}" বিষয়ের আগের স্কোর (${prevScore}) মুছে রিসেট করা হয়েছে ✅`
    );
    fetchTab("users");
  };

  const resetScore = async (u: UserData) => {
    await updateDoc(doc(db, "users", u.id), { total_score: 0 });
    setUsers((prev) =>
      prev.map((x) => (x.id === u.id ? { ...x, total_score: 0 } : x))
    );
    showToast(`${u.name} এর স্কোর রিসেট হয়েছে`, "error");
  };

  const resetUserProfile = async (u: UserData) => {
    try {
      const aSnap = await getDocs(
        query(collection(db, "user_attempts"), where("uid", "==", u.id))
      );
      const batch = writeBatch(db);
      aSnap.docs.forEach((d) => batch.delete(doc(db, "user_attempts", d.id)));
      batch.update(doc(db, "users", u.id), { total_score: 0 });
      await batch.commit();
      showToast(
        `${u.name} এর পুরো প্রোফাইল রিসেট হয়েছে 🔁`,
        "error"
      );
      fetchTab("users");
    } catch {
      showToast("প্রোফাইল রিসেট করতে সমস্যা হয়েছে", "error");
    }
  };

  const toggleLeaderboard = async (u: UserData) => {
    const newVal = !u.hiddenFromLeaderboard;
    await updateDoc(doc(db, "users", u.id), { hiddenFromLeaderboard: newVal });
    setUsers((prev) =>
      prev.map((x) =>
        x.id === u.id ? { ...x, hiddenFromLeaderboard: newVal } : x
      )
    );
    showToast(
      newVal
        ? `${u.name} লিডারবোর্ড থেকে সরানো হয়েছে 🚫`
        : `${u.name} লিডারবোর্ডে ফেরত যোগ করা হয়েছে ✅`
    );
  };

  const deleteAttempt = async (
    attemptId: string,
    uid: string,
    score: number
  ) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, "user_attempts", attemptId));
    batch.update(doc(db, "users", uid), { total_score: increment(-score) });
    await batch.commit();
    showToast("Attempt মুছে গেছে এবং স্কোর বাদ দেওয়া হয়েছে", "error");
    fetchTab("results");
  };

  const exportResultsCsv = () => {
    if (filteredAttempts.length === 0) {
      showToast("এক্সপোর্ট করার মতো কোনো ফলাফল নেই!", "error");
      return;
    }
    const headers = [
      "নাম",
      "ইমেইল",
      "বিষয়",
      "Exam ID",
      "স্কোর",
      "মোট প্রশ্ন",
      "শতকরা (%)",
      "ফ্ল্যাগড",
      "সতর্কতা সংখ্যা",
      "সময়",
    ];
    const rows = filteredAttempts.map((a) => {
      const pct = a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
      return [
        escapeCsvCell(a.displayName || ""),
        escapeCsvCell(a.email || ""),
        escapeCsvCell(subjectByExamId[a.examId]?.name || a.examId),
        escapeCsvCell(a.examId),
        escapeCsvCell(a.score),
        escapeCsvCell(a.total),
        escapeCsvCell(pct),
        escapeCsvCell(a.flaggedForCheating ? "Yes" : "No"),
        escapeCsvCell(a.violationCount ?? 0),
        escapeCsvCell(a.timestamp?.toDate?.()?.toISOString() || ""),
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    downloadTextFile(
      `quiz_results_${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );
    showToast(`${filteredAttempts.length}টি ফলাফল CSV হিসেবে ডাউনলোড হচ্ছে 📊`);
  };

  const saveNotice = async () => {
    await setDoc(doc(db, "settings", "notice"), { text: notice });
    showToast("নোটিশ সেভ হয়েছে ✅");
  };

  const saveExamConfig = async () => {
    await setDoc(doc(db, "settings", "exam_config"), {
      current_exam_id: examConfigId,
    });
    showToast("Exam Config সেভ হয়েছে ✅");
  };

  const resetLeaderboard = async () => {
    const batch = writeBatch(db);
    users.forEach((u) =>
      batch.update(doc(db, "users", u.id), { total_score: 0 })
    );
    await batch.commit();
    showToast("সব স্কোর রিসেট হয়েছে!", "error");
    fetchTab("settings");
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-7 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-danger-soft text-danger">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </svg>
          </div>
          <h1 className="text-[20px] font-semibold text-foreground">
            অ্যাডমিন প্রবেশাধিকার সংরক্ষিত
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            {!AUTH_ENABLED
              ? "পাবলিক প্রিভিউ মোডে অ্যাডমিন প্যানেল সম্পূর্ণ বন্ধ রাখা হয়েছে। অ্যাডমিন অ্যাক্সেসের জন্য অথেনটিকেশন এবং সার্ভার-নিয়ন্ত্রিত অনুমোদন প্রয়োজন।"
              : "এই পেজে প্রবেশের জন্য আপনার অ্যাডমিন অনুমতি নেই।"}
          </p>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors"
          >
            ড্যাশবোর্ডে ফিরে যান
          </button>
        </div>
      </div>
    );
  }

  const avgScore =
    attempts.length > 0
      ? Math.round(
          (attempts.reduce((s, a) => s + (a.score || 0), 0) / attempts.length) *
            10
        ) / 10
      : 0;
  const flaggedCount = attempts.filter((a) => a.flaggedForCheating).length;
  const subjectsWithoutQuestions = subjects.filter(
    (s) => !questionCountByExamId[s.examId]
  );

  const tabs: { id: AdminTab; label: string; icon: string }[] = [
    { id: "overview", label: "ওভারভিউ", icon: "📊" },
    { id: "questions", label: "প্রশ্ন", icon: "❓" },
    { id: "subjects", label: "বিষয়", icon: "📖" },
    { id: "users", label: "ইউজার", icon: "👥" },
    { id: "results", label: "ফলাফল", icon: "🏆" },
    { id: "settings", label: "সেটিং", icon: "⚙️" },
  ];

  const allVisibleSelected =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => selectedQuestionIds.has(q.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedQuestionIds(new Set());
    } else {
      setSelectedQuestionIds(new Set(filteredQuestions.map((q) => q.id)));
    }
  };

  const toggleQuestionSelection = (id: string) => {
    setSelectedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28 transition-colors duration-300">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl shadow-xl text-sm font-bold text-white transition-all border border-white/10 ${
            toast.type === "success" ? "bg-emerald-600" : "bg-rose-500"
          }`}
        >
          {toast.type === "success" ? "✅" : "⚠️"} {toast.msg}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-slate-200 dark:border-slate-800">
            <p className="text-slate-800 dark:text-slate-100 font-bold text-center mb-6 leading-relaxed text-sm">
              {confirmModal.msg}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                বাতিল
              </button>
              <button
                onClick={() => {
                  confirmModal.onOk();
                  setConfirmModal(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm active:scale-95 transition"
              >
                নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-sm shadow-sm">
              🛡️
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 leading-none">
                অ্যাডমিন কন্ট্রোল প্যানেল
              </h1>
              <p className="text-[11px] text-slate-400 hidden sm:block mt-0.5">
                কুইজ পোর্টালের সম্পূর্ণ নিয়ন্ত্রণ
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label="থিম পরিবর্তন করুন"
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sm hover:scale-105 transition"
            >
              {theme === "dark" ? "🌙" : "☀️"}
            </button>
            <button
              onClick={() => router.push("/dashboard")}
              className="text-xs font-bold text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            >
              ← মেইন ড্যাশবোর্ড
            </button>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-[57px] z-10 overflow-x-auto scrollbar-hide shadow-sm">
        <div className="max-w-6xl mx-auto flex">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 px-5 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-all ${
                activeTab === t.id
                  ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
              }`}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
              {t.id === "results" && flaggedCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white">
                  {flaggedCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-3 sm:px-4 mt-6">
        {!AUTH_ENABLED && (
          <div className="mb-4 px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs font-bold text-amber-700 dark:text-amber-300">
            🌐 পাবলিক মোড চালু আছে — লগইন ও রেজিস্ট্রেশন সাময়িকভাবে বন্ধ।
          </div>
        )}
        {loadingTab ? (
          <Spinner />
        ) : (
          <>
            {/* ─── OVERVIEW TAB ──────────────────────────────────────────── */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                {/* Quick Actions */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    onClick={() => {
                      setActiveTab("questions");
                      setQModal({ open: true });
                    }}
                    className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition active:scale-95"
                  >
                    <span className="text-lg">➕</span>
                    <span className="text-left">নতুন প্রশ্ন যোগ করুন</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab("questions");
                      setUploadModal({ open: true, type: "mcq" });
                    }}
                    className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition active:scale-95"
                  >
                    <span className="text-lg">📥</span>
                    <span className="text-left">স্মার্ট বাল্ক আপলোড</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab("subjects");
                      setSModal({ open: true });
                    }}
                    className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs shadow-sm transition active:scale-95"
                  >
                    <span className="text-lg">📖</span>
                    <span className="text-left">নতুন পরীক্ষা তৈরি</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("settings")}
                    className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition active:scale-95"
                  >
                    <span className="text-lg">📢</span>
                    <span className="text-left">নোটিশ আপডেট করুন</span>
                  </button>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      label: "মোট প্রশ্ন",
                      value: questions.length,
                      color:
                        "bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60",
                      icon: "❓",
                    },
                    {
                      label: "মোট বিষয়/পরীক্ষা",
                      value: subjects.length,
                      color:
                        "bg-violet-50/70 dark:bg-violet-950/30 text-violet-600 dark:text-violet-400 border-violet-100 dark:border-violet-900/60",
                      icon: "📖",
                    },
                    {
                      label: "মোট শিক্ষার্থী",
                      value: users.length,
                      color:
                        "bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60",
                      icon: "👥",
                    },
                    {
                      label: "মোট সাবমিশন",
                      value: attempts.length,
                      color:
                        "bg-amber-50/70 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/60",
                      icon: "📝",
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className={`rounded-2xl p-4 border ${stat.color} shadow-sm`}
                    >
                      <p className="text-2xl sm:text-3xl font-extrabold font-mono">
                        {stat.value}
                      </p>
                      <p className="text-xs font-bold mt-1 opacity-85">
                        {stat.icon} {stat.label}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Alert for subjects with 0 questions */}
                {subjectsWithoutQuestions.length > 0 && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                        ⚠️ {subjectsWithoutQuestions.length}টি বিষয়ে এখনো কোনো প্রশ্ন নেই
                      </p>
                      <p className="text-xs text-amber-700/80 dark:text-amber-300/80 mt-0.5">
                        {subjectsWithoutQuestions
                          .slice(0, 4)
                          .map((s) => `${s.name} (ক্লাস ${getClassDisplayLabel(s.classLevel)})`)
                          .join(", ")}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setActiveTab("questions");
                        setQModal({
                          open: true,
                          defaultExamId: subjectsWithoutQuestions[0].examId,
                        });
                      }}
                      className="shrink-0 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition"
                    >
                      এখনই প্রশ্ন যোগ করুন →
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Top Users */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                    <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-3 text-sm">
                      🏆 শীর্ষ ৫ শিক্ষার্থী
                    </h3>
                    <div className="space-y-2">
                      {[...users]
                        .sort(
                          (a, b) => (b.total_score || 0) - (a.total_score || 0)
                        )
                        .slice(0, 5)
                        .map((u, i) => (
                          <div
                            key={u.id}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60"
                          >
                            <span className="w-6 text-center text-sm font-extrabold text-indigo-500/80">
                              #{i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {u.name || "অজানা"}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {u.email}
                              </p>
                            </div>
                            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
                              {u.total_score || 0} pts
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Recent Attempts */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                    <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-3 text-sm">
                      🕐 সাম্প্রতিক ৫টি পরীক্ষা
                    </h3>
                    <div className="space-y-2">
                      {[...attempts]
                        .sort(
                          (a, b) =>
                            (b.timestamp?.toDate?.()?.getTime() || 0) -
                            (a.timestamp?.toDate?.()?.getTime() || 0)
                        )
                        .slice(0, 5)
                        .map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                                {a.displayName || a.email}
                                {a.flaggedForCheating && (
                                  <span title="Cheating Flagged">🚩</span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {subjectByExamId[a.examId]?.name || a.examId}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-mono font-bold px-2 py-1 rounded-lg ${
                                a.total > 0 && a.score / a.total >= 0.7
                                  ? "bg-emerald-50 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400"
                                  : "bg-rose-50 dark:bg-rose-400/10 text-rose-500"
                              }`}
                            >
                              {a.score}/{a.total}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ─── QUESTIONS TAB ─────────────────────────────────────────── */}
            {activeTab === "questions" && (
              <div className="space-y-4">
                {/* Toolbar */}
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        মোট:{" "}
                        <strong className="text-indigo-600 dark:text-indigo-400">
                          {questions.length}
                        </strong>
                        টি · দেখাচ্ছে:{" "}
                        <strong className="text-slate-800 dark:text-slate-100">
                          {filteredQuestions.length}
                        </strong>
                        টি
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={exportQuestionsJson}
                        className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition"
                      >
                        📤 Export JSON
                      </button>
                      <button
                        onClick={() =>
                          setUploadModal({
                            open: true,
                            type: "mcq",
                            defaultSubjectId: subjects.find(
                              (s) => s.examId === questionFilterExamId
                            )?.id,
                          })
                        }
                        className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition active:scale-95 shadow-sm"
                      >
                        📥 বাল্ক আপলোড (টেক্সট/JSON)
                      </button>
                      <button
                        onClick={() =>
                          setQModal({
                            open: true,
                            defaultExamId:
                              questionFilterExamId &&
                              questionFilterExamId !== "__none__"
                                ? questionFilterExamId
                                : undefined,
                          })
                        }
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition active:scale-95 shadow-sm"
                      >
                        ➕ নতুন প্রশ্ন
                      </button>
                    </div>
                  </div>

                  {/* Search + Subject filter */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                        🔍
                      </span>
                      <input
                        value={questionSearch}
                        onChange={(e) => setQuestionSearch(e.target.value)}
                        placeholder="প্রশ্ন বা অপশন খুঁজুন..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <select
                      value={questionFilterExamId}
                      onChange={(e) => setQuestionFilterExamId(e.target.value)}
                      className="sm:w-72 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">সব বিষয় ({questions.length})</option>
                      <option value="__none__">
                        ⚠️ বিষয় বরাদ্দ নেই (
                        {questionCountByExamId["__none__"] || 0})
                      </option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.examId}>
                          {s.name} · ক্লাস {getClassDisplayLabel(s.classLevel)} (
                          {questionCountByExamId[s.examId] || 0})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Select all row */}
                  {filteredQuestions.length > 0 && (
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        className="w-4 h-4 rounded accent-indigo-600"
                      />
                      সবগুলো নির্বাচন করুন ({filteredQuestions.length}টি)
                    </label>
                  )}
                </div>

                {/* Sticky Bulk Action Bar */}
                {selectedQuestionIds.size > 0 && (
                  <div className="sticky top-[106px] z-10 bg-indigo-600 text-white rounded-2xl p-3 shadow-lg flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      ✅ {selectedQuestionIds.size}টি প্রশ্ন নির্বাচিত
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={bulkMoveTargetExamId}
                        onChange={(e) =>
                          setBulkMoveTargetExamId(e.target.value)
                        }
                        className="text-xs font-bold rounded-lg bg-white/15 border border-white/25 text-white px-2.5 py-1.5 focus:outline-none"
                      >
                        <option value="" className="text-slate-800">
                          — অন্য বিষয়ে সরান —
                        </option>
                        {subjects.map((s) => (
                          <option
                            key={s.id}
                            value={s.examId}
                            className="text-slate-800"
                          >
                            {s.name} (ক্লাস {getClassDisplayLabel(s.classLevel)})
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={bulkMoveQuestions}
                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-white text-indigo-700 hover:bg-indigo-50 transition"
                      >
                        সরান
                      </button>
                      <button
                        onClick={() =>
                          setConfirmModal({
                            open: true,
                            msg: `নির্বাচিত ${selectedQuestionIds.size}টি প্রশ্ন চিরতরে মুছে ফেলবেন?`,
                            onOk: bulkDeleteQuestions,
                          })
                        }
                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white transition"
                      >
                        🗑️ সব মুছুন
                      </button>
                      <button
                        onClick={() => setSelectedQuestionIds(new Set())}
                        className="text-xs font-bold px-2 py-1.5 text-white/80 hover:text-white"
                      >
                        বাতিল
                      </button>
                    </div>
                  </div>
                )}

                {/* Question List */}
                <div className="space-y-3">
                  {filteredQuestions.map((q, idx) => {
                    const subj = q.examId ? subjectByExamId[q.examId] : null;
                    const checked = selectedQuestionIds.has(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 shadow-sm transition ${
                          checked
                            ? "border-indigo-400 ring-2 ring-indigo-500/20"
                            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex flex-col items-center gap-2 shrink-0 pt-0.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleQuestionSelection(q.id)}
                              className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-[11px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">
                              {idx + 1}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              {subj ? (
                                <Badge color="bg-indigo-50 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400">
                                  📖 {subj.name} · ক্লাস{" "}
                                  {getClassDisplayLabel(subj.classLevel)}
                                </Badge>
                              ) : (
                                <Badge color="bg-amber-50 dark:bg-amber-400/10 text-amber-600 dark:text-amber-400">
                                  ⚠️ বিষয় বরাদ্দ নেই
                                </Badge>
                              )}
                              {q.explanation && (
                                <Badge color="bg-emerald-50 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400">
                                  💡 ব্যাখ্যাসহ
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3 leading-relaxed">
                              {q.q}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {(["a", "b", "c", "d"] as const).map((k) => (
                                <div
                                  key={k}
                                  className={`text-xs p-2.5 rounded-xl border ${
                                    k === q.correct
                                      ? "border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-700 dark:text-emerald-300 font-bold"
                                      : "border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/40 dark:bg-slate-900"
                                  }`}
                                >
                                  <span className="uppercase font-extrabold mr-1">
                                    {k}.
                                  </span>
                                  {q[k]}
                                  {k === q.correct && " ✓"}
                                </div>
                              ))}
                            </div>
                            {q.explanation && (
                              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-3 py-2 border border-slate-100 dark:border-slate-800">
                                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                  💡 ব্যাখ্যা:
                                </span>{" "}
                                {q.explanation}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col gap-1.5 shrink-0">
                            <button
                              onClick={() => setQModal({ open: true, data: q })}
                              className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 rounded-lg font-bold hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-600 transition"
                            >
                              ✏️ এডিট
                            </button>
                            <button
                              onClick={() => duplicateQuestion(q)}
                              className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 rounded-lg font-bold hover:bg-emerald-50 dark:hover:bg-emerald-900/30 hover:text-emerald-600 transition"
                            >
                              📄 কপি
                            </button>
                            <button
                              onClick={() =>
                                setConfirmModal({
                                  open: true,
                                  msg: "এই প্রশ্নটি নিশ্চিতভাবে মুছে ফেলবেন?",
                                  onOk: () => deleteQuestion(q.id),
                                })
                              }
                              className="text-[11px] bg-slate-100 dark:bg-slate-800 text-rose-500 px-2.5 py-1.5 rounded-lg font-bold hover:bg-rose-50 dark:hover:bg-rose-900/30 transition"
                            >
                              🗑️ মুছুন
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filteredQuestions.length === 0 && (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
                      <p className="text-3xl mb-2">🔍</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        এই ফিল্টারে কোনো প্রশ্ন পাওয়া যায়নি।
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ─── SUBJECTS TAB ──────────────────────────────────────────── */}
            {activeTab === "subjects" && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      মোট অ্যাক্টিভ বিষয়/পরীক্ষা:{" "}
                      <span className="text-violet-600 dark:text-violet-400 font-extrabold">
                        {subjects.length}টি
                      </span>
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          setUploadModal({ open: true, type: "preparation" })
                        }
                        className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95 shadow-sm"
                      >
                        📥 প্রস্তুতি JSON Upload
                      </button>
                      <button
                        onClick={() => setSModal({ open: true })}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition active:scale-95 shadow-sm"
                      >
                        ➕ নতুন বিষয় যুক্ত করুন
                      </button>
                    </div>
                  </div>

                  {/* Class filter pills */}
                  {subjectClasses.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                      <button
                        onClick={() => setSubjectClassFilter("")}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          !subjectClassFilter
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        সব ক্লাস
                      </button>
                      {subjectClasses.map((cls) => (
                        <button
                          key={cls}
                          onClick={() => setSubjectClassFilter(cls)}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                            subjectClassFilter === cls
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          ক্লাস {getClassDisplayLabel(cls)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredSubjects.map((s) => {
                    const examDate = s.examDate?.toDate
                      ? s.examDate.toDate()
                      : new Date(s.examDate);
                    const isLive = examDate <= new Date();
                    const qCount = questionCountByExamId[s.examId] || 0;
                    return (
                      <div
                        key={s.id}
                        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap mb-2">
                              <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                {s.name}
                              </h4>
                              <Badge color="bg-violet-50 dark:bg-violet-400/10 text-violet-700 dark:text-violet-300">
                                ক্লাস {getClassDisplayLabel(s.classLevel)}
                              </Badge>
                              <Badge
                                color={
                                  isLive
                                    ? "bg-rose-50 dark:bg-rose-400/10 text-rose-600 dark:text-rose-300"
                                    : "bg-indigo-50 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400"
                                }
                              >
                                {isLive ? "🔴 লাইভ" : "🕒 আসন্ন"}
                              </Badge>
                              <Badge
                                color={
                                  qCount > 0
                                    ? "bg-emerald-50 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-50 dark:bg-amber-400/10 text-amber-700 dark:text-amber-300"
                                }
                              >
                                {qCount > 0
                                  ? `📝 ${qCount}টি প্রশ্ন`
                                  : "⚠️ ০টি প্রশ্ন"}
                              </Badge>
                            </div>
                            <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                              <p>
                                🔑{" "}
                                <span className="font-mono text-slate-600 dark:text-slate-300">
                                  {s.examId}
                                </span>
                              </p>
                              <p>📅 {examDate.toLocaleString("bn-BD")}</p>
                              <p>
                                ⏱️ {s.durationMinutes} মিনিট · 📚 প্রস্তুতি:{" "}
                                {s.preparation?.length || 0}টি · 🚨 Max
                                Warnings: {s.maxWarnings ?? 3}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Quick Actions Row */}
                        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                          <button
                            onClick={() => {
                              setActiveTab("questions");
                              setQuestionFilterExamId(s.examId);
                              setQModal({
                                open: true,
                                defaultExamId: s.examId,
                              });
                            }}
                            className="text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 rounded-lg font-bold transition"
                          >
                            ➕ প্রশ্ন যোগ
                          </button>
                          <button
                            onClick={() =>
                              setUploadModal({
                                open: true,
                                type: "mcq",
                                defaultSubjectId: s.id,
                              })
                            }
                            className="text-[11px] bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 px-2.5 py-1.5 rounded-lg font-bold transition"
                          >
                            📥 বাল্ক
                          </button>
                          {!isLive && (
                            <button
                              onClick={() => setSubjectLiveNow(s)}
                              className="text-[11px] bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300 hover:bg-rose-100 px-2.5 py-1.5 rounded-lg font-bold transition"
                            >
                              🔴 লাইভ করুন
                            </button>
                          )}
                          <button
                            onClick={() => setSModal({ open: true, data: s })}
                            className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1.5 rounded-lg font-bold hover:bg-slate-200 transition ml-auto"
                          >
                            ✏️ এডিট
                          </button>
                          <button
                            onClick={() => duplicateSubject(s)}
                            className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1.5 rounded-lg font-bold hover:bg-slate-200 transition"
                          >
                            📄 কপি
                          </button>
                          <button
                            onClick={() =>
                              setConfirmModal({
                                open: true,
                                msg: `"${s.name}" বিষয়টি এবং এর অন্তর্গত সমস্ত প্রশ্ন চিরতরে মুছে ফেলবেন?`,
                                onOk: () => deleteSubject(s.id),
                              })
                            }
                            className="text-[11px] bg-slate-100 dark:bg-slate-800 text-rose-500 px-2.5 py-1.5 rounded-lg font-bold hover:bg-rose-50 dark:hover:bg-rose-900/30 transition"
                          >
                            🗑️ মুছুন
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ─── USERS TAB ─────────────────────────────────────────────── */}
            {activeTab === "users" && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                      🔍
                    </span>
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="নাম বা ইমেইল দিয়ে খুঁজুন..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <select
                    value={userClassFilter}
                    onChange={(e) => setUserClassFilter(e.target.value)}
                    className="sm:w-48 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">সব ক্লাস ({users.length})</option>
                    <option value="__none__">⚠️ ক্লাস সেট নাই</option>
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        ক্লাস {getClassDisplayLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredUsers.map((u) => (
                    <div
                      key={u.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between"
                    >
                      <div className="flex items-start gap-3">
                        {u.photoURL ? (
                          <img
                            src={u.photoURL}
                            alt=""
                            className="w-11 h-11 rounded-full object-cover shrink-0 ring-2 ring-slate-100 dark:ring-slate-800"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-sm font-bold text-white shrink-0">
                            {u.name?.charAt(0)?.toUpperCase() || "?"}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                              {u.name || "অজানা"}
                            </p>
                            {u.isAdmin && (
                              <Badge color="bg-violet-50 dark:bg-violet-400/10 text-violet-700 dark:text-violet-300">
                                Admin
                              </Badge>
                            )}
                            {!u.isAdmin && !u.studentClass && (
                              <Badge color="bg-rose-50 dark:bg-rose-400/10 text-rose-600 dark:text-rose-400">
                                ⚠️ ক্লাস নাই
                              </Badge>
                            )}
                            {u.hiddenFromLeaderboard && (
                              <Badge color="bg-amber-50 dark:bg-amber-400/10 text-amber-700 dark:text-amber-300">
                                🚫 Hidden
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">
                            {u.email}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              ⭐ {u.total_score || 0} pts
                            </span>
                            <button
                              onClick={() =>
                                setScoreModal({ open: true, user: u })
                              }
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 transition"
                            >
                              ✏️ স্কোর পরিবর্তন
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 mt-2">
                            <label className="text-[11px] font-bold text-slate-400 shrink-0">
                              🎓 ক্লাস:
                            </label>
                            <select
                              value={u.studentClass || ""}
                              onChange={(e) =>
                                updateUserClass(u, e.target.value)
                              }
                              className="text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2 py-1 focus:outline-none focus:border-indigo-400"
                            >
                              <option value="">— নির্ধারণ করুন —</option>
                              {CLASS_OPTIONS.map((c) => (
                                <option key={c} value={c}>
                                  ক্লাস {getClassDisplayLabel(c)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <button
                          onClick={() =>
                            setConfirmModal({
                              open: true,
                              msg: u.isAdmin
                                ? `${u.name} এর Admin রোল বাতিল করবেন?`
                                : `${u.name} কে Admin রোল প্রদান করবেন?`,
                              onOk: () => toggleAdmin(u),
                            })
                          }
                          className={`text-[11px] px-2.5 py-1.5 rounded-lg font-bold transition ${
                            u.isAdmin
                              ? "bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                          }`}
                        >
                          {u.isAdmin ? "🛡️ Admin সরান" : "🛡️ Admin করুন"}
                        </button>
                        <button
                          onClick={() =>
                            setRetakeModal({ open: true, user: u })
                          }
                          className="text-[11px] px-2.5 py-1.5 rounded-lg font-bold bg-slate-100 dark:bg-slate-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100 transition"
                        >
                          🔄 Retake দিন
                        </button>
                        <button
                          onClick={() =>
                            setConfirmModal({
                              open: true,
                              msg: u.hiddenFromLeaderboard
                                ? `${u.name} কে আবার লিডারবোর্ডে দেখাতে চান?`
                                : `${u.name} কে লিডারবোর্ড থেকে লুকাতে চান?`,
                              onOk: () => toggleLeaderboard(u),
                            })
                          }
                          className={`text-[11px] px-2.5 py-1.5 rounded-lg font-bold transition ${
                            u.hiddenFromLeaderboard
                              ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                              : "bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400"
                          }`}
                        >
                          {u.hiddenFromLeaderboard
                            ? "🏆 দেখান"
                            : "🚫 লুকান"}
                        </button>
                        <button
                          onClick={() =>
                            setConfirmModal({
                              open: true,
                              msg: `${u.name} এর মোট স্কোর ০ (শূন্য) করতে চান?`,
                              onOk: () => resetScore(u),
                            })
                          }
                          className="text-[11px] bg-slate-100 dark:bg-slate-800 text-rose-500 px-2.5 py-1.5 rounded-lg font-bold hover:bg-rose-50 transition ml-auto"
                        >
                          স্কোর ০
                        </button>
                        <button
                          onClick={() =>
                            setConfirmModal({
                              open: true,
                              msg: `সতর্কবার্তা! ${u.name} এর সম্পূর্ণ প্রোফাইল রিসেট হবে — সব পরীক্ষার রেকর্ড ও স্কোর চিরতরে মুছে যাবে। নিশ্চিত?`,
                              onOk: () => resetUserProfile(u),
                            })
                          }
                          className="text-[11px] bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 px-2.5 py-1.5 rounded-lg font-bold hover:bg-rose-100 transition"
                        >
                          🔁 ফুল রিসেট
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ─── RESULTS TAB ───────────────────────────────────────────── */}
            {activeTab === "results" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="text-center p-2">
                    <p className="text-xl font-extrabold font-mono text-indigo-600 dark:text-indigo-400">
                      {attempts.length}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                      মোট সাবমিশন
                    </p>
                  </div>
                  <div className="text-center p-2">
                    <p className="text-xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                      {
                        attempts.filter(
                          (a) => a.total > 0 && a.score / a.total >= 0.7
                        ).length
                      }
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                      পাস (≥৭০%)
                    </p>
                  </div>
                  <div className="text-center p-2">
                    <p className="text-xl font-extrabold font-mono text-violet-500">
                      {avgScore}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                      গড় স্কোর
                    </p>
                  </div>
                  <div className="text-center p-2">
                    <p className="text-xl font-extrabold font-mono text-rose-500">
                      {flaggedCount}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                      🚩 ফ্ল্যাগড
                    </p>
                  </div>
                </div>

                {/* Filters & Export */}
                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                      🔍
                    </span>
                    <input
                      value={resultSearch}
                      onChange={(e) => setResultSearch(e.target.value)}
                      placeholder="শিক্ষার্থীর নাম বা ইমেইল খুঁজুন..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <select
                    value={resultExamFilter}
                    onChange={(e) => setResultExamFilter(e.target.value)}
                    className="sm:w-52 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">সব পরীক্ষা</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.examId}>
                        {s.name} ({s.examId})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => setResultFlaggedOnly((v) => !v)}
                    className={`text-xs font-bold px-3 py-2 rounded-xl border transition ${
                      resultFlaggedOnly
                        ? "bg-rose-500 border-rose-500 text-white"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    🚩 ফ্ল্যাগড
                  </button>
                  <button
                    onClick={exportResultsCsv}
                    className="text-xs font-bold px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  >
                    📤 Export CSV
                  </button>
                </div>

                <div className="space-y-3">
                  {filteredAttempts.map((a) => {
                    const pct =
                      a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
                    const passed = pct >= 70;
                    return (
                      <div
                        key={a.id}
                        className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 shadow-sm ${
                          a.flaggedForCheating
                            ? "border-rose-300 dark:border-rose-800"
                            : "border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                                {a.displayName || a.email}
                              </p>
                              {a.flaggedForCheating && (
                                <Badge color="bg-rose-50 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300">
                                  🚩 ফ্ল্যাগড ({a.violationCount ?? 0} সতর্কতা)
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 truncate">
                              {a.email}
                            </p>
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              <p>
                                📋{" "}
                                <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                                  {subjectByExamId[a.examId]?.name || a.examId}
                                </span>
                              </p>
                              <p>
                                🕐{" "}
                                {a.timestamp?.toDate?.()?.toLocaleString("bn-BD") ||
                                  "—"}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`text-lg font-extrabold font-mono ${
                                passed
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-500"
                              }`}
                            >
                              {a.score}/{a.total}
                            </p>
                            <Badge
                              color={
                                passed
                                  ? "bg-emerald-50 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-400"
                                  : "bg-rose-50 dark:bg-rose-400/10 text-rose-600 dark:text-rose-400"
                              }
                            >
                              {pct}%
                            </Badge>
                          </div>
                        </div>
                        <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${
                              passed ? "bg-emerald-500" : "bg-rose-400"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <button
                          onClick={() =>
                            setConfirmModal({
                              open: true,
                              msg: "এই শিক্ষার্থীর Attempt রেকর্ডটি চিরতরে মুছে ফেলবেন? (লাইফটাইম স্কোর কমে যাবে)",
                              onOk: () => deleteAttempt(a.id, a.uid, a.score),
                            })
                          }
                          className="mt-3 text-[11px] text-rose-500 font-bold px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition"
                        >
                          🗑️ এই Attempt-টি মুছুন
                        </button>
                      </div>
                    );
                  })}
                  {filteredAttempts.length === 0 && (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
                      কোনো ফলাফল পাওয়া যায়নি।
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ─── SETTINGS TAB ──────────────────────────────────────────── */}
            {activeTab === "settings" && (
              <div className="space-y-4 max-w-xl">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">
                    📢 নোটিশ বোর্ড আপডেট
                  </h3>
                  <textarea
                    value={notice}
                    onChange={(e) => setNotice(e.target.value)}
                    rows={3}
                    placeholder="শিক্ষার্থীদের ড্যাশবোর্ডে দেখানোর জন্য গুরুত্বপূর্ণ নোটিশ লিখুন..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                  />
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={saveNotice}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5 rounded-xl transition active:scale-95"
                    >
                      সেভ নোটিশ
                    </button>
                    <button
                      onClick={async () => {
                        setNotice("");
                        await setDoc(doc(db, "settings", "notice"), {
                          text: "",
                        });
                        showToast("নোটিশ ক্লিয়ার করা হয়েছে ✅");
                      }}
                      className="text-xs font-bold text-rose-500 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 transition"
                    >
                      মুছে ফেলুন
                    </button>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-0.5">
                    🎯 Current Active Exam ID
                  </h3>
                  <p className="text-[11px] text-slate-400 mb-3">
                    Legacy fallback — কুইজ পেজে সরাসরি সাবজেক্ট না থাকলে এটি লোড হয়।
                  </p>
                  <input
                    value={examConfigId}
                    onChange={(e) => setExamConfigId(e.target.value)}
                    placeholder="যেমন: math_2026"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3 text-sm font-mono focus:outline-none focus:border-indigo-500 mb-3"
                  />
                  <button
                    onClick={saveExamConfig}
                    className="w-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold py-2.5 rounded-xl transition active:scale-95"
                  >
                    অ্যাক্টিভ এক্সাম আইডি সেভ করুন
                  </button>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-950/50 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400 mb-1">
                    ⚠️ বিপজ্জনক এলাকা (Danger Zone)
                  </h3>
                  <p className="text-[11px] text-slate-400 mb-4">
                    সতর্কতা: এটি সমস্ত নিবন্ধিত ইউজারের লাইফটাইম স্কোর ০ করে দেবে।
                  </p>
                  <button
                    onClick={() =>
                      setConfirmModal({
                        open: true,
                        msg: "সতর্কবার্তা! সমস্ত নিবন্ধিত ইউজারের স্কোর সম্পূর্ণ ০ হয়ে যাবে! নিশ্চিতভাবে লিডারবোর্ড রিসেট করতে চান?",
                        onOk: resetLeaderboard,
                      })
                    }
                    className="w-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold py-3 rounded-xl transition active:scale-95"
                  >
                    🔁 সকল ইউজারের স্কোর রিসেট করুন
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      {qModal.open && (
        <QuestionModal
          initial={qModal.data}
          defaultExamId={qModal.defaultExamId}
          subjects={subjects}
          onSave={saveQuestion}
          onClose={() => setQModal({ open: false })}
        />
      )}
      {sModal.open && (
        <SubjectModal
          initial={sModal.data}
          existingSubjects={subjects}
          onSave={saveSubject}
          onClose={() => setSModal({ open: false })}
        />
      )}
      {retakeModal.open && retakeModal.user && (
        <RetakeModal
          user={retakeModal.user}
          subjects={subjects}
          onConfirmReset={(examId) =>
            resetSubjectScore(retakeModal.user as UserData, examId)
          }
          onClose={() => setRetakeModal({ open: false })}
        />
      )}
      {scoreModal.open && scoreModal.user && (
        <ScoreEditModal
          user={scoreModal.user}
          onConfirm={(val) => updateUserScore(scoreModal.user as UserData, val)}
          onClose={() => setScoreModal({ open: false })}
        />
      )}
      {uploadModal?.open && (
        <SmartUploadModal
          type={uploadModal.type}
          subjects={subjects}
          defaultSubjectId={uploadModal.defaultSubjectId}
          onClose={() => setUploadModal(null)}
          onSuccess={() =>
            fetchTab(uploadModal.type === "mcq" ? "questions" : "subjects")
          }
          showToast={showToast}
        />
      )}
    </div>
  );
}

// ─── Score Edit Modal ─────────────────────────────────────────────────────────
function ScoreEditModal({
  user,
  onConfirm,
  onClose,
}: {
  user: UserData;
  onConfirm: (newScore: number) => void;
  onClose: () => void;
}) {
  const [val, setVal] = useState(String(user.total_score || 0));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
            ✏️ {user.name}-এর স্কোর পরিবর্তন
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-lg"
          >
            ✕
          </button>
        </div>
        <div>
          <input
            type="number"
            min={0}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-3 text-lg font-mono font-bold text-center focus:outline-none focus:border-indigo-500"
          />
          <div className="flex gap-2 mt-2 justify-center">
            {[-5, -1, 1, 5, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() =>
                  setVal(String(Math.max(0, (Number(val) || 0) + d)))
                }
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-indigo-100 transition"
              >
                {d > 0 ? `+${d}` : d}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm"
          >
            বাতিল
          </button>
          <button
            onClick={() => {
              onConfirm(Number(val) || 0);
              onClose();
            }}
            className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm"
          >
            সেভ করুন
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Retake Access Modal ──────────────────────────────────────────────────────
function RetakeModal({
  user,
  subjects,
  onConfirmReset,
  onClose,
}: {
  user: UserData;
  subjects: Subject[];
  onConfirmReset: (examId: string) => void;
  onClose: () => void;
}) {
  const [selectedExamId, setSelectedExamId] = useState(
    subjects[0]?.examId || ""
  );

  const selectedSubjectName =
    subjects.find((s) => s.examId === selectedExamId)?.name || selectedExamId;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-slate-800 dark:text-slate-100">
            🔄 {user.name} কে Retake দিন
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 text-xl hover:text-slate-600"
          >
            ✕
          </button>
        </div>
        <div className="p-4 space-y-3">
          <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
            কোন বিষয়ে আবার পরীক্ষা দেওয়ার সুযোগ দিতে চান? *
          </label>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3 text-sm focus:outline-none focus:border-indigo-400"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.examId}>
                {s.name} · ক্লাস {getClassDisplayLabel(s.classLevel)} ({s.examId})
              </option>
            ))}
          </select>
          {subjects.length > 0 && (
            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-400/10 border border-rose-200 dark:border-rose-900 rounded-lg p-2.5">
              ⚠️ নিশ্চিত করলে &ldquo;{selectedSubjectName}&rdquo; বিষয়ে{" "}
              {user.name}-এর আগের স্কোর সাথে সাথে মুছে যাবে এবং সে নতুন করে
              পরীক্ষা দিতে পারবে।
            </p>
          )}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={() => {
                if (!selectedExamId) return;
                onConfirmReset(selectedExamId);
                onClose();
              }}
              disabled={subjects.length === 0}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm disabled:opacity-60"
            >
              রিসেট নিশ্চিত করুন ✓
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
