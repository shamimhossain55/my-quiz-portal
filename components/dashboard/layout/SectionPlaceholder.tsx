"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { AUTH_ENABLED, GUEST_USER_PROFILE } from "@/lib/authConfig";
import type { DashboardNavId } from "@/lib/dashboardNav";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";

type SectionPlaceholderProps = {
  activeNavId: DashboardNavId;
  title: string;
  subtitle: string;
  phaseLabel: string;
  description: string;
};

const subscribeTheme = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener("quiz-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("quiz-theme-change", callback);
  };
};

const getThemeSnapshot = (): "light" | "dark" => {
  return localStorage.getItem("theme") === "dark" ? "dark" : "light";
};

const getServerThemeSnapshot = (): "light" | "dark" => "light";

/**
 * Minimal Phase 1 route shell so sidebar navigation never hits a 404
 * while keeping Phase 2 / Phase 3 screens unimplemented per PRD order.
 */
export function SectionPlaceholder({
  activeNavId,
  title,
  subtitle,
  phaseLabel,
  description,
}: SectionPlaceholderProps) {
  const router = useRouter();
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const [user, setUser] = useState<{ email?: string | null; uid?: string } | null>(
    !AUTH_ENABLED ? GUEST_USER_PROFILE : null
  );
  const [userData, setUserData] = useState<{
    name?: string;
    photoURL?: string | null;
    isAdmin?: boolean;
  } | null>(!AUTH_ENABLED ? GUEST_USER_PROFILE : null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (!AUTH_ENABLED) return;
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser?.uid) {
        router.push("/");
        return;
      }
      setUser({ uid: currentUser.uid, email: currentUser.email });
      try {
        const snap = await getDoc(doc(db, "users", currentUser.uid));
        if (snap.exists()) {
          setUserData(
            snap.data() as {
              name?: string;
              photoURL?: string;
              isAdmin?: boolean;
            }
          );
        }
      } catch (err) {
        console.error("Failed to load user profile in shell:", err);
      }
    });
    return () => unsub();
  }, [router]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    window.dispatchEvent(new Event("quiz-theme-change"));
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/");
  };

  return (
    <DashboardShell
      activeNavId={activeNavId}
      pageTitle={title}
      pageSubtitle={subtitle}
      theme={theme}
      onToggleTheme={toggleTheme}
      userName={userData?.name}
      userEmail={user?.email ?? undefined}
      userPhotoURL={userData?.photoURL}
      isAdmin={Boolean(userData?.isAdmin)}
      authEnabled={AUTH_ENABLED}
      onOpenProfile={() => router.push("/dashboard")}
      onGoAdmin={() => router.push("/admin")}
      onLogout={handleLogout}
    >
      <section className="rounded-2xl border border-border bg-surface p-6 sm:p-10 shadow-xs">
        <div className="max-w-lg space-y-3">
          <span className="inline-flex items-center rounded-lg border border-accent/25 bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent">
            {phaseLabel}
          </span>
          <h2 className="text-[20px] sm:text-[24px] font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="text-[14px] leading-relaxed text-muted">
            {description}
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-xl bg-accent px-4 py-2.5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors"
            >
              ওভারভিউতে ফিরে যান
            </Link>
          </div>
        </div>
      </section>
    </DashboardShell>
  );
}
