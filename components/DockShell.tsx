"use client";
import { setWorkspace } from "@/lib/actions";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

export const dockPages = [
  ["/", "ホーム", "今日の全体像"],
  ["/customers", "顧客理解", "共通する顧客の歴史"],
  ["/stickies", "作業付箋", "担当者別の作業"],
  ["/months", "月別ビュー", "月ごとのタスク"],
  ["/goals", "目標の進捗", "目標と実績"],
  ["/meetings", "打ち合わせ", "会議と宿題"],
  ["/customer-notes", "顧客ノート", "要望・決定・次の約束"],
  ["/sales", "売上台帳", "案件別の月次売上"],
  ["/cash", "目標・入金", "資金の見通し"],
  ["/projects", "プロジェクト", "制作と伴走"],
  ["/inbox", "インボックス", "AI提案の承認"],
  ["/improvements", "改善提案", "道具も育てる"],
  ["/settings", "設定・連携", "人とデータの境界"],
];
export function DockShell({
  children,
  user, workspaces, canViewFinance,
}: {
  children: ReactNode;
  user: string;
  canViewFinance: boolean;
  workspaces: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const page = dockPages.find(
    ([url]) => url === path || (url !== "/" && path.startsWith(url + "/")),
  );
  const title =
    path === "/projects/new"
      ? "新規案件登録｜最小限の入力"
      : path.startsWith("/projects/")
        ? "案件詳細｜工程・契約・タスク"
        : page
          ? (path === "/projects" ? "プロジェクト一覧" : page[1]) +
            "｜" +
            page[2]
          : "作業一覧";
  return (
    <div className="wd-shell">
      <aside id="workspace-navigation" className={"wd-side " + (menu ? "opened" : "")}>
        <Link href="/" className="wd-logo">
          with<span>dock</span>
          <small>OPERATIONS</small>
        </Link>
        <details className="wd-switch">
          <summary className="wd-workspace" aria-label="ページを切り替える。現在はwith dock">◆　with dock　⌄</summary>
          <div>
            {workspaces.filter(page => page.id !== WITH_DOCK_ID).map(({ id, name }) => (
              <button key={id} className="block w-full p-2 text-left" onClick={async () => {
                const result = await setWorkspace(id);
                if (result.error) setError(result.error);
                else { router.push("/"); router.refresh(); }
              }}>{name}</button>
            ))}
            {error && <p role="alert">{error}</p>}
            <span aria-current="true">✓　with dock</span>
          </div>
        </details>
        <nav aria-label="ワークスペース">
          {dockPages.filter(([url]) => !["/cash","/sales"].includes(url) || canViewFinance).map(([url, label]) => (
            <Link
              key={url}
              href={url}
              aria-current={url === page?.[0] ? "page" : undefined}
              onClick={() => setMenu(false)}
            >
              <i />
              {label}
            </Link>
          ))}
        </nav>
        <Link className="wd-sync" href="/settings#drive-sync">
          Drive同期状況
        </Link>
      </aside>
      <div className="wd-main">
        <header className="wd-top">
          <button onClick={() => setMenu(open => !open)} aria-expanded={menu} aria-controls="workspace-navigation">
            ☰ メニュー
          </button>
          <Link href="/">WORKSPACE / with dock</Link>
          <div>
            <Link href="/customers#search">顧客検索</Link>
            <Link href="/inbox">通知</Link>
            <Link href="/settings">◯ {user}</Link>
          </div>
        </header>
        <main id="main-content" className="wd-body">
          <h1>{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
