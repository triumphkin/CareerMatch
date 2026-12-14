import { Overview } from "@/features/overview/overview";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  return <Overview recruiter={(await searchParams).view === "recruiters"} />;
}
