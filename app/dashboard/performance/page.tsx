import type { Metadata } from "next";
import { getPublicDashboardData } from "@/lib/serverData";
import PerformanceView from "@/components/dashboard/views/PerformanceView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "পারফরম্যান্স — কুইজ পোর্টাল",
  description: "শিক্ষার্থীর ব্যক্তিগত পরীক্ষার ফলাফল, সঠিক উত্তরের হার ও অগ্রগতির সারসংক্ষেপ।",
};

export default async function PerformancePage() {
  const initialData = await getPublicDashboardData();
  return <PerformanceView initialData={initialData} />;
}
