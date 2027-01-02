import type { ReactNode } from "react";

type StatCardProps = {
  label: string;
  value: string | number;
  icon: ReactNode;
  accent?: "default" | "accent" | "success" | "warning";
  helper?: string;
};

const ICON_TONE = {
  default: "bg-surface-muted text-muted",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
};

export function StatCard({
  label,
  value,
  icon,
  accent = "default",
  helper,
}: StatCardProps) {
  return (
    <div className="flex h-full flex-col justify-center rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-xs transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <p className="text-[12px] sm:text-[13px] font-medium leading-snug text-muted">
            {label}
          </p>
          <p className="mt-2 font-mono text-[22px] sm:text-[26px] font-semibold leading-none tracking-tight text-foreground tabular-nums">
            {value}
          </p>
          {helper && (
            <p className="mt-2 text-[12px] text-muted truncate">{helper}</p>
          )}
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ICON_TONE[accent]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
