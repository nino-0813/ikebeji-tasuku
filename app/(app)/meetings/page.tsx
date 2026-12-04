import Link from "next/link";
import { EditOnly } from "@/components/EditOnly";
import { NewMeetingButton } from "@/components/MeetingParts";
import { EmptyState } from "@/components/ui";
import { getMeetings, getTasks, getWorkspaceMembers } from "@/lib/data";
import { dockToday } from "@/lib/dock-project";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MeetingsPage() {
  const [meetings, tasks, members] = await Promise.all([
    getMeetings(), getTasks(), getWorkspaceMembers(),
  ]);
  const today = dockToday();
  const next = meetings.filter(m => m.held_on >= today).sort((a, b) => a.held_on.localeCompare(b.held_on))[0];
  const recent = meetings.find(m => m.held_on < today);
  const review = recent ? tasks.filter(t => t.meeting_id === recent.id && t.status !== "done") : [];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">打ち合わせ</h1>
          <p className="mt-0.5 text-xs text-ink-mute">開くたびに、前回決めたことがどうなったかを先頭に表示します。</p>
        </div>
        <EditOnly><NewMeetingButton /></EditOnly>
      </header>

      {meetings.length === 0 ? <EmptyState>まだ打ち合わせはありません。</EmptyState> : (
        <div className="card divide-y divide-line">
          {meetings.map(meeting => {
            const linked = tasks.filter(task => task.meeting_id === meeting.id);
            const firstNote = meeting.notes?.trim().split("\n")[0];
            return (
              <Link key={meeting.id} href={`/meetings/${meeting.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                <time dateTime={meeting.held_on} className="tnum w-16 shrink-0 text-xs text-ink-mute">{formatDate(meeting.held_on)}</time>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{meeting.title}</span>
                  {firstNote && <small className="block truncate text-xs text-ink-mute">{firstNote}</small>}
                </div>
                {linked.length > 0 && <span className="tnum shrink-0 text-xs text-ink-mute">宿題 {linked.filter(t => t.status === "done").length}/{linked.length} 完了</span>}
              </Link>
            );
          })}
        </div>
      )}

      <div className="meeting-brief">
        <section>
          <h2>次の打ち合わせ</h2>
          {next ? <Link href={`/meetings/${next.id}`}><time>{formatDate(next.held_on)}</time><strong>{next.title} ↗</strong></Link> : <p>次の予定は未登録です。</p>}
        </section>
        <section>
          <h2>前回からの持ち越し <small>{review.length}件</small></h2>
          {recent && <Link href={`/meetings/${recent.id}`}>{recent.title} ↗</Link>}
          {review.map(task => (
            <p key={task.id}><b>{task.title}</b><small>{members.find(m => m.id === task.owner_id)?.name} · {formatDate(task.due_date)}期限</small></p>
          ))}
          {!review.length && <p>前回の未完了作業はありません。</p>}
        </section>
      </div>
    </div>
  );
}
