"use client";

import { getClassDisplayLabel } from "@/lib/quizUtils";
import {
  formatCountdown,
  formatExamDate,
  getExamTimeMs,
  type AttemptSummary,
  type DashboardSubject,
} from "@/hooks/useDashboardData";
import { StatusBadge } from "@/components/dashboard/ui/StatusBadge";
import {
  IconArrowRight,
  IconBookOpen,
  IconCalendar,
  IconClock,
} from "@/components/ui/Icons";

type ExamCardProps = {
  subject: DashboardSubject;
  now: number;
  prevAttempt?: AttemptSummary;
  onStartExam: (examId: string) => void;
  onOpenPreparation: (subject: DashboardSubject) => void;
};

export function ExamCard({
  subject,
  now,
  prevAttempt,
  onStartExam,
  onOpenPreparation,
}: ExamCardProps) {
  const examTime = getExamTimeMs(subject.examDate);
  const diff = examTime - now;
  const isLive = diff <= 0;
  const isDone = Boolean(prevAttempt);
  const prepCount = subject.preparation?.length || 0;
  const prevPct =
    prevAttempt && prevAttempt.total > 0
      ? Math.round((prevAttempt.score / prevAttempt.total) * 100)
      : 0;

  const statusVariant = isDone ? "completed" : isLive ? "live" : "upcoming";
  const dateText = formatExamDate(subject.examDate);

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-150 hover:border-border-strong hover:shadow-sm">
      <div className="space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-semibold leading-snug text-foreground">
              {subject.name}
            </h3>
            <p className="mt-0.5 text-[12px] text-muted">
              ক্লাস {getClassDisplayLabel(subject.classLevel)}
            </p>
          </div>
          <StatusBadge status={statusVariant} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <IconClock width={14} height={14} />
            {subject.durationMinutes || 30} মিনিট
          </span>
          {dateText && (
            <span className="inline-flex items-center gap-1.5">
              <IconCalendar width={14} height={14} />
              {dateText}
            </span>
          )}
        </div>

        {/* Status Summary Well */}
        <div className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-[13px]">
          {isDone && prevAttempt ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">পূর্ববর্তী স্কোর</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  prevPct >= 70
                    ? "text-success"
                    : prevPct >= 40
                    ? "text-warning"
                    : "text-danger"
                }`}
              >
                {prevAttempt.score}/{prevAttempt.total} ({prevPct}%)
              </span>
            </div>
          ) : isLive ? (
            <p className="font-medium text-danger">
              পরীক্ষা চলছে — এখনই অংশ নিতে পারবেন
            </p>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">শুরু হতে বাকি</span>
              <span className="font-mono font-semibold text-accent tabular-nums">
                {formatCountdown(diff)}
              </span>
            </div>
          )}
        </div>

        {prepCount > 0 && !isLive && (
          <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
            <IconBookOpen width={14} height={14} className="text-accent" />
            {prepCount}টি প্রস্তুতি প্রশ্ন উপলব্ধ
          </p>
        )}
      </div>

      {/* Actions (preserving exact existing exam business rules) */}
      <div className="mt-5 flex items-center gap-2">
        {!isLive && prepCount > 0 && (
          <button
            type="button"
            onClick={() => onOpenPreparation(subject)}
            className="h-9 flex-1 rounded-xl border border-border bg-surface px-3 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
          >
            প্রস্তুতি নিন
          </button>
        )}

        <button
          type="button"
          onClick={() => onStartExam(subject.examId)}
          disabled={!isLive}
          className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-medium transition-colors ${
            !isLive
              ? "cursor-not-allowed bg-surface-muted text-muted"
              : isDone
              ? "border border-border bg-surface text-foreground hover:bg-surface-muted"
              : "bg-accent text-accent-foreground hover:bg-accent-hover shadow-xs"
          }`}
        >
          <span>
            {!isLive ? "অপেক্ষা করুন" : isDone ? "প্র্যাকটিস" : "পরীক্ষা দিন"}
          </span>
          {isLive && !isDone && <IconArrowRight width={14} height={14} />}
        </button>
      </div>
    </article>
  );
}
