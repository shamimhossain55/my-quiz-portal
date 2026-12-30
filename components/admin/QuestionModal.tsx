"use client";
import { useEffect, useRef, useState } from "react";
import { getClassDisplayLabel } from "@/lib/quizUtils";
import type { Question, Subject } from "./types";

type QuestionModalProps = {
  initial?: Question;
  defaultExamId?: string;
  subjects: Subject[];
  onSave: (
    data: Omit<Question, "id">,
    id?: string,
    keepOpen?: boolean
  ) => Promise<void>;
  onClose: () => void;
};

export function QuestionModal({
  initial,
  defaultExamId,
  subjects,
  onSave,
  onClose,
}: QuestionModalProps) {
  const [examId, setExamId] = useState(
    initial?.examId || defaultExamId || subjects[0]?.examId || ""
  );
  const [q, setQ] = useState(initial?.q || "");
  const [options, setOptions] = useState({
    a: initial?.a || "",
    b: initial?.b || "",
    c: initial?.c || "",
    d: initial?.d || "",
  });
  const [correct, setCorrect] = useState<"a" | "b" | "c" | "d">(
    initial?.correct || "a"
  );
  const [explanation, setExplanation] = useState(initial?.explanation || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [addedCount, setAddedCount] = useState(0);

  const qInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    qInputRef.current?.focus();
  }, []);

  const validate = () => {
    if (!examId) {
      setError("প্রশ্নটি কোন বিষয়ের তা নির্বাচন করুন!");
      return false;
    }
    if (!q.trim()) {
      setError("প্রশ্নের টেক্সট লিখুন!");
      return false;
    }
    if (
      !options.a.trim() ||
      !options.b.trim() ||
      !options.c.trim() ||
      !options.d.trim()
    ) {
      setError("A, B, C, D — সবগুলো অপশন পূরণ করুন!");
      return false;
    }
    setError("");
    return true;
  };

  const submit = async (keepOpen: boolean) => {
    if (!validate() || saving) return;
    setSaving(true);
    try {
      const payload: Omit<Question, "id"> = {
        examId,
        q: q.trim(),
        a: options.a.trim(),
        b: options.b.trim(),
        c: options.c.trim(),
        d: options.d.trim(),
        correct,
        ...(explanation.trim() ? { explanation: explanation.trim() } : {}),
      };
      await onSave(payload, initial?.id, keepOpen);
      if (keepOpen && !initial) {
        setQ("");
        setOptions({ a: "", b: "", c: "", d: "" });
        setCorrect("a");
        setExplanation("");
        setAddedCount((c) => c + 1);
        setTimeout(() => qInputRef.current?.focus(), 20);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!initial && e.shiftKey) {
        submit(true);
      } else {
        submit(false);
      }
    }
    if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-sm"
      onKeyDown={handleKeyDown}
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base flex items-center gap-2">
              {initial ? "📝 প্রশ্ন সম্পাদনা" : "✨ দ্রুত প্রশ্ন যোগ করুন"}
              {addedCount > 0 && !initial && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                  +{addedCount} যোগ হয়েছে
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              শর্টকাট: <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">Ctrl+Enter</kbd> সেভ
              {!initial && (
                <>
                  {" "}·{" "}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">Ctrl+Shift+Enter</kbd> সেভ ও পরেরটি
                </>
              )}
            </p>
          </div>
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

          {/* Subject picker */}
          <div>
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
              বিষয় / পরীক্ষা *
            </label>
            <select
              value={examId}
              onChange={(e) => {
                setExamId(e.target.value);
                setError("");
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">— বিষয় নির্বাচন করুন —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.examId}>
                  {s.name} · ক্লাস {getClassDisplayLabel(s.classLevel)} ({s.examId})
                </option>
              ))}
            </select>
            {subjects.length === 0 && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 font-bold mt-1">
                ⚠️ আগে &ldquo;বিষয়&rdquo; ট্যাব থেকে একটি বিষয় তৈরি করুন।
              </p>
            )}
          </div>

          {/* Question text */}
          <div>
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
              প্রশ্ন *
            </label>
            <textarea
              ref={qInputRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setError("");
              }}
              rows={2}
              placeholder="প্রশ্নটি এখানে লিখুন..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          {/* Options with inline correct answer radio buttons */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                অপশনসমূহ *
              </label>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                সঠিক উত্তরের বৃত্তে ক্লিক করুন
              </span>
            </div>
            <div className="space-y-2">
              {(["a", "b", "c", "d"] as const).map((k) => {
                const isCorrect = correct === k;
                return (
                  <div
                    key={k}
                    className={`flex items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 transition ${
                      isCorrect
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                        : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCorrect(k)}
                      title={`সঠিক উত্তর হিসেবে ${k.toUpperCase()} নির্বাচন করুন`}
                      className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold uppercase transition ${
                        isCorrect
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:border-emerald-400"
                      }`}
                    >
                      {isCorrect ? "✓" : k}
                    </button>
                    <input
                      value={options[k]}
                      onChange={(e) => {
                        setOptions((prev) => ({ ...prev, [k]: e.target.value }));
                        setError("");
                      }}
                      placeholder={`অপশন ${k.toUpperCase()} লিখুন`}
                      className="flex-1 bg-transparent text-slate-800 dark:text-slate-100 text-sm py-1.5 px-1 focus:outline-none placeholder:text-slate-400"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Optional explanation */}
          <div>
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
              ব্যাখ্যা <span className="text-slate-400 font-normal">(ঐচ্ছিক — ফলাফল রিভিউ স্ক্রিনে দেখাবে)</span>
            </label>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              rows={2}
              placeholder="কেন এই উত্তরটি সঠিক তা সংক্ষেপে লিখুন..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2 shrink-0 bg-slate-50/50 dark:bg-slate-900 rounded-b-3xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-white dark:hover:bg-slate-800 transition"
          >
            বন্ধ করুন
          </button>
          <div className="flex-1" />
          {!initial && (
            <button
              type="button"
              onClick={() => submit(true)}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs disabled:opacity-60 transition active:scale-95 shadow-sm"
            >
              {saving ? "সেভ হচ্ছে..." : "💾 সেভ ও পরেরটি যোগ"}
            </button>
          )}
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs disabled:opacity-60 transition active:scale-95 shadow-sm"
          >
            {saving ? "সেভ হচ্ছে..." : initial ? "আপডেট করুন ✓" : "সংরক্ষণ করুন ✓"}
          </button>
        </div>
      </div>
    </div>
  );
}
