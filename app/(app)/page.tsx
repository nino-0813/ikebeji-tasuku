import Link from "next/link";
import { DockHome } from "@/components/DockHome";
import { GoalStrip } from "@/components/GoalStrip";
import { JournalDashboard, JournalSection } from "@/components/JournalDashboard";
import { getActiveWorkspaceId, getGoals, getMeetings, getTasks } from "@/lib/data";
import { dockToday } from "@/lib/dock-project";
import { formatDate } from "@/lib/format";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (await getActiveWorkspaceId() === WITH_DOCK_ID) return <DockHome />;
  const [tasks, goals, meetings] = await Promise.all([
    getTasks(), getGoals(), getMeetings(),
  ]);
  const lastMeeting = meetings[0];
  return (
    <>
      <JournalDashboard tasks={tasks} today={dockToday()} milestones={meetings.map(m => ({ id:m.id, title:m.title, date:m.held_on, href:"/meetings/" + m.id, label:"会議" }))} />
      <JournalSection id="goals" title="目標の進捗" href="/goals" link="目標を開く">
        <GoalStrip goals={goals} tasks={tasks} />
      </JournalSection>
      <JournalSection id="meeting" title="直近の打ち合わせ" href="/meetings" link="すべて見る">
        {lastMeeting ? <Link className="journal-detail-row" href={`/meetings/${lastMeeting.id}`}>
          <strong>{lastMeeting.title}</strong><span>{formatDate(lastMeeting.held_on)} · 決定タスク {tasks.filter(t => t.meeting_id === lastMeeting.id).length}件</span>
        </Link> : <Link className="journal-detail-row" href="/meetings">最初の打ち合わせを登録する</Link>}
      </JournalSection>
    </>
  );
}
