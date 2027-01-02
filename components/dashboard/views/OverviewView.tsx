"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_ENABLED } from "@/lib/authConfig";
import { getClassDisplayLabel } from "@/lib/quizUtils";
import type { PublicDashboardData } from "@/lib/serverData";
import {
  formatCountdown,
  formatExamDate,
  getBadgeProgress,
  getExamTimeMs,
  useDashboardData,
  type DashboardSubject,
} from "@/hooks/useDashboardData";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";
import { Avatar } from "@/components/dashboard/ui/Avatar";
import { StatCard } from "@/components/dashboard/ui/StatCard";
import { StatusBadge } from "@/components/dashboard/ui/StatusBadge";
import { EmptyState } from "@/components/dashboard/ui/EmptyState";
import { OverviewSkeleton } from "@/components/dashboard/ui/LoadingSkeleton";
import { ProfileEditModal } from "@/components/dashboard/ui/ProfileEditModal";
import { PreparationModal } from "@/components/dashboard/PreparationModal";
import {
  IconArrowRight,
  IconAward,
  IconBookOpen,
  IconCalendar,
  IconClock,
  IconExams,
  IconLeaderboard,
  IconStar,
  IconTarget,
} from "@/components/ui/Icons";

export default function OverviewView({
  initialData,
}: {
  initialData: PublicDashboardData;
}) {
  const router = useRouter();
  const data = useDashboardData(initialData);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [prepSubject, setPrepSubject] = useState<DashboardSubject | null>(null);

  // Preserve auto-prompting new students to select their class when AUTH_ENABLED
  useEffect(() => {
    if (
      AUTH_ENABLED &&
      !data.loading &&
      data.userData &&
      !data.userData.isAdmin &&
      !data.userData.studentClass
    ) {
      const raf = requestAnimationFrame(() => setIsProfileOpen(true));
      return () => cancelAnimationFrame(raf);
    }
  }, [data.loading, data.userData]);

  // Auto-close preparation modal once countdown expires
  useEffect(() => {
    if (!prepSubject) return;
    if (getExamTimeMs(prepSubject.examDate) - data.now <= 0) {
      const raf = requestAnimationFrame(() => setPrepSubject(null));
      return () => cancelAnimationFrame(raf);
    }
  }, [data.now, prepSubject]);

  const { current: currentBadge, next: nextBadge, progress: badgeProgress } =
    getBadgeProgress(data.totalScore);

  const featuredLive = data.classSubjects.find(
    (s) =>
      getExamTimeMs(s.examDate) - data.now <= 0 &&
      !data.attemptedExamIds.has(s.examId)
  );
  const featuredUpcoming = data.classSubjects.find(
    (s) => getExamTimeMs(s.examDate) - data.now > 0
  );
  const featuredExam = featuredLive || featuredUpcoming || null;
  const featuredIsLive = Boolean(featuredLive);
  const featuredDiff = featuredExam
    ? getExamTimeMs(featuredExam.examDate) - data.now
    : 0;
  const featuredPrepCount = featuredExam?.preparation?.length || 0;

  return (
    <DashboardShell
      activeNavId="overview"
      pageTitle="ওভারভিউ"
      pageSubtitle="সারসংক্ষেপ ও আজকের ফোকাস"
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
        <OverviewSkeleton />
      ) : (
        <div className="space-y-6">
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

          {/* A. Compact Welcome Header */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center gap-4 min-w-0">
              <Avatar
                src={data.userData?.photoURL}
                name={data.userData?.name}
                size="lg"
              />
              <div className="min-w-0">
                <h2
                  className="truncate text-[20px] sm:text-[22px] font-semibold tracking-tight text-foreground"
                  suppressHydrationWarning
                >
                  {data.greeting}, {data.userData?.name?.split(" ")[0] || "শিক্ষার্থী"}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                  {data.userData?.studentClass ? (
                    <span className="inline-flex items-center rounded-md bg-surface-muted px-2 py-0.5 text-[12px] font-medium text-foreground">
                      Class {getClassDisplayLabel(data.userData.studentClass)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-surface-muted px-2 py-0.5 text-[12px] font-medium text-foreground">
                      {data.isAdminUser ? "Admin Preview" : "Student"}
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{currentBadge.label}</span>
                </div>
              </div>
            </div>

            {/* Real Score-Tier Goal Progress */}
            <div className="w-full sm:w-64 shrink-0">
              <div className="flex items-center justify-between text-[12px] mb-1.5">
                <span className="font-medium text-muted">
                  {nextBadge ? `পরবর্তী লক্ষ্য: ${nextBadge.label}` : "সর্বোচ্চ স্তর অর্জিত"}
                </span>
                <span className="font-mono font-semibold text-accent tabular-nums">
                  {nextBadge
                    ? `আর ${Math.max(nextBadge.min - data.totalScore, 0)}`
                    : data.totalScore}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{ width: `${badgeProgress}%` }}
                />
              </div>
            </div>
          </section>

          {/* B. Quick Statistics (4 cards, no fake trend data) */}
          <section
            aria-label="প্রধান পরিসংখ্যান"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
          >
            <StatCard
              label="মোট স্কোর"
              value={data.totalScore}
              accent="accent"
              icon={<IconStar width={18} height={18} />}
            />
            <StatCard
              label="মোট পরীক্ষা"
              value={data.totalAttempts}
              accent="default"
              icon={<IconExams width={18} height={18} />}
            />
            <StatCard
              label="সঠিক উত্তরের হার"
              value={`${data.accuracyRate}%`}
              accent="success"
              icon={<IconTarget width={18} height={18} />}
            />
            <StatCard
              label="বর্তমান অবস্থান"
              value={data.myRank ? `#${data.myRank}` : "—"}
              accent="warning"
              icon={<IconLeaderboard width={18} height={18} />}
            />
          </section>

          {/* C. Featured Examination + D. Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* C. Featured Examination */}
            <section className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] sm:text-[18px] font-semibold text-foreground">
                  নির্বাচিত পরীক্ষা
                </h3>
                <Link
                  href="/dashboard/exams"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:text-accent-hover transition-colors"
                >
                  সব পরীক্ষা
                  <IconArrowRight width={14} height={14} />
                </Link>
              </div>

              {featuredExam ? (
                <div className="flex flex-1 flex-col justify-between rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs gap-4">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-muted">
                          ক্লাস {getClassDisplayLabel(featuredExam.classLevel)}
                        </p>
                        <h4 className="mt-1 text-[18px] sm:text-[20px] font-semibold leading-snug text-foreground">
                          {featuredExam.name}
                        </h4>
                      </div>
                      <StatusBadge status={featuredIsLive ? "live" : "upcoming"} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <IconClock width={15} height={15} />
                        সময়কাল: {featuredExam.durationMinutes || 30} মিনিট
                      </span>
                      {formatExamDate(featuredExam.examDate) && (
                        <span className="inline-flex items-center gap-1.5">
                          <IconCalendar width={15} height={15} />
                          {formatExamDate(featuredExam.examDate)}
                        </span>
                      )}
                      {!featuredIsLive && (
                        <span className="inline-flex items-center gap-1.5 font-mono font-medium text-accent tabular-nums">
                          শুরু হতে বাকি: {formatCountdown(featuredDiff)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {featuredIsLive ? (
                      <button
                        type="button"
                        onClick={() =>
                          router.push(`/quiz?subject=${featuredExam.examId}`)
                        }
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                      >
                        পরীক্ষা দিন
                        <IconArrowRight width={15} height={15} />
                      </button>
                    ) : featuredPrepCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setPrepSubject(featuredExam)}
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                      >
                        <IconBookOpen width={15} height={15} />
                        প্রস্তুতি নিন ({featuredPrepCount})
                      </button>
                    ) : (
                      <Link
                        href="/dashboard/exams"
                        className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-[14px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                      >
                        বিস্তারিত দেখুন
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <EmptyState
                  compact
                  className="flex-1"
                  title="এখনো কোনো নির্বাচিত পরীক্ষা নেই"
                  description="সব উপলব্ধ পরীক্ষা দেখতে পরীক্ষাসমূহ সেকশনে যান।"
                  action={
                    <Link
                      href="/dashboard/exams"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                    >
                      পরীক্ষাসমূহ দেখুন
                    </Link>
                  }
                />
              )}
            </section>

            {/* D. Recent Activity (strictly real backend attempts only) */}
            <section className="lg:col-span-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] sm:text-[18px] font-semibold text-foreground">
                  সাম্প্রতিক কার্যক্রম
                </h3>
                <Link
                  href="/dashboard/leaderboard"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:text-accent-hover transition-colors"
                >
                  লিডারবোর্ড
                  <IconArrowRight width={14} height={14} />
                </Link>
              </div>

              {data.recentAttempts.length > 0 ? (
                <div className="flex-1 rounded-2xl border border-border bg-surface divide-y divide-border shadow-xs">
                  {data.recentAttempts.map((attempt) => {
                    const pct =
                      attempt.total > 0
                        ? Math.round((attempt.score / attempt.total) * 100)
                        : 0;
                    const label =
                      data.subjectNameByExamId[attempt.examId] || attempt.examId;
                    return (
                      <div
                        key={attempt.examId}
                        className="flex items-center justify-between gap-3 px-4 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted">
                            <IconAward width={15} height={15} />
                          </div>
                          <p className="truncate text-[14px] font-medium text-foreground">
                            {label}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-[13px] font-semibold tabular-nums ${
                            pct >= 70
                              ? "text-success"
                              : pct >= 40
                              ? "text-warning"
                              : "text-danger"
                          }`}
                        >
                          {attempt.score}/{attempt.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  compact
                  className="flex-1"
                  title="কোনো সাম্প্রতিক পরীক্ষা নেই"
                  description="আপনি পরীক্ষায় অংশ নিলে আপনার ফলাফল এখানে প্রদর্শিত হবে।"
                />
              )}
            </section>
          </div>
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
