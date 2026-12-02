import { JournalDashboard } from "@/components/JournalDashboard";
import { getTasks } from "@/lib/data";
import { dockToday } from "@/lib/dock-project";

export default async function MonthsPage({ searchParams }: PageProps<"/months">) {
  const [tasks, params] = await Promise.all([getTasks(), searchParams]);
  const today = dockToday();
  const month = typeof params.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) ? params.month : today.slice(0,7);
  return <JournalDashboard key={month} tasks={tasks} today={today} initialMonth={month}/>;
}
