import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicProfileData } from "@/lib/serverData";
import ProfileClient from "@/components/profile/ProfileClient";

export const dynamic = "force-dynamic";

type ProfilePageProps = {
  params: Promise<{ uid: string }>;
};

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { uid } = await params;
  const data = await getPublicProfileData(uid);

  if (!data) {
    return {
      title: "প্রোফাইল পাওয়া যায়নি — কুইজ পোর্টাল",
      description: "এই শিক্ষার্থীর প্রোফাইলটি খুঁজে পাওয়া যায়নি অথবা লিডারবোর্ড থেকে লুকানো আছে।",
    };
  }

  return {
    title: `${data.profile.name} — প্রোফাইল | কুইজ পোর্টাল`,
    description: `${data.profile.name}-এর কুইজ পোর্টাল স্কোর (${data.profile.total_score}), র‍্যাঙ্ক${data.rank ? ` #${data.rank}` : ""} এবং সাম্প্রতিক পরীক্ষার ফলাফল দেখুন।`,
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { uid } = await params;
  const initialData = await getPublicProfileData(uid);

  if (!initialData) {
    notFound();
  }

  return <ProfileClient initialData={initialData} />;
}
