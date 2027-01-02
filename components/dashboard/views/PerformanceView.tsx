"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_ENABLED } from "@/lib/authConfig";
import type { PublicDashboardData } from "@/lib/serverData";
import {
  getBadgeProgress,
  getExamTimeMs,
  useDashboardData,
  type AttemptSummary,
} from "@/hooks/useDashboardData";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";
import { StatCard } from "@/components/dashboard/ui/StatCard";
import { EmptyState } from "@/components/dashboard/ui/EmptyState";
import { PerformanceSkeleton } from "@/components/dashboard/ui/LoadingSkeleton";
import { ProfileEditModal } from "@/components/dashboard/ui/ProfileEditModal";
import {
  IconAlertCircle,
  IconArrowRight,
  IconAward,
  IconExams,
  IconLeaderboard,
  IconPerformance,
  IconStar,
  IconTarget,
} from "@/components/ui/Icons";

type EnrichedAttempt = AttemptSummary & {
  title: string;
  timestampMs: number;
  accuracy: number;
  dateLabel: string;
};

function formatAttemptDate(timestampMs: number): string {
  if (!timestampMs || Number.isNaN(timestampMs)) return "তারিখ সংরক্ষিত নেই";
  return new Date(timestampMs).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

function formatShortDate(timestampMs: number): string {
  if (!timestampMs || Number.isNaN(timestampMs)) return "—";
  return new Date(timestampMs).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Dhaka",
  });
}

function ScoreTrendChart({ attempts }: { attempts: EnrichedAttempt[] }) {
  // Use up to the latest 12 chronological attempts for a clean, readable chart
  const series = attempts.slice(-12);
  const width = 640;
  const height = 220;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const points = series.map((item, idx) => {
    const x =
      series.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (series.length - 1)) * chartW;
    const clamped = Math.max(0, Math.min(100, item.accuracy));
    const y = padTop + chartH - (clamped / 100) * chartH;
    return { x, y, item };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
          padTop + chartH
        ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(
          1
        )} Z`
      : "";

  const yTicks = [0, 50, 100];

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="পরীক্ষা অনুযায়ী সঠিক উত্তরের হারের ট্রেন্ড চার্ট"
      >
        <defs>
          <linearGradient id="perfTrendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Grid lines & Y-axis labels */}
        {yTicks.map((tick) => {
          const y = padTop + chartH - (tick / 100) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border)"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--foreground-secondary)"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Area & Line */}
        {areaPath && <path d={areaPath} fill="url(#perfTrendFill)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data points */}
        {points.map((p, idx) => (
          <g key={`${p.item.examId}-${idx}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r="4.5"
              fill="var(--surface)"
              stroke="var(--accent)"
              strokeWidth="2.25"
            >
              <title>{`${p.item.title}: ${p.item.score}/${p.item.total} (${p.item.accuracy}%)`}</title>
            </circle>
          </g>
        ))}

        {/* X-axis sparse labels */}
        {points.map((p, idx) => {
          const showLabel =
            series.length <= 6 || idx === 0 || idx === series.length - 1 || idx === Math.floor(series.length / 2);
          if (!showLabel) return null;
          return (
            <text
              key={`lbl-${p.item.examId}-${idx}`}
              x={p.x}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="var(--foreground-secondary)"
            >
              {p.item.timestampMs
                ? formatShortDate(p.item.timestampMs)
                : `#${idx + 1}`}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function PerformanceView({
  initialData,
}: {
  initialData: PublicDashboardData;
}) {
  const router = useRouter();
  const data = useDashboardData(initialData);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const enrichedAttempts = useMemo<EnrichedAttempt[]>(() => {
    return data.attemptsList.map((a) => {
      const ts = getExamTimeMs(a.timestamp);
      const safeTs = Number.isFinite(ts) ? ts : 0;
      const accuracy = a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
      return {
        ...a,
        title: data.subjectNameByExamId[a.examId] || a.examId || "নামহীন পরীক্ষা",
        timestampMs: safeTs,
        accuracy,
        dateLabel: formatAttemptDate(safeTs),
      };
    });
  }, [data.attemptsList, data.subjectNameByExamId]);

  const newestFirstAttempts = useMemo(
    () => [...enrichedAttempts].sort((a, b) => b.timestampMs - a.timestampMs),
    [enrichedAttempts]
  );

  const chronologicalValidAttempts = useMemo(
    () =>
      [...enrichedAttempts]
        .filter((a) => a.total > 0)
        .sort((a, b) => a.timestampMs - b.timestampMs),
    [enrichedAttempts]
  );

  const bestAttempt = useMemo(() => {
    if (chronologicalValidAttempts.length === 0) return null;
    return chronologicalValidAttempts.reduce((best, curr) =>
      curr.accuracy > best.accuracy ? curr : best
    );
  }, [chronologicalValidAttempts]);

  const totalAnsweredScore = useMemo(
    () => enrichedAttempts.reduce((sum, a) => sum + (a.score || 0), 0),
    [enrichedAttempts]
  );

  const computedAccuracy =
    data.totalQuestionsSum > 0
      ? Math.round((totalAnsweredScore / data.totalQuestionsSum) * 100)
      : null;

  const { current: currentBadge, next: nextBadge, progress: badgeProgress } =
    getBadgeProgress(data.totalScore);

  const hasAttempts = newestFirstAttempts.length > 0;
  const hasTrendData = chronologicalValidAttempts.length >= 2;
  const isGuestPreview = !AUTH_ENABLED || data.user?.uid === "guest";

  return (
    <DashboardShell
      activeNavId="performance"
      pageTitle="পারফরম্যান্স"
      pageSubtitle="ব্যক্তিগত ফলাফল ও অগ্রগতি"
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
        <PerformanceSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-foreground">
                পারফরম্যান্স
              </h2>
              <p className="mt-1 text-[14px] text-muted">
                আপনার প্রকৃত পরীক্ষার ফলাফল, সঠিক উত্তরের হার ও অগ্রগতির সারসংক্ষেপ।
              </p>
            </div>
            <Link
              href="/dashboard/exams"
              className="inline-flex h-9 w-fit items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors shadow-xs"
            >
              পরীক্ষাসমূহ দেখুন
              <IconArrowRight width={14} height={14} />
            </Link>
          </section>

          {/* Error banner */}
          {data.error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-[13px] text-danger">
              <div className="flex items-start gap-2.5">
                <IconAlertCircle width={16} height={16} className="mt-0.5 shrink-0" />
                <span>{data.error}</span>
              </div>
              <button
                type="button"
                onClick={data.refresh}
                className="shrink-0 rounded-lg border border-danger/30 bg-surface px-3 py-1.5 text-[12px] font-semibold text-danger hover:bg-surface-muted transition-colors"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          {/* Honest notice in Public Preview Mode */}
          {isGuestPreview && !hasAttempts && (
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 text-[13px] text-muted shadow-xs">
              <IconAlertCircle
                width={16}
                height={16}
                className="mt-0.5 shrink-0 text-accent"
              />
              <p className="leading-relaxed">
                বর্তমানে <span className="font-medium text-foreground">পাবলিক প্রিভিউ মোড</span> সক্রিয় রয়েছে।
                ব্যক্তিগত পরীক্ষার ইতিহাস ও স্কোর ট্রেন্ড দেখার জন্য শিক্ষার্থীর অ্যাকাউন্টে লগইন প্রয়োজন।
                কোনো নকল বা অনুমানভিত্তিক পরিসংখ্যান এখানে দেখানো হচ্ছে না।
              </p>
            </div>
          )}

          {/* 4 Key Metrics */}
          <section
            aria-label="পারফরম্যান্স পরিসংখ্যান"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
          >
            <StatCard
              label="মোট স্কোর"
              value={data.totalScore}
              accent="accent"
              icon={<IconStar width={18} height={18} />}
            />
            <StatCard
              label="অংশগ্রহণকৃত পরীক্ষা"
              value={data.totalAttempts}
              accent="default"
              icon={<IconExams width={18} height={18} />}
            />
            <StatCard
              label="সঠিক উত্তরের হার"
              value={computedAccuracy !== null ? `${computedAccuracy}%` : "—"}
              accent="success"
              icon={<IconTarget width={18} height={18} />}
              helper={
                data.totalQuestionsSum > 0
                  ? `${totalAnsweredScore}/${data.totalQuestionsSum}টি প্রশ্ন`
                  : undefined
              }
            />
            <StatCard
              label="বর্তমান অবস্থান"
              value={data.myRank ? `#${data.myRank}` : "—"}
              accent="warning"
              icon={<IconLeaderboard width={18} height={18} />}
            />
          </section>

          {/* Trend Chart + Progress Summary (Only show chart when real history exists) */}
          {hasAttempts ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Trend Chart */}
              <section className="lg:col-span-7 flex flex-col rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[16px] sm:text-[17px] font-semibold text-foreground">
                      স্কোর ও অ্যাকুরেসি ট্রেন্ড
                    </h3>
                    <p className="mt-0.5 text-[12px] text-muted">
                      পরীক্ষা অনুযায়ী সঠিক উত্তরের হার (%)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-1 font-mono text-[11px] font-medium text-muted">
                    {Math.min(chronologicalValidAttempts.length, 12)}টি পরীক্ষা
                  </span>
                </div>

                {hasTrendData ? (
                  <div className="mt-auto">
                    <ScoreTrendChart attempts={chronologicalValidAttempts} />
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-4 py-10 text-center">
                    <IconPerformance
                      width={22}
                      height={22}
                      className="mb-2 text-muted"
                    />
                    <p className="text-[14px] font-medium text-foreground">
                      ট্রেন্ড দেখানোর জন্য আরও ডেটা প্রয়োজন
                    </p>
                    <p className="mt-1 max-w-xs text-[12px] text-muted">
                      অন্তত ২টি পরীক্ষায় অংশ নিলে এখানে প্রকৃত অগ্রগতির গ্রাফ প্রদর্শিত হবে।
                    </p>
                  </div>
                )}
              </section>

              {/* Accuracy & Progress Breakdown */}
              <section className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs">
                <div className="space-y-4">
                  <h3 className="text-[16px] sm:text-[17px] font-semibold text-foreground">
                    পারফরম্যান্স সারসংক্ষেপ
                  </h3>

                  {/* Overall Accuracy Bar */}
                  <div className="rounded-xl border border-border bg-background/60 p-4">
                    <div className="flex items-center justify-between text-[13px] mb-2">
                      <span className="font-medium text-muted">গড় সঠিক হার</span>
                      <span className="font-mono font-semibold text-success tabular-nums">
                        {computedAccuracy !== null ? `${computedAccuracy}%` : "—"}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-success transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, computedAccuracy ?? 0))}%`,
                        }}
                      />
                    </div>
                    {data.totalQuestionsSum > 0 && (
                      <p className="mt-2 text-[12px] text-muted">
                        মোট {data.totalQuestionsSum}টি প্রশ্নের মধ্যে {totalAnsweredScore}টি সঠিক উত্তর।
                      </p>
                    )}
                  </div>

                  {/* Next Badge Progress */}
                  <div className="rounded-xl border border-border bg-background/60 p-4">
                    <div className="flex items-center justify-between gap-2 text-[13px] mb-2">
                      <span className="font-medium text-muted">
                        {nextBadge
                          ? `পরবর্তী স্তর: ${nextBadge.label}`
                          : "সর্বোচ্চ স্তর অর্জিত"}
                      </span>
                      <span className="shrink-0 font-mono text-[12px] font-semibold text-accent tabular-nums">
                        {nextBadge
                          ? `আর ${Math.max(nextBadge.min - data.totalScore, 0)}`
                          : data.totalScore}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${badgeProgress}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[12px] text-muted">
                      বর্তমান স্তর: <span className="font-medium text-foreground">{currentBadge.label}</span>
                    </p>
                  </div>
                </div>

                {/* Best Exam Result */}
                {bestAttempt && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/60 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                        <IconAward width={16} height={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-muted">
                          সেরা ফলাফল
                        </p>
                        <p className="truncate text-[13px] font-semibold text-foreground">
                          {bestAttempt.title}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[14px] font-semibold text-success tabular-nums">
                      {bestAttempt.accuracy}%
                    </span>
                  </div>
                )}
              </section>
            </div>
          ) : (
            <EmptyState
              icon={<IconPerformance width={22} height={22} />}
              title="এখনো কোনো পরীক্ষার ফলাফল পাওয়া যায়নি।"
              description="আপনি পরীক্ষায় অংশ নিলে এখানে আপনার মোট স্কোর, অ্যাকুরেসি ট্রেন্ড এবং পূর্ববর্তী ফলাফলের তালিকা প্রদর্শিত হবে।"
              action={
                <Link
                  href="/dashboard/exams"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                >
                  পরীক্ষা শুরু করুন
                  <IconArrowRight width={15} height={15} />
                </Link>
              }
            />
          )}

          {/* Exam History Table / Compact Rows */}
          {hasAttempts && (
            <section
              aria-label="পূর্ববর্তী পরীক্ষার ফলাফল"
              className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 sm:px-5 py-3.5">
                <div>
                  <h3 className="text-[16px] font-semibold text-foreground">
                    পূর্ববর্তী ফলাফল
                  </h3>
                  <p className="text-[12px] text-muted">
                    সকল অংশগ্রহণকৃত পরীক্ষার ইতিহাস
                  </p>
                </div>
                <span className="rounded-lg bg-surface-muted px-2.5 py-1 font-mono text-[12px] font-medium text-muted">
                  মোট {newestFirstAttempts.length}
                </span>
              </div>

              {/* Desktop Table Header */}
              <div className="hidden sm:grid sm:grid-cols-12 items-center border-b border-border bg-background/50 px-5 py-2.5 text-[12px] font-semibold text-muted">
                <span className="col-span-5">পরীক্ষার নাম</span>
                <span className="col-span-3">তারিখ</span>
                <span className="col-span-2 text-right">স্কোর</span>
                <span className="col-span-2 text-right">সঠিক হার</span>
              </div>

              <div className="divide-y divide-border">
                {newestFirstAttempts.map((attempt) => {
                  const toneClass =
                    attempt.accuracy >= 70
                      ? "bg-success-soft text-success"
                      : attempt.accuracy >= 40
                      ? "bg-warning-soft text-warning"
                      : "bg-danger-soft text-danger";

                  return (
                    <div
                      key={`${attempt.examId}-${attempt.timestampMs}`}
                      className="flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-2 sm:gap-3 px-4 sm:px-5 py-3.5 hover:bg-surface-muted/50 transition-colors"
                    >
                      <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted">
                          <IconAward width={15} height={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-medium text-foreground">
                            {attempt.title}
                          </p>
                          <p className="sm:hidden text-[12px] text-muted">
                            {attempt.dateLabel}
                          </p>
                        </div>
                      </div>

                      <p className="hidden sm:block sm:col-span-3 truncate text-[13px] text-muted">
                        {attempt.dateLabel}
                      </p>

                      <div className="sm:col-span-4 flex items-center justify-between sm:grid sm:grid-cols-2 gap-2 pl-11 sm:pl-0">
                        <span className="sm:text-right font-mono text-[13px] font-semibold text-foreground tabular-nums">
                          {attempt.score}/{attempt.total}
                        </span>
                        <span className="sm:justify-self-end">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums ${toneClass}`}
                          >
                            {attempt.total > 0 ? `${attempt.accuracy}%` : "—"}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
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
    </DashboardShell>
  );
}
