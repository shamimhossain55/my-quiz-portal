"use client";

type AvatarProps = {
  src?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

const SIZE_MAP = {
  sm: "h-8 w-8 text-[12px]",
  md: "h-10 w-10 text-[14px]",
  lg: "h-12 w-12 text-[16px]",
  xl: "h-16 w-16 text-[20px]",
};

export function Avatar({ src, name, size = "md", className = "" }: AvatarProps) {
  const initial = name?.trim() ? name.trim().charAt(0).toUpperCase() : "U";
  const sizeClass = SIZE_MAP[size];

  if (src) {
    return (
      <img
        src={src}
        alt={name ? `${name} এর ছবি` : "প্রোফাইল ছবি"}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-border ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} shrink-0 rounded-full bg-accent-soft text-accent font-semibold flex items-center justify-center ring-1 ring-border ${className}`}
    >
      {initial}
    </div>
  );
}
