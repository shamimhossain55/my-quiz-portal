"use client";

import Link from "next/link";
import { useEffect } from "react";
import {
  DASHBOARD_NAV_ITEMS,
  type DashboardNavId,
} from "@/lib/dashboardNav";
import {
  IconBrandMark,
  IconClose,
  IconExams,
  IconLeaderboard,
  IconOverview,
  IconPanelLeft,
  IconPerformance,
  IconProfile,
} from "@/components/ui/Icons";

type SidebarProps = {
  activeId: DashboardNavId;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

function renderNavIcon(id: DashboardNavId) {
  switch (id) {
    case "overview":
      return <IconOverview className="shrink-0" />;
    case "examinations":
      return <IconExams className="shrink-0" />;
    case "leaderboard":
      return <IconLeaderboard className="shrink-0" />;
    case "performance":
      return <IconPerformance className="shrink-0" />;
    case "profile":
      return <IconProfile className="shrink-0" />;
  }
}

export function Sidebar({
  activeId,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navContent = (isCompact: boolean, isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Row */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-border ${
          isCompact ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-xs">
            <IconBrandMark width={18} height={18} />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold leading-tight text-foreground">
                কুইজ পোর্টাল
              </p>
              <p className="truncate text-[11px] text-muted">Quiz Portal</p>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="মেনু বন্ধ করুন"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
          >
            <IconClose width={18} height={18} />
          </button>
        ) : (
          !isCompact && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="সাইডবার সংকুচিত করুন"
              title="সাইডবার সংকুচিত করুন"
              className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              <IconPanelLeft width={16} height={16} />
            </button>
          )
        )}
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="প্রধান নেভিগেশন"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        {!isCompact && (
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
            মেনু
          </p>
        )}

        {DASHBOARD_NAV_ITEMS.map((item) => {
          const isActive = item.id === activeId;
          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={isMobile ? onCloseMobile : undefined}
              title={isCompact ? `${item.label} (${item.labelEn})` : undefined}
              aria-current={isActive ? "page" : undefined}
              className={`group relative flex items-center rounded-xl text-[14px] font-medium transition-colors duration-150 ${
                isCompact
                  ? "h-10 w-10 mx-auto justify-center"
                  : "gap-3 px-3 py-2.5"
              } ${
                isActive
                  ? "bg-accent-soft text-accent font-semibold"
                  : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {isActive && !isCompact && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-accent"
                />
              )}
              {renderNavIcon(item.id)}
              {!isCompact && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Expand button when collapsed on desktop */}
      {isCompact && !isMobile && (
        <div className="border-t border-border p-3 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="সাইডবার প্রসারিত করুন"
            title="সাইডবার প্রসারিত করুন"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
          >
            <IconPanelLeft width={16} height={16} />
          </button>
        </div>
      )}

      {/* Subtle footer when expanded */}
      {!isCompact && (
        <div className="border-t border-border px-4 py-3">
          <p className="text-[11px] text-muted">
            © কুইজ পোর্টাল · শিক্ষার্থী ড্যাশবোর্ড
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface border-r border-border transition-[width] duration-200 ease-out ${
          collapsed ? "lg:w-[72px]" : "lg:w-[248px]"
        }`}
      >
        {navContent(collapsed, false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="নেভিগেশন মেনু"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[82vw] h-full bg-surface border-r border-border shadow-md">
            {navContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
