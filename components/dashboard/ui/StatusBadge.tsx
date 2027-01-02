export type ExamStatusVariant = "live" | "upcoming" | "completed";

type StatusBadgeProps = {
  status: ExamStatusVariant;
  label?: string;
};

const VARIANT_STYLES: Record<
  ExamStatusVariant,
  { container: string; dot: string; defaultLabel: string }
> = {
  live: {
    container: "bg-danger-soft text-danger border-danger/20",
    dot: "bg-danger animate-pulse",
    defaultLabel: "Live",
  },
  upcoming: {
    container: "bg-accent-soft text-accent border-accent/20",
    dot: "bg-accent",
    defaultLabel: "Upcoming",
  },
  completed: {
    container: "bg-success-soft text-success border-success/20",
    dot: "bg-success",
    defaultLabel: "Completed",
  },
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const style = VARIANT_STYLES[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${style.container}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {label || style.defaultLabel}
    </span>
  );
}
