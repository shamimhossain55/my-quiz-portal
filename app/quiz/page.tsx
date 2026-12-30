import type { Metadata } from "next";
import QuizClient from "@/components/quiz/QuizClient";

export const metadata: Metadata = {
  title: "অনলাইন MCQ পরীক্ষা — কুইজ পোর্টাল",
  description:
    "শ্রেণি ও বিষয়ভিত্তিক টাইমড অনলাইন MCQ পরীক্ষায় অংশগ্রহণ করুন এবং সাথে সাথেই নিজের ফলাফল জানুন।",
};

export default function QuizPage() {
  return <QuizClient />;
}
