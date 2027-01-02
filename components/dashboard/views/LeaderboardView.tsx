"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_ENABLED } from "@/lib/authConfig";
import { getClassDisplayLabel } from "@/lib/quizUtils";
import type { PublicDashboardData } from "@/lib/serverData";
import { useDashboardData } from "@/hooks/useDashboardData";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";
import { Avatar } from "@/components/dashboard/ui/Avatar";
import { EmptyState } from "@/components/dashboard/ui/EmptyState";
import { LeaderboardSkeleton } from "@/components/dashboard/ui/LoadingSkeleton";
import { ProfileEditModal } from "@/components/dashboard/ui/ProfileEditModal";
import { IconLeaderboard } from "@/components/ui/Icons";

export default function LeaderboardView({
  initialData,
}: {
  initialData: PublicDashboardData;
}) {
  const router = useRouter();
  const data = useDashboardData(initialData);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const top3 = data.leaderboard.slice(0, 3);
  const rest = data.leaderboard.slice(3);

  // Visual podium order on tablet/desktop: 2nd | 1st | 3rd
  const podiumOrder = top3.length === 3 ? [1, 0, 2] : top3.map((_, i) => i);

  return (
    <DashboardShell
      activeNavId="leaderboard"
      pageTitle="Leaderboard"
      pageSubtitle="সেরা শিক্ষার্থীদের র‍্যাঙ্কিং"
      theme={data.theme}
      onToggleTheme={data.toggleTheme}
      userName={data.userData?.name}
      userEmail={data.user?.email ?? undefined}
      userPhotoURL={data.userData?.photoURL}
      isAdmin={data.isAdminUser}
      authEnabled={AUTH_ENABLED}
      notice={data.notice}
      onOpenProfile={() => setIsProfileOpen(true)}
      onGoAdmin={() => router.push("/admin")}
      onLogout={data.handleLogout}
    >
      {data.loading ? (
        <LeaderboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-foreground">
                Leaderboard
              </h2>
              <p className="mt-1 text-[14px] text-muted">
                মোট স্কোরের ভিত্তিতে শীর্ষ শিক্ষার্থীদের তালিকা।
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-muted shadow-xs">
              <IconLeaderboard width={14} height={14} className="text-warning" />
              Top 20
            </span>
          </section>

          {data.error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-[13px] text-danger">
              <span>{data.error}</span>
              <button
                type="button"
                onClick={data.refresh}
                className="shrink-0 rounded-lg border border-danger/30 bg-surface px-3 py-1.5 text-[12px] font-semibold text-danger hover:bg-surface-muted transition-colors"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          {data.leaderboard.length === 0 ? (
            <EmptyState
              title="এখনো কোনো র‍্যাঙ্কিং ডেটা পাওয়া যায়নি।"
              description="শিক্ষার্থীরা পরীক্ষায় অংশ নিলে এখানে শীর্ষ তালিকা প্রদর্শিত হবে।"
            />
          ) : (
            <>
              {/* Top 3 Podium — clean, refined cards (not game-like) */}
              <section
                aria-label="শীর্ষ ৩ জন শিক্ষার্থী"
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
              >
                {podiumOrder.map((origIdx) => {
                  const leader = top3[origIdx];
                  if (!leader) return null;
                  const rank = origIdx + 1;
                  const isFirst = rank === 1;
                  const isMe = Boolean(data.user?.uid && leader.id === data.user.uid);

                  return (
                    <button
                      key={leader.id}
                      type="button"
                      onClick={() => router.push(`/profile/${leader.id}`)}
                      className={`flex flex-col items-center rounded-2xl border bg-surface p-5 text-center shadow-xs transition-all duration-150 hover:shadow-sm ${
                        isFirst
                          ? "border-warning/50 sm:py-7 order-first sm:order-none"
                          : "border-border hover:border-border-strong"
                      } ${isMe ? "ring-2 ring-accent/40" : ""}`}
                    >
                      <span
                        className={`mb-3 inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          isFirst
                            ? "bg-warning-soft text-warning"
                            : "bg-surface-muted text-muted"
                        }`}
                      >
                        #{rank}
                      </span>
                      <Avatar
                        src={leader.photoURL}
                        name={leader.name}
                        size={isFirst ? "xl" : "lg"}
                      />
                      <p className="mt-3 max-w-full truncate text-[15px] font-semibold text-foreground">
                        {leader.name || "শিক্ষার্থী"}
                        {isMe ? " (আমি)" : ""}
                      </p>
                      {leader.studentClass && (
                        <p className="mt-0.5 text-[12px] text-muted">
                          Class {getClassDisplayLabel(leader.studentClass)}
                        </p>
                      )}
                      <p className="mt-3 font-mono text-[20px] font-semibold text-foreground tabular-nums">
                        {leader.total_score ?? 0}
                      </p>
                      <p className="text-[11px] text-muted">pts</p>
                    </button>
                  );
                })}
              </section>

              {/* Current user rank banner (only when ranked outside top 3) */}
              {data.myRank && data.myRank > 3 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 text-[13px]">
                  <span className="font-medium text-foreground">
                    আপনার বর্তমান অবস্থান
                  </span>
                  <span className="font-mono font-semibold text-accent tabular-nums">
                    #{data.myRank}
                  </span>
                </div>
              )}

              {/* Ranking List (#4+) */}
              {rest.length > 0 && (
                <section
                  aria-label="অন্যান্য শিক্ষার্থীদের তালিকা"
                  className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-border px-4 sm:px-5 py-3 text-[12px] font-semibold text-muted">
                    <div className="flex items-center gap-4">
                      <span className="w-8 text-center">Rank</span>
                      <span>Student</span>
                    </div>
                    <span>Score</span>
                  </div>

                  <div className="divide-y divide-border">
                    {rest.map((leader, idx) => {
                      const rank = idx + 4;
                      const isMe = Boolean(
                        data.user?.uid && leader.id === data.user.uid
                      );
                      return (
                        <button
                          key={leader.id}
                          type="button"
                          onClick={() => router.push(`/profile/${leader.id}`)}
                          className={`flex w-full items-center justify-between gap-3 px-4 sm:px-5 py-3 text-left transition-colors ${
                            isMe
                              ? "bg-accent-soft/70 hover:bg-accent-soft"
                              : "hover:bg-surface-muted/70"
                          }`}
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <span className="w-8 shrink-0 text-center font-mono text-[13px] font-semibold text-muted tabular-nums">
                              {rank}
                            </span>
                            <Avatar
                              src={leader.photoURL}
                              name={leader.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p
                                className={`truncate text-[14px] font-medium ${
                                  isMe ? "text-accent font-semibold" : "text-foreground"
                                }`}
                              >
                                {leader.name || "শিক্ষার্থী"}
                                {isMe ? " (আমি)" : ""}
                              </p>
                              {leader.studentClass && (
                                <p className="text-[12px] text-muted">
                                  Class {getClassDisplayLabel(leader.studentClass)}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[14px] font-semibold text-foreground tabular-nums">
                            {leader.total_score ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {isProfileOpen && (
        <ProfileEditModal
          initialName={data.userData?.name || ""}
          initialClass={data.userData?.studentClass || ""}
          initialPhotoURL={data.userData?.photoURL || null}
          isAdmin={data.isAdminUser}
          onClose={() => setIsProfileOpen(false)}
          onSave={data.handleUpdateProfile}
        />
      )}
    </DashboardShell>
  );
}
