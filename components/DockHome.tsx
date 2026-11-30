import Image from "next/image";
import orbit from "@/public/with-dock/orbit.png";
import Link from "next/link";
import { money } from "./DockCharts";
import { db } from "@/lib/supabase";
import { getTasks } from "@/lib/data";
import { dockAccess } from "@/lib/dock-access";
import { dockToday } from "@/lib/dock-project";
import { dockFinance } from "@/lib/dock-finance-data";
import { cashOutlook } from "@/lib/dock-cash";
import { dockCustomerStage, dockCustomerStages } from "@/lib/dock-customer";
import { getDockCustomers, getDockMeetings } from "@/lib/dock-meetings";
import { formatDate, formatDateLong } from "@/lib/format";
import { DockGate } from "./DockGate";

export async function DockHome() {
  const access = await dockAccess();
  if (!access) return <DockGate />;
  const today = dockToday();
  const month = today.slice(0, 7);
  const [customers, meetings, finance, tasks, pending] = await Promise.all([
    getDockCustomers(), getDockMeetings(), access.view_finance ? dockFinance(month) : null, getTasks(),
    db.from("dock_proposals").select("id", { count: "exact", head: true }).eq("state", "pending"),
  ]);
  const upcoming = meetings.filter(m => m.held_on >= today).sort((a, b) => a.held_on.localeCompare(b.held_on));
  const nextByCustomer = new Map<string, (typeof upcoming)[number]>();
  for (const meeting of upcoming) {
    for (const customer of meeting.customers) {
      if (!nextByCustomer.has(customer.id)) nextByCustomer.set(customer.id, meeting);
    }
  }
  const attention = [...customers].sort((a, b) => (
    Number(!a.next_action.trim() && !nextByCustomer.has(a.id)) - Number(!b.next_action.trim() && !nextByCustomer.has(b.id))
    || dockCustomerStage(a.stage).order - dockCustomerStage(b.stage).order
  )).slice(0, 5);
  const monthlyMeetings = meetings.filter(m => m.customers.length && m.held_on.startsWith(month)).length;
  const newCustomers = customers.filter(c => c.created_at && dockToday(new Date(c.created_at)).startsWith(month)).length;
  const started = finance && new Set(finance.contracts.filter(c => c.startsOn?.startsWith(month) && c.startsOn <= today).map(c => c.project)).size;
  const totals = finance ? cashOutlook(month, finance.targets, finance.payments, finance.sales)[0] : null;
  const progress = totals?.target ? Math.round(totals.received / totals.target * 100) : null;
  const due = tasks.filter(t => t.status !== "done" && t.owner_id === access.member && t.due_date <= today);

  return (
    <div className="wd-dashboard">
      <header className="wd-dashboard-hero">
        <div>
          <time dateTime={today} className="wd-date">{formatDateLong(today)}</time>
          <h1>顧客の<span>いま</span>をつかむ。</h1>
          <p>次のアクション、打ち合わせ、今月の入金をひと目で。</p>
          <Link href="/customers" className="wd-hero-link">顧客を確認する <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="wd-hero-art" aria-hidden="true">
          <i /><i /><i /><i />
          <Image src={orbit} alt="" width={238} height={238} sizes="(max-width: 620px) 116px, 235px" />
        </div>
      </header>

      <div className="wd-dashboard-grid">
        <section className="wd-panel wd-dashboard-panel">
          <header className="wd-section-head">
            <h2>顧客の状況</h2>
            <Link href="/customers">顧客一覧 <span aria-hidden="true">→</span></Link>
          </header>
          <div className="wd-stage-links" aria-label="顧客の状況別件数">
            {Object.entries(dockCustomerStages).map(([key, stage]) => (
              <Link href={"/customers?stage=" + key} data-tone={stage.tone} key={key}>
                {stage.label}<strong>{customers.filter(c => c.stage === key).length}</strong>
              </Link>
            ))}
          </div>
          {attention.length ? (
            <ul className="wd-dashboard-list">
              {attention.map(customer => {
                const next = nextByCustomer.get(customer.id);
                const stage = dockCustomerStage(customer.stage);
                return (
                  <li key={customer.id}>
                    <Link href={"/customers?id=" + customer.id + "#customer-detail"} className="wd-client-row">
                      <span data-tone={stage.tone} className="wd-avatar" aria-hidden="true">{customer.name.trim().slice(0, 1)}</span>
                      <span><strong>{customer.name}</strong><small>{customer.next_action.trim() || (next ? "次回 " + formatDate(next.held_on) + " " + next.title : "次のアクション未設定")}</small></span>
                      <span className="wd-badge" data-tone={stage.tone}>{stage.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p className="wd-empty">顧客の登録はまだありません。<Link href="/customers">顧客ページを開く →</Link></p>}
        </section>

        <section className="wd-panel wd-dashboard-panel">
          <header className="wd-section-head">
            <h2>次の打ち合わせ</h2>
            <Link href="/meetings">予定・履歴 <span aria-hidden="true">→</span></Link>
          </header>
          {upcoming.length ? (
            <ul className="wd-dashboard-list">
              {upcoming.slice(0, 5).map(meeting => (
                <li key={meeting.id}>
                  <Link href={"/meetings/" + meeting.id} className="wd-meeting-row">
                    <time dateTime={meeting.held_on} data-tone="blue">{formatDate(meeting.held_on)}</time>
                    <span><strong>{meeting.title}</strong><small>{meeting.customers.map(customer => customer.name).join("、") || "顧客未紐づけ"}</small></span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="wd-quiet-state">
              <Image src={orbit} alt="" width={58} height={58} />
              <p>次の予定はまだありません。</p>
              <Link href="/meetings">打ち合わせを確認する →</Link>
            </div>
          )}
        </section>
      </div>

      <div className="wd-dashboard-grid">
        <section className="wd-panel wd-dashboard-panel">
          <header className="wd-section-head">
            <h2>今月の営業ステップ</h2>
            <small>{Number(month.slice(5))}月</small>
          </header>
          <ol className="wd-sales-flow">
            {[
              { label: "集客", value: newCustomers, detail: "新規顧客登録", href: "/customers?stage=lead", tone: "blue" },
              { label: "アポイント", value: monthlyMeetings, detail: "顧客に紐づく打ち合わせ", href: "/meetings", tone: "violet" },
              { label: "クロージング", value: started, detail: "契約が始まった案件", href: "/projects", tone: "mint" },
            ].map(step => (
              <li key={step.label}>
                <Link href={step.href} data-tone={step.tone}>
                  <strong>{step.label}</strong>
                  {step.value === null ? <span>権限が必要</span> : <span>{step.value}<small>件</small></span>}
                  <small>{step.detail}</small>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        {totals && (
          <section className="wd-panel wd-dashboard-panel wd-payment-progress">
            <header className="wd-section-head">
              <h2>今月の売上目標 <small>入金ベース</small></h2>
              <Link href="/cash">目標・入金 <span aria-hidden="true">→</span></Link>
            </header>
            <div className="wd-received"><strong>{money(totals.received)}</strong><span>実入金</span></div>
            <div className="wd-payment-label"><span>目標 {money(totals.target)}</span>{progress !== null && <b>{progress}%</b>}</div>
            {progress !== null && <progress aria-label="目標に対する実入金の割合" max={100} value={Math.min(100, progress)} />}
            <p>今月の入金予定残額 <b>{money(totals.committed)}</b></p>
          </section>
        )}
      </div>

      {(due.length > 0 || !!pending.count || pending.error) && (
        <section className="wd-followups" aria-label="要確認">
          {due.length > 0 && <Link href="/today">期限を迎えた担当作業 <strong>{due.length}件</strong> →</Link>}
          {!!pending.count && <Link href="/inbox">承認待ちのAI提案 <strong>{pending.count}件</strong> →</Link>}
          {pending.error && <Link href="/inbox">承認待ちの提案を確認する →</Link>}
        </section>
      )}
    </div>
  );
}
