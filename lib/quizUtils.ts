// Shared helpers for Quiz Portal (classes, formatting, parsing, exporting)

export const CLASS_OPTIONS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII",
] as const;

export const ROMAN_TO_NUMBER: Record<string, string> = {
  I: "1",
  II: "2",
  III: "3",
  IV: "4",
  V: "5",
  VI: "6",
  VII: "7",
  VIII: "8",
  IX: "9",
  X: "10",
  XI: "11",
  XII: "12",
};

/**
 * Displays class labels consistently as numbers (e.g., "V" -> "5").
 * Leaves custom labels like "অন্যান্য" untouched.
 */
export function getClassDisplayLabel(cls?: string): string {
  if (!cls) return "—";
  return ROMAN_TO_NUMBER[cls] || cls;
}

/**
 * Sorts class keys according to CLASS_ORDER, placing unknown ones at the end.
 */
export function sortClasses(classes: string[]): string[] {
  return [...classes].sort((a, b) => {
    const ai = (CLASS_OPTIONS as readonly string[]).indexOf(a);
    const bi = (CLASS_OPTIONS as readonly string[]).indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

/**
 * Generates a clean examId slug from a subject name + current year/month.
 */
export function generateExamIdSlug(name: string): string {
  const clean = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  const d = new Date();
  const suffix = `${d.getFullYear()}_${String(d.getMonth() + 1).padStart(2, "0")}`;
  const random = Math.random().toString(36).slice(2, 5);
  return clean ? `${clean}_${suffix}_${random}` : `exam_${suffix}_${random}`;
}

export type ParsedMcq = {
  q: string;
  a: string;
  b: string;
  c: string;
  d: string;
  correct: "a" | "b" | "c" | "d";
  explanation?: string;
};

/**
 * Parses a simple human-friendly plain text format into MCQ objects.
 * Supported block format (blocks separated by blank lines):
 *
 * বাংলাদেশের রাজধানী কোনটি?
 * A) চট্টগ্রাম
 * B) ঢাকা
 * C) সিলেট
 * D) খুলনা
 * ANS: b
 * EXP: ঢাকা বাংলাদেশের রাজধানী ও বৃহত্তম শহর।  (optional)
 */
export function parseQuickTextMcqs(raw: string): { items: ParsedMcq[]; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { items: [], error: "কোনো টেক্সট পাওয়া যায়নি।" };

  const blocks = trimmed.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
  const items: ParsedMcq[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 6) {
      return {
        items: [],
        error: `ব্লক #${i + 1}-এ কমপক্ষে ৬ লাইন (প্রশ্ন, A, B, C, D, ANS) থাকতে হবে।`,
      };
    }

    const q = lines[0].replace(/^\d+[.)\s]+/, "").trim();
    const optMap: Partial<Record<"a" | "b" | "c" | "d", string>> = {};
    let correct: string | null = null;
    let explanation: string | undefined;

    for (let j = 1; j < lines.length; j++) {
      const line = lines[j];
      const optMatch = line.match(/^([A-Da-d])\s*[.):\-\]]\s*(.+)$/);
      if (optMatch && !optMap[optMatch[1].toLowerCase() as "a" | "b" | "c" | "d"]) {
        optMap[optMatch[1].toLowerCase() as "a" | "b" | "c" | "d"] = optMatch[2].trim();
        continue;
      }
      const ansMatch = line.match(/^(?:ANS|ANSWER|CORRECT|উত্তর)\s*[:=\-]\s*([A-Da-d])/i);
      if (ansMatch) {
        correct = ansMatch[1].toLowerCase();
        continue;
      }
      const expMatch = line.match(/^(?:EXP|EXPLANATION|NOTE|ব্যাখ্যা)\s*[:=\-]\s*(.+)$/i);
      if (expMatch) {
        explanation = expMatch[1].trim();
      }
    }

    // Fallback: if options were provided without A)/B) prefixes on lines 1..4
    if (!optMap.a && !optMap.b && !optMap.c && !optMap.d && lines.length >= 6) {
      optMap.a = lines[1];
      optMap.b = lines[2];
      optMap.c = lines[3];
      optMap.d = lines[4];
    }

    if (!q || !optMap.a || !optMap.b || !optMap.c || !optMap.d || !correct || !["a", "b", "c", "d"].includes(correct)) {
      return {
        items: [],
        error: `ব্লক #${i + 1}-এর ফরম্যাট সঠিক নয়। A), B), C), D) এবং ANS: a/b/c/d নিশ্চিত করুন।`,
      };
    }

    items.push({
      q,
      a: optMap.a,
      b: optMap.b,
      c: optMap.c,
      d: optMap.d,
      correct: correct as "a" | "b" | "c" | "d",
      ...(explanation ? { explanation } : {}),
    });
  }

  return { items, error: null };
}

/**
 * Triggers a browser file download with UTF-8 BOM (great for Excel + Bengali text).
 */
export function downloadTextFile(filename: string, content: string, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([mimeType.includes("csv") ? "\uFEFF" + content : content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function escapeCsvCell(val: unknown): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
