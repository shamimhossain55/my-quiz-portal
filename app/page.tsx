import type { Metadata } from "next";
import { AUTH_ENABLED } from "@/lib/authConfig";
import { getPublicDashboardData } from "@/lib/serverData";
import DashboardClient from "@/components/dashboard/DashboardClient";
import LoginClient from "@/components/auth/LoginClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "কুইজ পোর্টাল — শ্রেণি ও বিষয়ভিত্তিক অনলাইন MCQ পরীক্ষা",
  description:
    "শ্রেণি ও বিষয়ভিত্তিক অনলাইন MCQ কুইজ পরীক্ষা, প্রস্তুতি নোট, ফ্ল্যাশকার্ড এবং লাইভ লিডারবোর্ড দেখুন।",
};

export default async function HomePage() {
  if (!AUTH_ENABLED) {
    const initialData = await getPublicDashboardData();
    return <DashboardClient initialData={initialData} />;
  }
  return <LoginClient />;
}
