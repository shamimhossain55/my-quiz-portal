import type { Metadata } from "next";
import AdminClient from "@/components/admin/AdminClient";

export const metadata: Metadata = {
  title: "অ্যাডমিন প্যানেল — কুইজ পোর্টাল",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminClient />;
}
