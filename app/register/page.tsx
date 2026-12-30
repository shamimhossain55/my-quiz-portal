import type { Metadata } from "next";
import RegisterClient from "@/components/auth/RegisterClient";

export const metadata: Metadata = {
  title: "নতুন অ্যাকাউন্ট তৈরি করুন — কুইজ পোর্টাল",
  description:
    "কুইজ পোর্টালে রেজিস্ট্রেশন করে অনলাইন MCQ পরীক্ষা, প্রস্তুতি নোট এবং লিডারবোর্ডে অংশগ্রহণ করুন।",
};

export default function RegisterPage() {
  return <RegisterClient />;
}
