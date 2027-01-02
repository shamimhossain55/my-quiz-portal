"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { resolveActiveNav, type DashboardNavId } from "@/lib/dashboardNav";
import { Sidebar } from "@/components/dashboard/layout/Sidebar";
import { Header } from "@/components/dashboard/layout/Header";
import { IconBell } from "@/components/ui/Icons";

type DashboardShellProps = {
  children: ReactNode;
  activeNavId?: DashboardNavId;
  pageTitle?: string;
  pageSubtitle?: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  userName?: string;
  userEmail?: string;
  userPhotoURL?: string | null;
  isAdmin?: boolean;
  authEnabled: boolean;
  notice?: string | null;
  onOpenProfile?: () => void;
  onGoAdmin?: () => void;
  onLogout?: () => void;
};

export function DashboardShell({
  children,
  activeNavId,
  pageTitle,
  pageSubtitle,
  theme,
  onToggleTheme,
  userName,
  userEmail,
  userPhotoURL,
  isAdmin,
  authEnabled,
  notice,
  onOpenProfile,
  onGoAdmin,
  onLogout,
}: DashboardShellProps) {
  const pathname = usePathname() || "/dashboard";
  const resolvedNav = resolveActiveNav(pathname);
  const currentNavId = activeNavId || resolvedNav.id;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <Sidebar
        activeId={currentNavId}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={pageTitle || resolvedNav.label}
          subtitle={pageSubtitle || resolvedNav.description}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          userName={userName}
          userEmail={userEmail}
          userPhotoURL={userPhotoURL}
          isAdmin={isAdmin}
          authEnabled={authEnabled}
          onOpenProfile={onOpenProfile}
          onGoAdmin={onGoAdmin}
          onLogout={onLogout}
        />

        {notice && (
          <div className="border-b border-warning/30 bg-warning-soft px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1280px] items-start gap-2.5">
              <IconBell
                width={15}
                height={15}
                className="mt-0.5 shrink-0 text-warning"
              />
              <p className="text-[13px] leading-relaxed text-foreground">
                <span className="font-semibold">নোটিশ: </span>
                {notice}
              </p>
            </div>
          </div>
        )}

        <main className="flex-1 w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
