"use client";

import { IconClose, IconSearch } from "@/components/ui/Icons";

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
};

export function SearchField({
  value,
  onChange,
  placeholder = "বিষয় বা পরীক্ষার নাম খুঁজুন...",
  ariaLabel = "পরীক্ষা খুঁজুন",
  className = "",
}: SearchFieldProps) {
  return (
    <div className={`relative w-full ${className}`}>
      <IconSearch
        width={16}
        height={16}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-10 w-full rounded-xl border border-border bg-surface pl-10 pr-9 text-[14px] text-foreground placeholder:text-muted/80 shadow-xs transition-colors focus:border-accent focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="অনুসন্ধান মুছুন"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
        >
          <IconClose width={14} height={14} />
        </button>
      )}
    </div>
  );
}
