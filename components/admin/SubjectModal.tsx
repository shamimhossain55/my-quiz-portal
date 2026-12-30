"use client";
import { useState } from "react";
import { Timestamp } from "firebase/firestore";
import { CLASS_OPTIONS, generateExamIdSlug, getClassDisplayLabel } from "@/lib/quizUtils";
import type { PreparationItem, Subject } from "./types";

type SubjectModalProps = {
  initial?: Subject;
  existingSubjects: Subject[];
  onSave: (data: Record<string, unknown>, id?: string) => Promise<void>;
  onClose: () => void;
};

const toLocalInput = (ts: any) => {
  if (!ts) return "";
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

export function SubjectModal({
  initial,
  existingSubjects,
  onSave,
  onClose,
}: SubjectModalProps) {
  const uniqueSubjectNames = Array.from(
    new Set(existingSubjects.map((s) => s.name).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, "bn"));

  const [name, setName] = useState(initial?.name || "");
  const [examId, setExamId] = useState(initial?.examId || "");
  const [examDate, setExamDate] = useState(toLocalInput(initial?.examDate));
  const [durationMinutes, setDurationMinutes] = useState(
    initial?.durationMinutes || 30
  );
  const [maxWarnings, setMaxWarnings] = useState(initial?.maxWarnings ?? 3);
  const [classLevel, setClassLevel] = useState(initial?.classLevel || "");
  const [isNewSubjectName, setIsNewSubjectName] = useState(
    uniqueSubjectNames.length === 0 ||
      (!!initial?.name && !uniqueSubjectNames.includes(initial.name))
  );
  const [prepItems, setPrepItems] = useState<PreparationItem[]>(
    initial?.preparation || []
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const addPrep = () => setPrepItems((p) => [...p, { question: "", answer: "" }]);
  const removePrep = (i: number) =>
    setPrepItems((p) => p.filter((_, idx) => idx !== i));
  const updatePrep = (i: number, field: "question" | "answer", val: string) =>
    setPrepItems((p) =>
      p.map((item, idx) => (idx === i ? { ...item, [field]: val } : item))
    );

  const setNow = () => {
    const now = new Date();
    setExamDate(
      new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    );
  };

  const setPlusMinutes = (mins: number) => {
    const dt = new Date(Date.now() + mins * 60 * 1000);
    setExamDate(
      new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    );
  };

  const handleSubmit = async () => {
    if (!name.trim() || !examId.trim() || !examDate) {
      setError("বিষয়ের নাম, Exam ID এবং পরীক্ষার তারিখ আবশ্যক!");
      return;
    }
    if (!classLevel) {
      setError("এই বিষয়টি কোন ক্লাসের তা নির্বাচন করুন!");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          examId: examId.trim(),
          examDate: Timestamp.fromDate(new Date(examDate)),
          durationMinutes: Math.max(1, Number(durationMinutes) || 30),
          maxWarnings: Math.max(1, Number(maxWarnings) || 3),
          classLevel,
          preparation: prepItems.filter(
            (p) => p.question.trim() && p.answer.trim()
          ),
        },
        initial?.id
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
            {initial ? "📖 বিষয় / পরীক্ষা সম্পাদনা" : "✨ নতুন বিষয় / পরীক্ষা যুক্ত করুন"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4 flex-1">
          {error && (
            <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-bold px-3 py-2.5 rounded-xl">
              <span>⚠️</span> {error}
            </div>
          )}

          {/* Subject Name */}
          <div>
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
              বিষয়ের নাম (Subject Name) *
            </label>
            {!isNewSubjectName ? (
              <select
                value={uniqueSubjectNames.includes(name) ? name : ""}
                onChange={(e) => {
                  if (e.target.value === "__new__") {
                    setIsNewSubjectName(true);
                    setName("");
                  } else {
                    setName(e.target.value);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              >
                <option value="">— বিষয় নির্বাচন করুন —</option>
                {uniqueSubjectNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
                <option value="__new__">➕ নতুন বিষয়ের নাম যুক্ত করুন</option>
              </select>
            ) : (
              <div className="space-y-1.5">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: Business Mathematics"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                />
                {uniqueSubjectNames.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsNewSubjectName(false)}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    ← আগের তালিকা থেকে বেছে নিন
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Exam ID with auto generator */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                ইউনিক Exam ID *
              </label>
              <button
                type="button"
                onClick={() => setExamId(generateExamIdSlug(name))}
                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                ⚡ অটো জেনারেট
              </button>
            </div>
            <input
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              placeholder="যেমন: math_2026_01"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Class */}
          <div>
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
              কোন ক্লাসের পরীক্ষা? *
            </label>
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            >
              <option value="">— ক্লাস নির্বাচন করুন —</option>
              {CLASS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  ক্লাস {getClassDisplayLabel(c)} ({c})
                </option>
              ))}
            </select>
          </div>

          {/* Schedule with quick buttons */}
          <div>
            <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                পরীক্ষার তারিখ ও সময় *
              </label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={setNow}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300 hover:bg-rose-100 transition"
                >
                  🔴 এখনই লাইভ
                </button>
                <button
                  type="button"
                  onClick={() => setPlusMinutes(60)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                >
                  +১ ঘন্টা
                </button>
                <button
                  type="button"
                  onClick={() => setPlusMinutes(24 * 60)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                >
                  +১ দিন
                </button>
              </div>
            </div>
            <input
              type="datetime-local"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Duration & Max Warnings side by side */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
                সময়কাল (মিনিট)
              </label>
              <input
                type="number"
                min={1}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
                সর্বোচ্চ সতর্কতা সীমা
              </label>
              <input
                type="number"
                min={1}
                value={maxWarnings}
                onChange={(e) => setMaxWarnings(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Preparation materials */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                📚 প্রস্তুতি প্রশ্ন ও উত্তর ({prepItems.length}টি)
              </label>
              <button
                type="button"
                onClick={addPrep}
                className="text-xs bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 px-3 py-1.5 rounded-lg font-bold hover:bg-indigo-100 transition"
              >
                + যোগ করুন
              </button>
            </div>
            <div className="space-y-2.5">
              {prepItems.map((item, i) => (
                <div
                  key={i}
                  className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 space-y-2 border border-slate-100 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-400">
                      প্রস্তুতি #{i + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePrep(i)}
                      className="text-[11px] text-rose-500 font-bold hover:underline"
                    >
                      ✕ সরান
                    </button>
                  </div>
                  <input
                    value={item.question}
                    onChange={(e) => updatePrep(i, "question", e.target.value)}
                    placeholder="প্রশ্ন লিখুন"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    value={item.answer}
                    onChange={(e) => updatePrep(i, "answer", e.target.value)}
                    placeholder="সঠিক উত্তর বা ব্যাখ্যা"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-3 shrink-0 bg-slate-50/50 dark:bg-slate-900 rounded-b-3xl">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-white dark:hover:bg-slate-800 transition"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm disabled:opacity-60 transition active:scale-95 shadow-sm"
          >
            {saving ? "সেভ হচ্ছে..." : "সংরক্ষণ করুন ✓"}
          </button>
        </div>
      </div>
    </div>
  );
}
