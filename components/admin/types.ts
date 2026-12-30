export type AdminTab =
  | "overview"
  | "questions"
  | "subjects"
  | "users"
  | "results"
  | "settings";

export type Question = {
  id: string;
  q: string;
  a: string;
  b: string;
  c: string;
  d: string;
  correct: "a" | "b" | "c" | "d";
  examId?: string;
  explanation?: string;
};

export type PreparationItem = {
  question: string;
  answer: string;
};

export type Subject = {
  id: string;
  name: string;
  examId: string;
  examDate: any;
  durationMinutes: number;
  maxWarnings?: number;
  preparation?: PreparationItem[];
  classLevel: string;
};

export type UserData = {
  id: string;
  name: string;
  email: string;
  total_score: number;
  photoURL?: string;
  isAdmin?: boolean;
  hiddenFromLeaderboard?: boolean;
  studentClass?: string;
};

export type Attempt = {
  id: string;
  uid: string;
  examId: string;
  score: number;
  total: number;
  displayName: string;
  email: string;
  timestamp: any;
  flaggedForCheating?: boolean;
  violationCount?: number;
};
