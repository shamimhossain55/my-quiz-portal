"use client";
import { useRef, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getClassDisplayLabel, parseQuickTextMcqs } from "@/lib/quizUtils";
import type { Subject } from "./types";

type SmartUploadModalProps = {
  type: "mcq" | "preparation";
  subjects: Subject[];
  defaultSubjectId?: string;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, type?: "success" | "error") => void;
};

const QUICK_TEXT_EXAMPLE = `বাংলাদেশের রাজধানী কোনটি?
A) চট্টগ্রাম
B) ঢাকা
C) সিলেট
D) খুলনা
ANS: b
EXP: ঢাকা বাংলাদেশের রাজধানী ও বৃহত্তম শহর।

২ + ২ × ২ = কত?
A) ৮
B) ৬
C) ৪
D) ১২
ANS: b`;

const JSON_MCQ_EXAMPLE = `[
  {
    "q": "বাংলাদেশের রাজধানী কোনটি?",
    "a": "চট্টগ্রাম",
    "b": "ঢাকা",
    "c": "সিলেট",
    "d": "খুলনা",
    "correct": "b",
    "explanation": "ঐচ্ছিক ব্যাখ্যা"
  }
]`;

const JSON_PREP_EXAMPLE = `[
  {
    "question": "মুক্তিযুদ্ধ কত সালে হয়েছিল?",
    "answer": "১৯৭১ সালে"
  }
]`;

export function SmartUploadModal({
  type,
  subjects,
  defaultSubjectId,
  onClose,
  onSuccess,
  showToast,
}: SmartUploadModalProps) {
  const [mode, setMode] = useState<"text" | "json">(
    type === "mcq" ? "text" : "json"
  );
  const [rawText, setRawText] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    defaultSubjectId || subjects[0]?.id || ""
  );
  const [parsed, setParsed] = useState<any[] | null>(null);
  const [parseError, setParseError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      setRawText(content);
      if (file.name.endsWith(".json")) {
        setMode("json");
      } else {
        setMode("text");
      }
      setParsed(null);
      setParseError("");
    };
    reader.readAsText(file, "UTF-8");
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleParse = () => {
    setParseError("");
    setParsed(null);

    if (type === "mcq" && mode === "text") {
      const res = parseQuickTextMcqs(rawText);
      if (res.error) {
        setParseError(res.error);
        return;
      }
      setParsed(res.items);
      return;
    }

    try {
      const data = JSON.parse(rawText.trim());
      if (!Array.isArray(data)) {
        setParseError("JSON অবশ্যই একটি array [ ] হতে হবে!");
        return;
      }
      if (data.length === 0) {
        setParseError("Array খালি! কমপক্ষে একটি item দিন।");
        return;
      }

      if (type === "mcq") {
        const badIdx = data.findIndex(
          (item) =>
            !item?.q ||
            !item?.a ||
            !item?.b ||
            !item?.c ||
            !item?.d ||
            !["a", "b", "c", "d"].includes(String(item?.correct).toLowerCase())
        );
        if (badIdx >= 0) {
          setParseError(
            `আইটেম #${badIdx + 1}-এ q, a, b, c, d এবং correct (a/b/c/d) সঠিকভাবে নেই!`
          );
          return;
        }
        setParsed(
          data.map((item) => ({
            q: String(item.q).trim(),
            a: String(item.a).trim(),
            b: String(item.b).trim(),
            c: String(item.c).trim(),
            d: String(item.d).trim(),
            correct: String(item.correct).toLowerCase(),
            ...(item.explanation
              ? { explanation: String(item.explanation).trim() }
              : {}),
          }))
        );
      } else {
        const badIdx = data.findIndex(
          (item) => !item?.question || !item?.answer
        );
        if (badIdx >= 0) {
          setParseError(
            `আইটেম #${badIdx + 1}-এ "question" এবং "answer" থাকতে হবে!`
          );
          return;
        }
        setParsed(
          data.map((item) => ({
            question: String(item.question).trim(),
            answer: String(item.answer).trim(),
          }))
        );
      }
    } catch {
      setParseError(
        "JSON format ঠিক নেই! উদাহরণটি দেখে অথবা Quick Text মোড ব্যবহার করুন।"
      );
    }
  };

  const handleSave = async () => {
    if (!parsed || parsed.length === 0) return;
    if (!selectedSubjectId) {
      setParseError("কোন বিষয়ে যোগ করবেন সেটি নির্বাচন করুন!");
      return;
    }
    setSaving(true);
    try {
      if (type === "mcq") {
        const examId =
          subjects.find((s) => s.id === selectedSubjectId)?.examId || "";
        // Firestore batches support up to 500 writes
        const chunkSize = 400;
        for (let i = 0; i < parsed.length; i += chunkSize) {
          const chunk = parsed.slice(i, i + chunkSize);
          const batch = writeBatch(db);
          chunk.forEach((item) => {
            const ref = doc(collection(db, "questions"));
            batch.set(ref, { ...item, examId });
          });
          await batch.commit();
        }
        showToast(`${parsed.length}টি MCQ প্রশ্ন সফলভাবে যোগ হয়েছে ✅`);
      } else {
        const subRef = doc(db, "subjects", selectedSubjectId);
        const subSnap = await getDoc(subRef);
        const existing = subSnap.data()?.preparation || [];
        await updateDoc(subRef, { preparation: [...existing, ...parsed] });
        showToast(`${parsed.length}টি প্রস্তুতি প্রশ্ন সফলভাবে যোগ হয়েছে ✅`);
      }
      onSuccess();
      onClose();
    } catch {
      showToast("সেভ করতে সমস্যা হয়েছে!", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full sm:max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
              {type === "mcq"
                ? "📥 স্মার্ট বাল্ক প্রশ্ন আপলোড"
                : "📥 প্রস্তুতি প্রশ্ন JSON আপলোড"}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {type === "mcq"
                ? "সাধারণ টেক্সট পেস্ট করুন, JSON পেস্ট করুন, অথবা ফাইল আপলোড করুন"
                : "একসাথে অনেকগুলো প্রস্তুতি প্রশ্ন ও উত্তর যোগ করুন"}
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
          {/* Subject selector */}
          <div>
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 block">
              কোন বিষয়ে যোগ করবেন? *
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            >
              <option value="">— বিষয় নির্বাচন করুন —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · ক্লাস {getClassDisplayLabel(s.classLevel)} ({s.examId})
                </option>
              ))}
            </select>
          </div>

          {/* Mode switch + File upload */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            {type === "mcq" && (
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode("text");
                    setParsed(null);
                    setParseError("");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    mode === "text"
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  ✍️ সহজ টেক্সট (Quick Paste)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("json");
                    setParsed(null);
                    setParseError("");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    mode === "json"
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {"{ }"} JSON
                </button>
              </div>
            )}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setShowSample((v) => !v)}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {showSample ? "উদাহরণ লুকান" : "📋 ফরম্যাট উদাহরণ"}
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                📁 ফাইল আপলোড
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* Sample box */}
          {showSample && (
            <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-3 border border-slate-800 relative">
              <button
                type="button"
                onClick={() => {
                  setRawText(
                    type === "mcq"
                      ? mode === "text"
                        ? QUICK_TEXT_EXAMPLE
                        : JSON_MCQ_EXAMPLE
                      : JSON_PREP_EXAMPLE
                  );
                  setParsed(null);
                  setParseError("");
                }}
                className="absolute top-2.5 right-2.5 text-[10px] font-bold px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white transition"
              >
                উদাহরণ বসান
              </button>
              <pre className="text-[11px] leading-relaxed text-emerald-400 overflow-x-auto whitespace-pre-wrap pr-24">
                {type === "mcq"
                  ? mode === "text"
                    ? QUICK_TEXT_EXAMPLE
                    : JSON_MCQ_EXAMPLE
                  : JSON_PREP_EXAMPLE}
              </pre>
            </div>
          )}

          {/* Input textarea */}
          <textarea
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setParsed(null);
              setParseError("");
            }}
            rows={8}
            placeholder={
              type === "mcq" && mode === "text"
                ? QUICK_TEXT_EXAMPLE
                : type === "mcq"
                ? JSON_MCQ_EXAMPLE
                : JSON_PREP_EXAMPLE
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3.5 text-sm font-mono focus:outline-none focus:border-indigo-500 resize-y"
          />

          {/* Parse error */}
          {parseError && (
            <div className="flex items-start gap-2 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl p-3">
              <span className="shrink-0">❌</span>
              <p className="text-xs text-rose-600 dark:text-rose-400 font-bold">
                {parseError}
              </p>
            </div>
          )}

          {/* Live preview cards */}
          {parsed && (
            <div className="space-y-2.5">
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  ✅ {parsed.length}টি{" "}
                  {type === "mcq" ? "MCQ প্রশ্ন" : "প্রস্তুতি প্রশ্ন"} যাচাই সম্পন্ন — নিচে প্রিভিউ দেখে সেভ করুন
                </p>
              </div>
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {parsed.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs"
                  >
                    {type === "mcq" ? (
                      <>
                        <p className="font-bold text-slate-800 dark:text-slate-100 mb-1.5">
                          {idx + 1}. {item.q}
                        </p>
                        <div className="grid grid-cols-2 gap-1 text-[11px]">
                          {(["a", "b", "c", "d"] as const).map((k) => (
                            <span
                              key={k}
                              className={`px-2 py-0.5 rounded ${
                                item.correct === k
                                  ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold"
                                  : "text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              {k.toUpperCase()}) {item[k]}
                              {item.correct === k ? " ✓" : ""}
                            </span>
                          ))}
                        </div>
                        {item.explanation && (
                          <p className="mt-1.5 text-[11px] text-indigo-600 dark:text-indigo-400">
                            💡 {item.explanation}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="font-bold text-slate-800 dark:text-slate-100">
                          {idx + 1}. {item.question}
                        </p>
                        <p className="text-emerald-600 dark:text-emerald-400 mt-1">
                          ✓ {item.answer}
                        </p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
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
          {!parsed ? (
            <button
              type="button"
              onClick={handleParse}
              disabled={!rawText.trim()}
              className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm disabled:opacity-50 transition active:scale-95 shadow-sm"
            >
              🔍 যাচাই ও প্রিভিউ করুন
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm disabled:opacity-60 transition active:scale-95 shadow-sm"
            >
              {saving
                ? "সেভ হচ্ছে..."
                : `💾 ${parsed.length}টি প্রশ্ন সেভ করুন`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
