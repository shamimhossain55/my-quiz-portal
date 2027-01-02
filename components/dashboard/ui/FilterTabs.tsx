"use client";

export type FilterTabItem<T extends string> = {
  id: T;
  label: string;
  count?: number;
};

type FilterTabsProps<T extends string> = {
  items: FilterTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
};

export function FilterTabs<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel = "ফিল্টার",
}: FilterTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1.5"
    >
      {items.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
              active
                ? "border-accent bg-accent text-accent-foreground shadow-xs"
                : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums ${
                  active
                    ? "bg-white/20 text-accent-foreground"
                    : "bg-surface-muted text-muted"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
