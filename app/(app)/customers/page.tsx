import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveWorkspaceId } from "@/lib/data";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import { dockAccess } from "@/lib/dock-access";
import { db } from "@/lib/supabase";
import { DockGate } from "@/components/DockGate";
import { addCustomer, saveCustomerForecast, updateCustomer } from "@/lib/dock-actions";
import { DockCustomerHistory } from "@/components/DockCustomerHistory";
import { money } from "@/components/DockCharts";
import { dockToday, httpUrl } from "@/lib/dock-project";
import { dockCustomerStage, dockCustomerStages, isDockCustomerStage } from "@/lib/dock-customer";
import { getDockCustomers, getDockMeetings } from "@/lib/dock-meetings";
import { dockFinance } from "@/lib/dock-finance-data";
import { cashOutlook } from "@/lib/dock-cash";
import { DockMeetingLinkForm } from "@/components/DockMeetingLinkForm";
import { formatDate } from "@/lib/format";
export default async function Customers({
  searchParams,
}: PageProps<"/customers">) {
  if ((await getActiveWorkspaceId()) !== WITH_DOCK_ID) notFound();
  const access = await dockAccess();
  if (!access) return <DockGate />;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim() : "";
  const id = typeof query.id === "string" ? query.id : "";
  const stage = isDockCustomerStage(query.stage) ? query.stage : "";
  const today = dockToday();
  const month = today.slice(0, 7);
  const [customers, projects, meetings, finance] = await Promise.all([
    getDockCustomers(),
    db.from("tm_projects").select("id,title,phase,archived,dock_customer_id").eq("workspace_id", WITH_DOCK_ID),
    getDockMeetings(),
    access.view_finance ? dockFinance(month) : null,
  ]);
  if (projects.error) throw new Error("案件を取得できませんでした。");
  const visible = customers.filter(c => (!q || c.name.toLocaleLowerCase("ja").includes(q.toLocaleLowerCase("ja"))) && (!stage || c.stage === stage));
  const selected = id ? visible.find(c => c.id === id) : visible[0];
  const selectedProjects = selected ? projects.data.filter(p => p.dock_customer_id === selected.id) : [];
  const projectIds = new Set(selectedProjects.map(project => project.id));
  const selectedMeetings = selected ? meetings.filter(meeting => meeting.customers.some(customer => customer.id === selected.id)) : [];
  const selectedMeetingIds = new Set(selectedMeetings.map(meeting => meeting.id));
  const upcoming = selectedMeetings.filter(meeting => meeting.held_on >= today).reverse();
  const recent = selectedMeetings.filter(meeting => meeting.held_on < today);
  const selectedPayments = finance?.payments.filter(payment => projectIds.has(payment.project)) ?? [];
  const monthlyPayments = finance ? cashOutlook(month, [], selectedPayments, [])[0] : null;
  const forecast = selected && access.view_finance && selected.stage !== "active"
    ? await db.from("dock_customers").select("forecast_amount,forecast_month,forecast_confidence").eq("id", selected.id).single() : null;
  if (forecast?.error) throw new Error("商談予測を取得できませんでした。");
  const sales = projects.data.filter(p => p.phase === "sales" && !p.archived && !p.dock_customer_id);
  const unlinked = projects.data.filter(p => p.phase !== "sales" && !p.archived && !p.dock_customer_id);
  return (
    <div className="wd-stack">
      <div className="wd-toolbar">
        <nav className="wd-tabs" aria-label="顧客の状況">
          {[["", "すべて"], ...Object.entries(dockCustomerStages).map(([key, value]) => [key, value.label])].map(([key, label]) => {
            const params = new URLSearchParams();
            if (key) params.set("stage", key);
            if (q) params.set("q", q);
            return (
              <Link href={"/customers?" + params} key={key} aria-current={stage === key ? "page" : undefined}>
                {label} {customers.filter(c => !key || c.stage === key).length}
              </Link>
            );
          })}
        </nav>
        <div className="flex gap-2 items-start">
          {access.edit_operations && <details className="wd-edit">
            <summary className="wd-primary">＋ 顧客を登録</summary>
            <form action={addCustomer} className="space-y-2">
              <label className="label">
                顧客名
                <input required className="field" name="name" />
              </label>
              <label className="label">
                状況
                <select className="field" name="stage">
                  <option value="lead">見込み</option>
                  <option value="negotiation">商談中</option>
                  <option value="active">取引中</option>
                </select>
              </label>
              <label className="label">
                事業背景・関心
                <textarea name="summary" className="field" />
              </label>
              <label className="label">
                次のアクション
                <input name="next_action" className="field" />
              </label>
              <button className="text-brand">登録する</button>
            </form>
          </details>}
        </div>
      </div>
      <div className="wd-customer">
        <section className="wd-panel wd-client-index">
          <h2 className="wd-title">顧客一覧</h2>
          <form id="search" className="flex gap-2">
            <input type="hidden" name="stage" value={String(stage || "")} />
            <input
              className="field"
              name="q"
              aria-label="顧客名"
              placeholder="顧客名で検索"
              defaultValue={String(q || "")}
            />
            <button className="wd-outline">検索</button>
          </form>
          <nav>
            {visible.map(c => {
              const status = dockCustomerStage(c.stage);
              const params = new URLSearchParams({ id: c.id });
              if (stage) params.set("stage", stage);
              if (q) params.set("q", q);
              return (
                <Link key={c.id} aria-current={c.id === selected?.id ? "page" : undefined} className="wd-client-row" href={"/customers?" + params + "#customer-detail"}>
                  <span className="wd-avatar" data-tone={status.tone} aria-hidden="true">{c.name.trim().slice(0, 1)}</span>
                  <span><strong>{c.name}</strong><small>{c.next_action || "次のアクション未設定"}</small></span>
                  <span data-tone={status.tone} className="wd-badge">{status.label}</span>
                </Link>
              );
            })}
            {!visible.length && (
              <p className="wd-empty">該当する顧客はありません。</p>
            )}
          </nav>
        </section>
        <article className="wd-panel wd-client-detail" id="customer-detail">
          {selected ? (
            <>
              <header className="wd-client-heading">
                <h2>{selected.name}</h2>
                <span data-tone={dockCustomerStage(selected.stage).tone} className="wd-badge">{dockCustomerStage(selected.stage).label}</span>
              </header>
              <div className="wd-next-action">
                <span>次のアクション</span>
                <strong>{selected.next_action || "まだ決まっていません"}</strong>
              </div>
              <section className="wd-client-section" id="customer-meetings">
                <header className="wd-section-head"><h3>打ち合わせ</h3><Link href="/meetings">予定・履歴 →</Link></header>
                {upcoming.length || recent.length ? (
                  <div className="wd-client-meetings">
                    {([["次回", upcoming[0]], ["前回", recent[0]]] as const).map(([label, meeting]) => (
                      <div key={label}>
                        <b>{label}</b>
                        {meeting ? (
                          <Link href={"/meetings/" + meeting.id}>{formatDate(meeting.held_on)} {meeting.title} →</Link>
                        ) : <span className="wd-muted">未登録</span>}
                      </div>
                    ))}
                    {(upcoming.length > 1 || recent.length > 1) && (
                      <details><summary>ほかの打ち合わせ</summary>
                        <ul>{[...upcoming.slice(1), ...recent.slice(1)].map(meeting => (
                          <li key={meeting.id}><Link href={"/meetings/" + meeting.id}>{formatDate(meeting.held_on)} {meeting.title} →</Link></li>
                        ))}</ul>
                      </details>
                    )}
                  </div>
                ) : <p className="wd-muted">この顧客に紐づいた打ち合わせはありません。</p>}
                {access.edit_operations && <DockMeetingLinkForm key={selected.id} customer={selected.id} options={meetings.filter(meeting => !selectedMeetingIds.has(meeting.id)).map(meeting => ({ id: meeting.id, label: meeting.held_on + " " + meeting.title }))} />}
              </section>
              {monthlyPayments && (
                <section className="wd-client-section" id="customer-payments">
                  <header className="wd-section-head"><h3>今月の入金</h3><Link href={"/cash?customer=" + selected.id + "#ledger"}>入金明細 →</Link></header>
                  {selectedPayments.length ? (
                    <dl className="wd-customer-cash">
                      <div data-tone="mint"><dt>実入金</dt><dd>{money(monthlyPayments.received)}</dd></div>
                      <div data-tone="orange"><dt>今月の入金予定残額</dt><dd>{money(monthlyPayments.committed)}</dd></div>
                    </dl>
                  ) : <p className="wd-muted">この顧客に紐づいた入金の記録はありません。</p>}
                </section>
              )}
              <section className="wd-client-section">
                <header className="wd-section-head"><h3>関連プロジェクト</h3></header>
                {selectedProjects.length ? <ul className="wd-client-projects">{selectedProjects.map(p => (
                  <li key={p.id}><Link href={"/projects/" + p.id}>{p.title}{p.archived ? "（アーカイブ）" : ""} →</Link></li>
                ))}</ul> : <p className="wd-muted">紐づいているプロジェクトはありません。</p>}
              </section>
              <details className="wd-inline-editor">
                <summary>顧客プロフィール・連絡先</summary>
                <p className="whitespace-pre-wrap">{selected.summary || "概要は未登録です。"}</p>
                <dl className="wd-client-profile">
                  {[["地域", selected.prefecture], ["住所", selected.address], ["メール", selected.email], ["電話", selected.phone]].map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value || "未登録"}</dd></div>
                  ))}
                </dl>
                {httpUrl(selected.history_url) && <a href={httpUrl(selected.history_url) ?? undefined}>Driveの顧客履歴を開く ↗</a>}
              </details>
              {access.edit_operations && (
                <details className="wd-inline-editor">
                  <summary>顧客情報を更新・履歴を追加</summary>
                  <form action={updateCustomer} className="mt-2 grid gap-2">
                    <input type="hidden" name="customer" value={selected.id} />
                    <input type="hidden" name="request" value={crypto.randomUUID()} />
                    <label>状況<select className="field" name="stage" defaultValue={selected.stage}>
                      <option value="lead">見込み</option><option value="negotiation">商談中</option><option value="active">取引中</option>
                    </select></label>
                    <label>事業背景<textarea className="field" name="summary" defaultValue={selected.summary} /></label>
                    <label>次のアクション<input className="field" name="next_action" defaultValue={selected.next_action} /></label>
                    <label>顧客履歴のDrive URL<input className="field" type="url" name="history_url" defaultValue={selected.history_url || ""} /></label>
                    <label>履歴の種類<select className="field" name="source_kind"><option value="manual">手動更新</option><option value="meeting">会議</option></select></label>
                    <label>履歴メモ<textarea className="field" name="note" /></label>
                    <label>履歴の原文URL<input className="field" type="url" name="source_url" /></label>
                    <button className="wd-primary">顧客情報を保存</button>
                  </form>
                </details>
              )}
              {forecast?.data && (
                <section className="mt-4">
                  <h3 className="wd-title">商談予測</h3>
                  <p>{forecast.data.forecast_month?.slice(0, 7)}　{money(forecast.data.forecast_amount)}</p>
                  {access.edit_finance && (
                    <details className="mt-2">
                      <summary>商談予測を編集</summary>
                      <form action={saveCustomerForecast} className="mt-2 grid gap-2 sm:grid-cols-2">
                        <input type="hidden" name="customer" value={selected.id} />
                        <label>見込月<input type="month" className="field" name="month" defaultValue={forecast.data.forecast_month?.slice(0, 7) || ""} /></label>
                        <label>金額（空欄で予測を解除）<input type="number" min="1" className="field" name="amount" defaultValue={forecast.data.forecast_amount ?? ""} /></label>
                        <label>確度<select className="field" name="confidence" defaultValue={forecast.data.forecast_confidence || "medium"}>
                          <option value="low">低</option><option value="medium">中</option><option value="high">高</option>
                        </select></label>
                        <button className="wd-primary">商談予測を保存</button>
                      </form>
                    </details>
                  )}
                </section>
              )}
              <DockCustomerHistory customer={selected.id} />
            </>
          ) : (
            <>
              <h2 className="wd-title">顧客の詳細</h2>
              <p className="wd-empty">
                顧客を登録すると、概要と履歴をここで確認できます。
              </p>
            </>
          )}
        </article>
      </div>
      {unlinked.length > 0 && (
        <section className="wd-panel">
          <h2 className="wd-title">顧客未紐づけの案件 <Link href="/projects?filter=unlinked">{unlinked.length}件 →</Link></h2>
          <p className="text-sm">案件詳細から既存顧客を選んで紐づけられます。</p>
        </section>
      )}
      {sales.length > 0 && (
        <section className="wd-panel">
          <h2 className="wd-title">顧客との紐づけが必要な商談</h2>
          {sales.map(p => <Link className="wd-row" key={p.id} href={"/projects/" + p.id}>{p.title} →</Link>)}
        </section>
      )}
    </div>
  );
}
