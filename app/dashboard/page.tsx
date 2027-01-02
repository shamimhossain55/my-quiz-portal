import type { Metadata } from "next";
import { getPublicDashboardData } from "@/lib/serverData";
import OverviewView from "@/components/dashboard/views/OverviewView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "ওভারভিউ — কুইজ পোর্টাল",
  description:
    "শ্রেণি ও বিষয়ভিত্তিক অনলাইন MCQ পরীক্ষার সারসংক্ষেপ, নির্বাচিত পরীক্ষা এবং সাম্প্রতিক কার্যক্রম।",
};

export default async function DashboardPage() {
  const initialData = await getPublicDashboardData();
  return <OverviewView initialData={initialData} />;
}
