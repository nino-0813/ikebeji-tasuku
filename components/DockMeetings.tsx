import Image from "next/image";
import orbit from "@/public/with-dock/orbit.png";
import Link from "next/link";
import { getTasks } from "@/lib/data";
import { getDockMeetings } from "@/lib/dock-meetings";
import { dockAccess } from "@/lib/dock-access";
import { dockToday } from "@/lib/dock-project";
import { formatDate } from "@/lib/format";
import { NewMeetingButton } from "./MeetingParts";

export async function DockMeetings() {
  const [meetings, tasks, access] = await Promise.all([getDockMeetings(), getTasks(), dockAccess()]);
  const today = dockToday();
  const groups = [
    { label: "これからの打ち合わせ", rows: meetings.filter(m => m.held_on >= today).reverse(), empty: "次の打ち合わせはまだ登録されていません。" },
    { label: "過去の打ち合わせ", rows: meetings.filter(m => m.held_on < today), empty: "過去の打ち合わせはまだありません。" },
  ];

  return (
    <div className="wd-dashboard">
      <header className="wd-route-header">
        <div><h1>打ち合わせ</h1><p>予定と議事メモを、顧客ごとに確認できます。</p></div>
        {access?.edit_operations && <NewMeetingButton />}
      </header>
      {groups.map(({ label, rows, empty }, index) => (
        <section className="wd-panel wd-dashboard-panel" key={label}>
          <header className="wd-section-head"><h2>{label}</h2><small>{rows.length}件</small></header>
          {rows.length ? (
            <ul className="wd-meetings-index">
              {rows.map(meeting => {
                const work = tasks.filter(task => task.meeting_id === meeting.id);
                return (
                  <li key={meeting.id}>
                    <Link className="wd-meeting-row" href={"/meetings/" + meeting.id}>
                      <time dateTime={meeting.held_on} data-tone="blue">{formatDate(meeting.held_on)}</time>
                      <span><strong>{meeting.title}</strong>{!!work.length && (
                        <small>宿題 {work.filter(task => task.status === "done").length}/{work.length} 完了</small>
                      )}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <div className="wd-linked-clients">
                      {meeting.customers.length ? meeting.customers.map(customer => (
                        <Link key={customer.id} href={"/customers?id=" + customer.id + "#customer-meetings"} className="wd-badge" data-tone="mint">{customer.name}</Link>
                      )) : <Link href="/customers" className="wd-badge" data-tone="neutral">顧客未紐づけ →</Link>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <div className="wd-quiet-state">{index === 0 && <Image src={orbit} alt="" width={58} height={58} />}<p>{empty}</p></div>}
        </section>
      ))}
    </div>
  );
}
