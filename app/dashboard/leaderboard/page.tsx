import type { Metadata } from "next";
import { getPublicDashboardData } from "@/lib/serverData";
import LeaderboardView from "@/components/dashboard/views/LeaderboardView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "লিডারবোর্ড — কুইজ পোর্টাল",
  description: "কুইজ পোর্টালের শীর্ষ ২০ শিক্ষার্থীর র‍্যাঙ্কিং এবং মোট স্কোর।",
};

export default async function LeaderboardPage() {
  const initialData = await getPublicDashboardData();
  return <LeaderboardView initialData={initialData} />;
}
