"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_ENABLED } from "@/lib/authConfig";
import { getClassDisplayLabel } from "@/lib/quizUtils";
import type { PublicDashboardData } from "@/lib/serverData";
import {
  formatCountdown,
  getExamTimeMs,
  useDashboardData,
  type DashboardSubject,
} from "@/hooks/useDashboardData";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";
import { SearchField } from "@/components/dashboard/ui/SearchField";
import { FilterTabs, type FilterTabItem } from "@/components/dashboard/ui/FilterTabs";
import { ExamCard } from "@/components/dashboard/ui/ExamCard";
import { EmptyState } from "@/components/dashboard/ui/EmptyState";
import { ExamsSkeleton } from "@/components/dashboard/ui/LoadingSkeleton";
import { ProfileEditModal } from "@/components/dashboard/ui/ProfileEditModal";
import { PreparationModal } from "@/components/dashboard/PreparationModal";

type StatusFilter = "all" | "live" | "upcoming" | "completed";

export default function ExaminationsView({
  initialData,
}: {
  initialData: PublicDashboardData;
}) {
  const router = useRouter();
  const data = useDashboardData(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [prepSubject, setPrepSubject] = useState<DashboardSubject | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Auto-close preparation modal once countdown expires
  useEffect(() => {
    if (!prepSubject) return;
    if (getExamTimeMs(prepSubject.examDate) - data.now <= 0) {
      const raf = requestAnimationFrame(() => setPrepSubject(null));
      return () => cancelAnimationFrame(raf);
    }
  }, [data.now, prepSubject]);

  const counts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    let completed = 0;
    for (const s of data.classSubjects) {
      const isDone = data.attemptedExamIds.has(s.examId);
      const isLive = getExamTimeMs(s.examDate) - data.now <= 0;
      if (isDone) completed++;
      else if (isLive) live++;
      else upcoming++;
    }
    return {
      all: data.classSubjects.length,
      live,
      upcoming,
      completed,
    };
  }, [data.attemptedExamIds, data.classSubjects, data.now]);

  const filterItems: FilterTabItem<StatusFilter>[] = [
    { id: "all", label: "সব", count: counts.all },
    { id: "live", label: "Live", count: counts.live },
    { id: "upcoming", label: "Upcoming", count: counts.upcoming },
    { id: "completed", label: "Completed", count: counts.completed },
  ];

  const filteredSubjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    return data.classSubjects.filter((s) => {
      if (term && !s.name.toLowerCase().includes(term)) return false;
      if (statusFilter === "all") return true;
      const isDone = data.attemptedExamIds.has(s.examId);
      const isLive = getExamTimeMs(s.examDate) - data.now <= 0;
      if (statusFilter === "live") return isLive && !isDone;
      if (statusFilter === "upcoming") return !isLive;
      if (statusFilter === "completed") return isDone;
      return true;
    });
  }, [data.attemptedExamIds, data.classSubjects, data.now, search, statusFilter]);

  const hasFilters = Boolean(search.trim()) || statusFilter !== "all";

  return (
    <DashboardShell
      activeNavId="examinations"
      pageTitle="পরীক্ষাসমূহ"
      pageSubtitle="সকল শ্রেণি ও বিষয়ের পরীক্ষা"
      theme={data.theme}
      onToggleTheme={data.toggleTheme}
      userName={data.userData?.name}
      userEmail={data.user?.email ?? undefined}
      userPhotoURL={data.userData?.photoURL}
      isAdmin={data.isAdminUser}
      authEnabled={AUTH_ENABLED}
      notice={data.notice}
      onOpenProfile={() => setIsProfileOpen(true)}
      onGoAdmin={() => router.push("/admin")}
      onLogout={data.handleLogout}
    >
      {data.loading ? (
        <ExamsSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Header summary */}
          <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-foreground">
                পরীক্ষাসমূহ
              </h2>
              <p className="mt-1 text-[14px] text-muted">
                আপনার জন্য উপলব্ধ লাইভ, আসন্ন ও সম্পন্ন পরীক্ষাসমূহ এখান থেকে দেখুন।
              </p>
            </div>
            {data.classSubjects.length > 0 && (
              <span className="inline-flex w-fit items-center rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-muted shadow-xs">
                মোট পরীক্ষা:{" "}
                <strong className="ml-1 font-mono text-foreground tabular-nums">
                  {data.classSubjects.length}
                </strong>
              </span>
            )}
          </section>

          {data.error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-[13px] text-danger">
              <span>{data.error}</span>
              <button
                type="button"
                onClick={data.refresh}
                className="shrink-0 rounded-lg border border-danger/30 bg-surface px-3 py-1.5 text-[12px] font-semibold text-danger hover:bg-surface-muted transition-colors"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          {/* Class Tabs (verified admins or read-only public preview browsing) */}
          {data.canBrowseAllClasses && data.sortedClasses.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {data.sortedClasses.map((cls) => {
                const active = data.selectedClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => data.setSelectedClass(cls)}
                    className={`shrink-0 rounded-xl border px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "border-accent bg-accent-soft text-accent font-semibold"
                        : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
                    }`}
                  >
                    {cls === "অন্যান্য"
                      ? cls
                      : `ক্লাস ${getClassDisplayLabel(cls)}`}
                  </button>
                );
              })}
            </div>
          )}

          {/* Search & Status Filters */}
          <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="বিষয় বা পরীক্ষার নাম খুঁজুন..."
              className="lg:max-w-sm"
            />
            <FilterTabs
              items={filterItems}
              activeId={statusFilter}
              onChange={setStatusFilter}
              ariaLabel="পরীক্ষার অবস্থা অনুযায়ী ফিল্টার"
            />
          </section>

          {/* Content */}
          {!data.canBrowseAllClasses && !data.userData?.studentClass ? (
            <EmptyState
              title="ক্লাস নির্বাচন করা হয়নি"
              description="আপনার ক্লাসের পরীক্ষাসমূহ দেখতে প্রোফাইল থেকে ক্লাস নির্বাচন করুন।"
              action={
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(true)}
                  className="inline-flex h-10 items-center rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors"
                >
                  ক্লাস নির্বাচন করুন
                </button>
              }
            />
          ) : data.classSubjects.length === 0 ? (
            <EmptyState title="এখনো কোনো পরীক্ষা পাওয়া যায়নি।" />
          ) : filteredSubjects.length === 0 ? (
            <EmptyState
              title="আপনার অনুসন্ধানের সঙ্গে মেলে এমন পরীক্ষা পাওয়া যায়নি।"
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                    className="inline-flex h-9 items-center rounded-xl border border-border bg-surface px-4 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                  >
                    ফিল্টার রিসেট করুন
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div
              className={`grid gap-4 ${
                filteredSubjects.length === 1
                  ? "grid-cols-1 max-w-3xl"
                  : filteredSubjects.length === 2
                  ? "grid-cols-1 md:grid-cols-2"
                  : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
              }`}
            >
              {filteredSubjects.map((subject) => (
                <ExamCard
                  key={subject.id}
                  subject={subject}
                  now={data.now}
                  prevAttempt={data.attemptByExamId[subject.examId]}
                  onStartExam={(examId) => router.push(`/quiz?subject=${examId}`)}
                  onOpenPreparation={setPrepSubject}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {isProfileOpen && (
        <ProfileEditModal
          initialName={data.userData?.name || ""}
          initialClass={data.userData?.studentClass || ""}
          initialPhotoURL={data.userData?.photoURL || null}
          isAdmin={data.isAdminUser}
          onClose={() => setIsProfileOpen(false)}
          onSave={data.handleUpdateProfile}
        />
      )}

      {prepSubject && (
        <PreparationModal
          subjectName={prepSubject.name}
          items={prepSubject.preparation}
          countdownText={formatCountdown(
            getExamTimeMs(prepSubject.examDate) - data.now
          )}
          onClose={() => setPrepSubject(null)}
        />
      )}
    </DashboardShell>
  );
}
