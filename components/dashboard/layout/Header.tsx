"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconChevronDown,
  IconGlobe,
  IconLogout,
  IconMenu,
  IconMoon,
  IconProfile,
  IconShield,
  IconSun,
} from "@/components/ui/Icons";

type HeaderProps = {
  title: string;
  subtitle?: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  userName?: string;
  userEmail?: string;
  userPhotoURL?: string | null;
  isAdmin?: boolean;
  authEnabled: boolean;
  onOpenProfile?: () => void;
  onGoAdmin?: () => void;
  onLogout?: () => void;
};

export function Header({
  title,
  subtitle,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  userName,
  userEmail,
  userPhotoURL,
  isAdmin,
  authEnabled,
  onOpenProfile,
  onGoAdmin,
  onLogout,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const initial = userName ? userName.charAt(0).toUpperCase() : "U";

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile drawer button + Current page context */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="নেভিগেশন মেনু খুলুন"
            className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-foreground hover:bg-surface-muted transition-colors"
          >
            <IconMenu width={18} height={18} />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-[16px] sm:text-[18px] font-semibold leading-tight text-foreground">
              {title}
            </h1>
            {subtitle && (
              <p className="hidden sm:block truncate text-[12px] text-muted mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Public Mode indicator (matches current AUTH_ENABLED behavior) */}
          {!authEnabled && (
            <span
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-success/25 bg-success-soft px-2.5 py-1.5 text-[12px] font-medium text-success"
              title="লগইন সাময়িকভাবে বন্ধ আছে — পাবলিক প্রিভিউ মোড সক্রিয়"
            >
              <IconGlobe width={14} height={14} />
              পাবলিক মোড
            </span>
          )}

          {/* Admin access (strictly permission-gated) */}
          {isAdmin && onGoAdmin && (
            <button
              type="button"
              onClick={onGoAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft px-2.5 sm:px-3 py-1.5 text-[12px] font-semibold text-accent hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <IconShield width={14} height={14} />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === "dark" ? "লাইট থিম চালু করুন" : "ডার্ক থিম চালু করুন"
            }
            title={theme === "dark" ? "লাইট থিম" : "ডার্ক থিম"}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
          >
            {theme === "dark" ? (
              <IconSun width={17} height={17} />
            ) : (
              <IconMoon width={17} height={17} />
            )}
          </button>

          {/* Profile Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="প্রোফাইল মেনু"
              className="flex items-center gap-2 rounded-xl border border-border bg-surface p-1 pr-2 hover:bg-surface-muted transition-colors"
            >
              {userPhotoURL ? (
                <img
                  src={userPhotoURL}
                  alt={userName || "প্রোফাইল ছবি"}
                  className="h-7 w-7 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-[12px] font-semibold text-accent">
                  {initial}
                </div>
              )}
              <span className="hidden sm:inline max-w-[110px] truncate text-[13px] font-medium text-foreground">
                {userName ? userName.split(" ")[0] : "অ্যাকাউন্ট"}
              </span>
              <IconChevronDown
                width={14}
                height={14}
                className="hidden sm:block text-muted"
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-border bg-surface p-1.5 shadow-md"
              >
                <div className="px-3 py-2 border-b border-border mb-1">
                  <p className="truncate text-[13px] font-semibold text-foreground">
                    {userName || "শিক্ষার্থী"}
                  </p>
                  {userEmail && (
                    <p className="truncate text-[12px] text-muted">
                      {userEmail}
                    </p>
                  )}
                </div>

                {onOpenProfile && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                  >
                    <IconProfile width={15} height={15} className="text-muted" />
                    প্রোফাইল সম্পাদনা
                  </button>
                )}

                {isAdmin && onGoAdmin && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onGoAdmin();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                  >
                    <IconShield width={15} height={15} className="text-muted" />
                    অ্যাডমিন প্যানেল
                  </button>
                )}

                {!authEnabled && (
                  <div className="md:hidden mt-1 border-t border-border pt-1.5 px-3 py-1.5 flex items-center gap-2 text-[12px] font-medium text-success">
                    <IconGlobe width={14} height={14} />
                    পাবলিক মোড সক্রিয়
                  </div>
                )}

                {authEnabled && onLogout && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-border px-3 pt-2.5 pb-2 text-[13px] font-medium text-danger hover:bg-danger-soft transition-colors"
                  >
                    <IconLogout width={15} height={15} />
                    লগআউট
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
