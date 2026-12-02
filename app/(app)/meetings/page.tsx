import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { EditOnly } from "@/components/EditOnly";
import { NewMeetingButton } from "@/components/MeetingParts";
import { getMeetings, getTasks, getWorkspaceMembers } from "@/lib/data";
import { dockToday } from "@/lib/dock-project";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MeetingsPage() {
  const [meetings,tasks,members] = await Promise.all([getMeetings(),getTasks(),getWorkspaceMembers()]);
  const today=dockToday();
  const next=meetings.filter(m=>m.held_on>=today).sort((a,b)=>a.held_on.localeCompare(b.held_on))[0];
  const recent=meetings.find(m=>m.held_on<today);
  const review=recent ? tasks.filter(t=>t.meeting_id===recent.id && t.status!=="done") : [];
  return <>
    <div className="desk-heading-row"><header className="desk-heading"><NotebookPen/><h1>打ち合わせ</h1><p>会議の予定、議事メモ、決まった作業を一緒に確認します。</p></header>
      <EditOnly><NewMeetingButton/></EditOnly></div>
    <div className="meeting-brief"><section><h2>次の打ち合わせ</h2>{next ? <Link href={"/meetings/"+next.id}><time>{formatDate(next.held_on)}</time><strong>{next.title} ↗</strong></Link> : <p>次の予定は未登録です。</p>}</section>
    <section><h2>前回からの持ち越し <small>{review.length}件</small></h2>{recent && <Link href={"/meetings/"+recent.id}>{recent.title} ↗</Link>}
      {review.map(t=><p key={t.id}><b>{t.title}</b><small>{members.find(m=>m.id===t.owner_id)?.name} · {formatDate(t.due_date)}期限</small></p>)}
      {!review.length && <p>前回の未完了作業はありません。</p>}</section></div>
    <section className="meeting-log"><h2>打ち合わせ一覧</h2>{meetings.map(m=>{
      const work=tasks.filter(t=>t.meeting_id===m.id);
      return <Link href={"/meetings/"+m.id} key={m.id}><time>{m.held_on}</time><div><strong>{m.title}</strong><small>{m.notes?.trim().split("\n")[0] || "議事メモ未記入"}</small></div><span>完了 {work.filter(t=>t.status==="done").length} / {work.length}件 ↗</span></Link>;
    })}{!meetings.length && <p className="team-empty">最初の打ち合わせを登録できます。</p>}</section>
  </>;
}
