"use client";

import { useRef, useState } from "react";
import { CLASS_OPTIONS, getClassDisplayLabel } from "@/lib/quizUtils";
import { Avatar } from "@/components/dashboard/ui/Avatar";
import { IconCamera, IconClose } from "@/components/ui/Icons";

type ProfileEditModalProps = {
  initialName: string;
  initialClass: string;
  initialPhotoURL: string | null;
  isAdmin: boolean;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    studentClass?: string;
    photoURL?: string | null;
  }) => Promise<{ ok: boolean; message?: string }>;
};

export function ProfileEditModal({
  initialName,
  initialClass,
  initialPhotoURL,
  isAdmin,
  onClose,
  onSave,
}: ProfileEditModalProps) {
  const [name, setName] = useState(initialName);
  const [studentClass, setStudentClass] = useState(initialClass);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initialPhotoURL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const compressImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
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

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("দয়া করে একটি ছবি ফাইল নির্বাচন করুন।");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await onSave({
      name: name.trim(),
      studentClass: studentClass || undefined,
      photoURL: photoPreview,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.message || "আপডেট ব্যর্থ হয়েছে।");
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="প্রোফাইল সম্পাদনা"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-md">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-[17px] font-semibold text-foreground">
            প্রোফাইল আপডেট
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
          >
            <IconClose width={18} height={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <Avatar src={photoPreview} name={name} size="xl" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="ছবি পরিবর্তন করুন"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-foreground shadow-xs hover:bg-accent-hover transition-colors"
              >
                <IconCamera width={14} height={14} />
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <p className="text-[12px] text-muted">
              ছবি অটো-কম্প্রেস হয়ে সংরক্ষিত হবে
            </p>
          </div>

          {error && (
            <p className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          )}

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-foreground">
              আপনার নাম
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="আপনার নাম লিখুন"
              className="h-10 w-full rounded-xl border border-border bg-background px-3.5 text-[14px] text-foreground placeholder:text-muted/80 focus:border-accent focus:outline-none"
            />
          </div>

          {!isAdmin && (
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                আপনার ক্লাস
              </label>
              <select
                required
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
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
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 flex-1 rounded-xl border border-border bg-surface text-[14px] font-medium text-foreground hover:bg-surface-muted transition-colors"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 flex-1 rounded-xl bg-accent text-[14px] font-medium text-accent-foreground hover:bg-accent-hover transition-colors disabled:opacity-60"
            >
              {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
