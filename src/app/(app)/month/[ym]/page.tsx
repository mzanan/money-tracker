import { notFound } from "next/navigation";
import { HomeDashboard } from "@/components/transactions/homeDashboard";
import { isValidYearMonth } from "@/lib/dates";

export default async function MonthPage({
  params,
}: {
  params: Promise<{ ym: string }>;
}) {
  const { ym } = await params;
  if (!isValidYearMonth(ym)) {
    notFound();
  }

  return <HomeDashboard month={ym} />;
}
