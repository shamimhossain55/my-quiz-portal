export type DashboardNavId =
  | "overview"
  | "examinations"
  | "leaderboard"
  | "performance"
  | "profile";

export type DashboardNavItem = {
  id: DashboardNavId;
  label: string;
  labelEn: string;
  href: string;
  description: string;
};

/**
 * Primary navigation items defined in docs/dashboard-redesign-prd.md.
 * Order and labels stay consistent across Desktop Sidebar and Mobile Drawer.
 */
export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  {
    id: "overview",
    label: "ওভারভিউ",
    labelEn: "Overview",
    href: "/dashboard",
    description: "সারসংক্ষেপ ও আজকের ফোকাস",
  },
  {
    id: "examinations",
    label: "পরীক্ষাসমূহ",
    labelEn: "Examinations",
    href: "/dashboard/exams",
    description: "সকল শ্রেণি ও বিষয়ের পরীক্ষা",
  },
  {
    id: "leaderboard",
    label: "লিডারবোর্ড",
    labelEn: "Leaderboard",
    href: "/dashboard/leaderboard",
    description: "সেরা শিক্ষার্থীদের র‍্যাঙ্কিং",
  },
  {
    id: "performance",
    label: "পারফরম্যান্স",
    labelEn: "Performance",
    href: "/dashboard/performance",
    description: "ব্যক্তিগত ফলাফল ও অগ্রগতি",
  },
  {
    id: "profile",
    label: "প্রোফাইল",
    labelEn: "Profile",
    href: "/dashboard/profile",
    description: "অ্যাকাউন্ট ও শিক্ষার্থীর তথ্য",
  },
];

export function resolveActiveNav(pathname: string): DashboardNavItem {
  if (pathname === "/" || pathname === "/dashboard") {
    return DASHBOARD_NAV_ITEMS[0];
  }
  const match = DASHBOARD_NAV_ITEMS.find(
    (item) => item.id !== "overview" && pathname.startsWith(item.href)
  );
  return match || DASHBOARD_NAV_ITEMS[0];
}
