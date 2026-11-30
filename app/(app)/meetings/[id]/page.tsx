import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveWorkspaceId, getMeeting, getMeetings, getTasks, getWorkspaceMembers } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { MeetingHeader, MeetingNotes } from "@/components/MeetingParts";
import { TaskRow } from "@/components/TaskCard";
import { AddTaskButton } from "@/components/AddTaskButton";
import { EmptyState, SectionTitle } from "@/components/ui";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import { getDockMeetings } from "@/lib/dock-meetings";
import { dockAccess } from "@/lib/dock-access";

export const dynamic = "force-dynamic";

export default async function MeetingPage({ params }: PageProps<"/meetings/[id]">) {
  const { id } = await params;
  const withDock = await getActiveWorkspaceId() === WITH_DOCK_ID;
  const [meeting, meetings, tasks, members, linked, access] = await Promise.all([
    getMeeting(id),
    withDock ? [] : getMeetings(),
    getTasks(),
    getWorkspaceMembers(),
    withDock ? getDockMeetings() : [],
    withDock ? dockAccess() : null,
  ]);
  if (!meeting) notFound();

  const customers = linked.find(row => row.id === id)?.customers ?? [];
  const clientIds = new Set(customers.map(customer => customer.id));
  const comparable = withDock ? linked.filter(row => clientIds.size
    ? row.customers.some(customer => clientIds.has(customer.id))
    : row.customers.length === 0) : meetings;
  const previous = comparable.find(
    m => m.id !== meeting.id && (m.held_on < meeting.held_on || (m.held_on === meeting.held_on && m.created_at < meeting.created_at)),
  );
  const canEdit = !withDock || !!access?.edit_operations;

  const homework = previous ? tasks.filter((t) => t.meeting_id === previous.id) : [];
  const homeworkDone = homework.filter((t) => t.status === "done");
  const homeworkOpen = homework.filter((t) => t.status !== "done");
  const decided = tasks.filter((t) => t.meeting_id === meeting.id);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/meetings" className="text-xs text-ink-mute hover:text-ink-soft">
          ← 打ち合わせ一覧
        </Link>
        {withDock && <div className="wd-route-header mt-2">
          <div><h1>{meeting.title}</h1><time dateTime={meeting.held_on}>{formatDate(meeting.held_on)}</time></div>
          <div className="wd-linked-clients">
            {customers.length ? customers.map(customer => <Link key={customer.id} className="wd-badge" data-tone="mint" href={"/customers?id=" + customer.id + "#customer-meetings"}>{customer.name} →</Link>)
              : <Link href="/customers" className="wd-badge" data-tone="neutral">顧客未紐づけ →</Link>}
          </div>
        </div>}
        {canEdit && (withDock ? (
          <details className="wd-inline-editor">
            <summary>日時・タイトルを編集</summary>
            <MeetingHeader meeting={meeting} />
          </details>
        ) : <div className="mt-2"><MeetingHeader meeting={meeting} /></div>)}
      </div>

      {/* 会議はここから始める。前回の宿題の答え合わせ */}
      <section>
        <SectionTitle hint="まずここから。終わっていないものは、この場で期限を引き直します">
          前回の宿題
        </SectionTitle>
        {!previous ? (
          <EmptyState>これが最初の打ち合わせです。次回からここに前回の宿題が出ます。</EmptyState>
        ) : homework.length === 0 ? (
          <EmptyState>
            {formatDate(previous.held_on)}「{previous.title}」ではタスクが登録されませんでした。
          </EmptyState>
        ) : (
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-line bg-stone-50 px-4 py-2.5 text-xs">
              <span className="text-ink-mute">
                {formatDate(previous.held_on)}「{previous.title}」で決めたこと
              </span>
              <span className="grow" />
              <span className="tnum font-bold text-brand">完了 {homeworkDone.length}</span>
              <span className="tnum font-bold text-amber-600">残り {homeworkOpen.length}</span>
            </div>
            <div className="divide-y divide-line px-2 py-1">
              {[...homeworkOpen, ...homeworkDone].map((t) => (
                <TaskRow key={t.id} task={t} members={members} />
              ))}
            </div>
          </div>
        )}
      </section>

      <section>
        {canEdit ? <MeetingNotes meeting={meeting} /> : (
          <><h2 className="font-bold">議事メモ</h2><p className="mt-2 whitespace-pre-wrap">{meeting.notes || "議事メモはまだありません。"}</p></>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center gap-3">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-bold">この打ち合わせで決まったこと</h2>
            <span className="tnum text-xs text-ink-mute">{decided.length}件</span>
          </div>
          <span className="grow" />
          {canEdit && <AddTaskButton
            variant="solid"
            label="＋ 決まったことを足す"
            defaults={{ meeting_id: meeting.id }}
          />}
        </div>
        {decided.length === 0 ? (
          <EmptyState>
            「誰が・いつまでに・何をするか」をその場で1件ずつ足していきます。担当と期限は必須なので、
            <br />
            持ち帰りが宙に浮くことがありません。
          </EmptyState>
        ) : (
          <div className="card divide-y divide-line px-2 py-1">
            {decided.map((t) => (
              <TaskRow key={t.id} task={t} members={members} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
