"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_ENABLED } from "@/lib/authConfig";
import { CLASS_OPTIONS, getClassDisplayLabel } from "@/lib/quizUtils";
import type { PublicDashboardData } from "@/lib/serverData";
import {
  getBadgeProgress,
  useDashboardData,
} from "@/hooks/useDashboardData";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";
import { Avatar } from "@/components/dashboard/ui/Avatar";
import { ProfileSkeleton } from "@/components/dashboard/ui/LoadingSkeleton";
import { ProfileEditModal } from "@/components/dashboard/ui/ProfileEditModal";
import {
  IconAlertCircle,
  IconArrowRight,
  IconCamera,
  IconCheckCircle,
  IconEdit,
  IconGlobe,
  IconGraduationCap,
  IconLogout,
  IconMail,
  IconShield,
} from "@/components/ui/Icons";

type ProfileFormProps = {
  initialName: string;
  initialClass: string;
  initialPhotoURL: string | null;
  email?: string;
  isAdmin: boolean;
  isGuestPreview: boolean;
  onSave: (payload: {
    name: string;
    studentClass?: string;
    photoURL?: string | null;
  }) => Promise<{ ok: boolean; message?: string }>;
  onSuccess: (message: string) => void;
};

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_DIM = 512;
        let { width, height } = img;
        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas error"));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = () => reject(new Error("ছবি লোড হয়নি"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("ফাইল পড়া যায়নি"));
    reader.readAsDataURL(file);
  });
}

function ProfileEditForm({
  initialName,
  initialClass,
  initialPhotoURL,
  email,
  isAdmin,
  isGuestPreview,
  onSave,
  onSuccess,
}: ProfileFormProps) {
  const [name, setName] = useState(initialName);
  const [studentClass, setStudentClass] = useState(initialClass);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initialPhotoURL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDirty =
    name.trim() !== initialName.trim() ||
    studentClass !== initialClass ||
    photoPreview !== initialPhotoURL;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("দয়া করে একটি বৈধ ছবি ফাইল নির্বাচন করুন।");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      const compressed = await compressImage(file);
      setPhotoPreview(compressed);
      setError(null);
    } catch {
      setError("ছবি প্রসেস করতে সমস্যা হয়েছে। অন্য একটি ছবি চেষ্টা করুন।");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleReset = () => {
    setName(initialName);
    setStudentClass(initialClass);
    setPhotoPreview(initialPhotoURL);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("আপনার নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
      return;
    }
    if (!isAdmin && !studentClass && !isGuestPreview) {
      setError("দয়া করে আপনার ক্লাস নির্বাচন করুন।");
      return;
    }

    setSaving(true);
    setError(null);
    const result = await onSave({
      name: trimmedName,
      studentClass: studentClass || undefined,
      photoURL: photoPreview,
    });
    setSaving(false);

    if (!result.ok) {
      setError(result.message || "প্রোফাইল আপডেট ব্যর্থ হয়েছে।");
      return;
    }

    onSuccess(
      isGuestPreview
        ? "পাবলিক প্রিভিউতে তথ্য সাময়িকভাবে আপডেট হয়েছে।"
        : "প্রোফাইল সফলভাবে আপডেট হয়েছে।"
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-5"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <IconEdit width={15} height={15} />
          </div>
          <div>
            <h3 className="text-[16px] font-semibold text-foreground">
              প্রোফাইল তথ্য সম্পাদনা
            </h3>
            <p className="text-[12px] text-muted">
              শুধুমাত্র ব্যাকএন্ড-সমর্থিত তথ্য পরিবর্তনযোগ্য
            </p>
          </div>
        </div>
      </div>

      {/* Avatar Upload Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative w-fit">
          <Avatar src={photoPreview} name={name || initialName} size="xl" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="প্রোফাইল ছবি পরিবর্তন করুন"
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-foreground shadow-xs hover:bg-accent-hover transition-colors"
          >
            <IconCamera width={14} height={14} />
          </button>
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-[14px] font-medium text-foreground">প্রোফাইল ছবি</p>
          <p className="text-[12px] text-muted">
            JPG, PNG বা WebP। ছবি স্বয়ংক্রিয়ভাবে কম্প্রেস করে সংরক্ষিত হবে।
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-1 inline-flex h-8 items-center rounded-lg border border-border bg-background px-3 text-[12px] font-medium text-foreground hover:bg-surface-muted transition-colors"
          >
            ছবি নির্বাচন করুন
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          <IconAlertCircle width={16} height={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Editable Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label
            htmlFor="profile-name"
            className="mb-1.5 block text-[13px] font-medium text-foreground"
          >
            পূর্ণ নাম
          </label>
          <input
            id="profile-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="আপনার নাম লিখুন"
            className="h-10 w-full rounded-xl border border-border bg-background px-3.5 text-[14px] text-foreground placeholder:text-muted/80 focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="profile-class"
            className="mb-1.5 block text-[13px] font-medium text-foreground"
          >
            ক্লাস {!isAdmin && !isGuestPreview && <span className="text-danger">*</span>}
          </label>
          <select
            id="profile-class"
            required={!isAdmin && !isGuestPreview}
            value={studentClass}
            onChange={(e) => {
              setStudentClass(e.target.value);
              if (error) setError(null);
            }}
            className="h-10 w-full rounded-xl border border-border bg-background px-3 text-[14px] text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">— ক্লাস নির্বাচন করুন —</option>
            {CLASS_OPTIONS.map((c) => (
              <option key={c} value={c}>
                ক্লাস {getClassDisplayLabel(c)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="profile-email"
            className="mb-1.5 block text-[13px] font-medium text-foreground"
          >
            ইমেইল (পরিবর্তনযোগ্য নয়)
          </label>
          <input
            id="profile-email"
            type="email"
            value={email || ""}
            disabled
            placeholder="সংরক্ষিত নেই"
            className="h-10 w-full rounded-xl border border-border bg-surface-muted px-3.5 text-[14px] text-muted cursor-not-allowed"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-border">
        <button
          type="button"
          onClick={handleReset}
          disabled={!isDirty || saving}
          className="h-10 rounded-xl border border-border bg-surface px-4 text-[14px] font-medium text-foreground hover:bg-surface-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          রিসেট করুন
        </button>
        <button
          type="submit"
          disabled={saving || !isDirty}
          className="h-10 rounded-xl bg-accent px-5 text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
        >
          {saving ? "সেভ হচ্ছে..." : "পরিবর্তন সেভ করুন"}
        </button>
      </div>
    </form>
  );
}

export default function ProfileView({
  initialData,
}: {
  initialData: PublicDashboardData;
}) {
  const router = useRouter();
  const data = useDashboardData(initialData);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isGuestPreview = !AUTH_ENABLED || data.user?.uid === "guest";
  const canViewPublicProfile = Boolean(
    data.user?.uid && data.user.uid !== "guest"
  );
  const { current: currentBadge } = getBadgeProgress(data.totalScore);

  const formKey = [
    data.user?.uid ?? "guest",
    data.userData?.name ?? "",
    data.userData?.studentClass ?? "",
    data.userData?.photoURL ?? "",
  ].join("|");

  return (
    <DashboardShell
      activeNavId="profile"
      pageTitle="প্রোফাইল"
      pageSubtitle="অ্যাকাউন্ট ও শিক্ষার্থীর তথ্য"
      theme={data.theme}
      onToggleTheme={data.toggleTheme}
      userName={data.userData?.name}
      userEmail={data.user?.email ?? undefined}
      userPhotoURL={data.userData?.photoURL}
      isAdmin={data.isAdminUser}
      authEnabled={AUTH_ENABLED}
      notice={data.notice}
      onOpenProfile={() => setIsModalOpen(true)}
      onGoAdmin={() => router.push("/admin")}
      onLogout={data.handleLogout}
    >
      {data.loading ? (
        <ProfileSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <section>
            <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-foreground">
              প্রোফাইল
            </h2>
            <p className="mt-1 text-[14px] text-muted">
              আপনার শিক্ষার্থীর তথ্য, ক্লাস এবং অ্যাকাউন্ট সেটিংস পরিচালনা করুন।
            </p>
          </section>

          {/* Error banner */}
          {data.error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-[13px] text-danger">
              <div className="flex items-start gap-2.5">
                <IconAlertCircle width={16} height={16} className="mt-0.5 shrink-0" />
                <span>{data.error}</span>
              </div>
              <button
                type="button"
                onClick={data.refresh}
                className="shrink-0 rounded-lg border border-danger/30 bg-surface px-3 py-1.5 text-[12px] font-semibold text-danger hover:bg-surface-muted transition-colors"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          {/* Success feedback */}
          {successMessage && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-success/25 bg-success-soft px-4 py-3 text-[13px] text-success">
              <div className="flex items-center gap-2.5">
                <IconCheckCircle width={16} height={16} className="shrink-0" />
                <span className="font-medium">{successMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMessage(null)}
                className="text-[12px] font-semibold underline underline-offset-2 hover:opacity-80"
              >
                বন্ধ করুন
              </button>
            </div>
          )}

          {/* Public Preview honesty notice */}
          {isGuestPreview && (
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 text-[13px] text-muted shadow-xs">
              <IconGlobe width={16} height={16} className="mt-0.5 shrink-0 text-accent" />
              <p className="leading-relaxed">
                বর্তমানে <span className="font-medium text-foreground">পাবলিক প্রিভিউ মোড</span> সক্রিয়।
                এই মোডে করা পরিবর্তন শুধুমাত্র বর্তমান ব্রাউজার সেশনে দেখানো হবে — কোনো ডাটাবেসে সংরক্ষিত হবে না।
              </p>
            </div>
          )}

          {/* Profile Summary Card */}
          <section className="flex flex-col md:flex-row md:items-center justify-between gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-4 min-w-0">
              <Avatar
                src={data.userData?.photoURL}
                name={data.userData?.name}
                size="xl"
              />
              <div className="min-w-0 space-y-1.5">
                <h3 className="truncate text-[18px] sm:text-[21px] font-semibold text-foreground">
                  {data.userData?.name || "শিক্ষার্থী"}
                </h3>
                {data.user?.email && (
                  <p className="flex items-center gap-1.5 truncate text-[13px] text-muted">
                    <IconMail width={14} height={14} className="shrink-0" />
                    <span className="truncate">{data.user.email}</span>
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2.5 py-0.5 text-[12px] font-medium text-foreground">
                    <IconGraduationCap width={13} height={13} className="text-muted" />
                    {data.userData?.studentClass
                      ? `Class ${getClassDisplayLabel(data.userData.studentClass)}`
                      : data.isAdminUser
                      ? "Admin"
                      : "Class নির্ধারিত নয়"}
                  </span>
                  <span className="inline-flex items-center rounded-md bg-accent-soft px-2.5 py-0.5 text-[12px] font-medium text-accent">
                    {currentBadge.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Real summary counters */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 md:w-[300px] shrink-0">
              <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5 text-center">
                <p className="font-mono text-[18px] font-semibold text-foreground tabular-nums">
                  {data.totalScore}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">স্কোর</p>
              </div>
              <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5 text-center">
                <p className="font-mono text-[18px] font-semibold text-foreground tabular-nums">
                  {data.totalAttempts}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">পরীক্ষা</p>
              </div>
              <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5 text-center">
                <p className="font-mono text-[18px] font-semibold text-foreground tabular-nums">
                  {data.myRank ? `#${data.myRank}` : "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">র‍্যাঙ্ক</p>
              </div>
            </div>
          </section>

          {/* Main 2-column grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Editable Form */}
            <div className="lg:col-span-7">
              <ProfileEditForm
                key={formKey}
                initialName={data.userData?.name || ""}
                initialClass={data.userData?.studentClass || ""}
                initialPhotoURL={data.userData?.photoURL || null}
                email={data.user?.email ?? undefined}
                isAdmin={data.isAdminUser}
                isGuestPreview={isGuestPreview}
                onSave={data.handleUpdateProfile}
                onSuccess={(msg) => setSuccessMessage(msg)}
              />
            </div>

            {/* Right: Account Overview & Actions */}
            <aside className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-4">
                <h3 className="text-[16px] font-semibold text-foreground border-b border-border pb-3">
                  অ্যাকাউন্ট তথ্য
                </h3>

                <dl className="space-y-3 text-[13px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">অ্যাকাউন্ট ধরন</dt>
                    <dd className="font-medium text-foreground">
                      {data.isAdminUser ? "Admin" : "Student"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">স্ট্যাটাস</dt>
                    <dd className="inline-flex items-center gap-1.5 font-medium text-success">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      {AUTH_ENABLED ? "সক্রিয়" : "পাবলিক প্রিভিউ"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">ক্লাস</dt>
                    <dd className="font-medium text-foreground">
                      {data.userData?.studentClass
                        ? `Class ${getClassDisplayLabel(data.userData.studentClass)}`
                        : "নির্ধারিত নয়"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">মোট প্রশ্ন উত্তর</dt>
                    <dd className="font-mono font-medium text-foreground tabular-nums">
                      {data.totalQuestionsSum}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-2.5">
                <h3 className="text-[16px] font-semibold text-foreground border-b border-border pb-3 mb-3">
                  অ্যাকাউন্ট অ্যাকশন
                </h3>

                <Link
                  href="/dashboard/performance"
                  className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-4 py-2.5 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                >
                  <span>পারফরম্যান্স দেখুন</span>
                  <IconArrowRight width={15} height={15} className="text-muted" />
                </Link>

                {canViewPublicProfile && (
                  <Link
                    href={`/profile/${data.user?.uid}`}
                    className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-4 py-2.5 text-[13px] font-medium text-foreground hover:bg-surface-muted transition-colors"
                  >
                    <span>পাবলিক প্রোফাইল দেখুন</span>
                    <IconArrowRight width={15} height={15} className="text-muted" />
                  </Link>
                )}

                {data.isAdminUser && (
                  <Link
                    href="/admin"
                    className="flex items-center justify-between rounded-xl border border-accent/25 bg-accent-soft px-4 py-2.5 text-[13px] font-medium text-accent hover:bg-accent hover:text-accent-foreground transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <IconShield width={15} height={15} />
                      অ্যাডমিন প্যানেল
                    </span>
                    <IconArrowRight width={15} height={15} />
                  </Link>
                )}

                {AUTH_ENABLED && (
                  <button
                    type="button"
                    onClick={data.handleLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/25 bg-danger-soft px-4 py-2.5 text-[13px] font-medium text-danger hover:bg-danger hover:text-white transition-colors"
                  >
                    <IconLogout width={15} height={15} />
                    লগআউট
                  </button>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ProfileEditModal
          initialName={data.userData?.name || ""}
          initialClass={data.userData?.studentClass || ""}
          initialPhotoURL={data.userData?.photoURL || null}
          isAdmin={data.isAdminUser}
          onClose={() => setIsModalOpen(false)}
          onSave={data.handleUpdateProfile}
        />
      )}
    </DashboardShell>
  );
}
