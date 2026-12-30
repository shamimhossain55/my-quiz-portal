"use client";
import { useMemo, useState } from "react";

export type PreparationItem = {
  question: string;
  answer: string;
};

type PreparationModalProps = {
  subjectName: string;
  items: PreparationItem[];
  countdownText: string;
  onClose: () => void;
};

export function PreparationModal({
  subjectName,
  items,
  countdownText,
  onClose,
}: PreparationModalProps) {
  const [mode, setMode] = useState<"flashcard" | "list">("flashcard");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [mastered, setMastered] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");

  const currentItem = items[currentIdx];
  const masteredPct =
    items.length > 0 ? Math.round((mastered.size / items.length) * 100) : 0;

  const filteredList = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (!term) return true;
        return (
          item.question.toLowerCase().includes(term) ||
          item.answer.toLowerCase().includes(term)
        );
      });
  }, [items, search]);

  const goNext = () => {
    setShowAnswer(false);
    setCurrentIdx((i) => (i + 1) % items.length);
  };

  const goPrev = () => {
    setShowAnswer(false);
    setCurrentIdx((i) => (i - 1 + items.length) % items.length);
  };

  const markMastered = (known: boolean) => {
    setMastered((prev) => {
      const next = new Set(prev);
      if (known) next.add(currentIdx);
      else next.delete(currentIdx);
      return next;
    });
    if (currentIdx < items.length - 1) {
      setShowAnswer(false);
      setCurrentIdx((i) => i + 1);
    } else {
      setShowAnswer(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[86vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0 bg-gradient-to-r from-amber-50/80 via-white to-emerald-50/60 dark:from-amber-950/30 dark:via-slate-900 dark:to-emerald-950/20">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 truncate">
              📘 প্রস্তুতি — {subjectName}
            </h3>
            <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-1 flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              শুরু হতে বাকি: <span className="font-mono">{countdownText}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Mode switch + mastery bar */}
        <div className="px-5 pt-3.5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode("flashcard")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  mode === "flashcard"
                    ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                🃏 ফ্ল্যাশকার্ড মোড
              </button>
              <button
                type="button"
                onClick={() => setMode("list")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  mode === "list"
                    ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                📖 সব প্রশ্ন ({items.length})
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>আয়ত্ত:</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                {mastered.size}/{items.length} ({masteredPct}%)
              </span>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
              style={{ width: `${masteredPct}%` }}
            />
          </div>
        </div>

        {/* Body */}
        {mode === "flashcard" && currentItem ? (
          <div className="p-5 flex-1 overflow-y-auto flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>
                  কার্ড {currentIdx + 1} / {items.length}
                </span>
                {mastered.has(currentIdx) && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                    ✓ আয়ত্ত হয়েছে
                  </span>
                )}
              </div>

              {/* Flashcard */}
              <div
                onClick={() => setShowAnswer((v) => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setShowAnswer((v) => !v);
                  }
                }}
                className="cursor-pointer select-none rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-gradient-to-br from-slate-50 to-white dark:from-slate-800/70 dark:to-slate-900 p-6 sm:p-8 min-h-[190px] flex flex-col justify-center items-center text-center shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                  {showAnswer ? "✅ সঠিক উত্তর" : "❓ প্রশ্ন"}
                </span>
                {!showAnswer ? (
                  <p className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
                    {currentItem.question}
                  </p>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-slate-400">
                      {currentItem.question}
                    </p>
                    <p className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 leading-relaxed">
                      {currentItem.answer}
                    </p>
                  </div>
                )}
                <span className="mt-5 text-[11px] font-semibold text-slate-400">
                  {showAnswer
                    ? "প্রশ্ন দেখতে আবার ক্লিক করুন"
                    : "উত্তর দেখতে কার্ডে ক্লিক করুন"}
                </span>
              </div>
            </div>

            {/* Flashcard controls */}
            <div className="space-y-2.5">
              {showAnswer ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => markMastered(false)}
                    className="py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-bold text-xs sm:text-sm hover:bg-amber-100 transition active:scale-95"
                  >
                    🤔 আবার পড়বো
                  </button>
                  <button
                    type="button"
                    onClick={() => markMastered(true)}
                    className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm transition active:scale-95 shadow-sm"
                  >
                    ✅ পারি! পরেরটি →
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAnswer(true)}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition active:scale-95 shadow-sm"
                >
                  👁️ উত্তর দেখুন
                </button>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  ← আগের
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentIdx(0);
                    setShowAnswer(false);
                    setMastered(new Set());
                  }}
                  className="text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  রিসেট করুন ↻
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  পরের →
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                🔍
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="প্রস্তুতি প্রশ্ন বা উত্তর খুঁজুন..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            {filteredList.map(({ item, idx }) => (
              <div
                key={idx}
                className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 flex items-start gap-3"
              >
                <button
                  type="button"
                  onClick={() =>
                    setMastered((prev) => {
                      const next = new Set(prev);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      return next;
                    })
                  }
                  title="পড়া হয়েছে হিসেবে চিহ্নিত করুন"
                  className={`shrink-0 mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-bold transition ${
                    mastered.has(idx)
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "border-slate-300 dark:border-slate-600 text-transparent hover:border-emerald-400"
                  }`}
                >
                  ✓
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1.5 leading-snug">
                    {idx + 1}. {item.question}
                  </p>
                  <p className="text-sm text-emerald-700 dark:text-emerald-400 pl-3 border-l-2 border-emerald-400 dark:border-emerald-600">
                    {item.answer}
                  </p>
                </div>
              </div>
            ))}
            {filteredList.length === 0 && (
              <p className="text-center text-xs text-slate-400 py-8">
                কোনো প্রশ্ন পাওয়া যায়নি।
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
