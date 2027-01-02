import type { Metadata } from "next";
import { getPublicDashboardData } from "@/lib/serverData";
import ExaminationsView from "@/components/dashboard/views/ExaminationsView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "পরীক্ষাসমূহ — কুইজ পোর্টাল",
  description:
    "সকল শ্রেণি ও বিষয়ের লাইভ, আসন্ন এবং সম্পন্ন অনলাইন MCQ পরীক্ষা ও প্রস্তুতি ফ্ল্যাশকার্ড।",
};

export default async function ExamsPage() {
  const initialData = await getPublicDashboardData();
  return <ExaminationsView initialData={initialData} />;
}
