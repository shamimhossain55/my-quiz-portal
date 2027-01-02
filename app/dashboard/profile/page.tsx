import type { Metadata } from "next";
import { getPublicDashboardData } from "@/lib/serverData";
import ProfileView from "@/components/dashboard/views/ProfileView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "প্রোফাইল — কুইজ পোর্টাল",
  description: "শিক্ষার্থীর অ্যাকাউন্ট তথ্য ও প্রোফাইল ব্যবস্থাপনা।",
};

export default async function ProfileSectionPage() {
  const initialData = await getPublicDashboardData();
  return <ProfileView initialData={initialData} />;
}
