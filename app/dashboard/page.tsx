import type { Metadata } from "next";
import { getPublicDashboardData } from "@/lib/serverData";
import DashboardClient from "@/components/dashboard/DashboardClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "ড্যাশবোর্ড ও লিডারবোর্ড — কুইজ পোর্টাল",
  description:
    "সকল শ্রেণি ও বিষয়ের অনলাইন MCQ পরীক্ষা, সময়সূচি, প্রস্তুতি নোট এবং সেরা শিক্ষার্থীদের লিডারবোর্ড।",
};

export default async function DashboardPage() {
  const initialData = await getPublicDashboardData();
  return <DashboardClient initialData={initialData} />;
}
