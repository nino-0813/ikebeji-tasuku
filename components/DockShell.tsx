"use client";

import { setWorkspace } from "@/lib/actions";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import Image from "next/image";
import orbit from "@/public/with-dock/orbit.png";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

const primary = [
  { href: "/", label: "ホーム", icon: "⌂", tone: "mint" },
  { href: "/customers", label: "顧客", icon: "◉", tone: "mint" },
  { href: "/meetings", label: "打ち合わせ", icon: "▤", tone: "blue" },
  { href: "/cash", label: "目標・入金", icon: "¥", tone: "orange" },
] as const;
const secondary = [
  { href: "/projects", label: "プロジェクト", icon: "□", tone: "violet" },
  { href: "/inbox", label: "インボックス", icon: "↳", tone: "blue" },
  { href: "/improvements", label: "改善提案", icon: "✧", tone: "orange" },
  { href: "/settings", label: "設定・連携", icon: "⚙", tone: "mint" },
] as const;
const pageTitles: Record<string, string> = { "/today": "今日の作業", "/goals": "目標", "/board": "ボード" };

export function DockShell({ children, user, workspaces, canViewFinance, preview = false }: {
  children: ReactNode;
  user: string;
  canViewFinance: boolean;
  preview?: boolean;
  workspaces: { id: string; name: string }[];
}) {
  const router = useRouter();
  const path = usePathname();
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuPanel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menu) return;
    const active = menuPanel.current?.querySelector<HTMLAnchorElement>('nav a[aria-current="page"]');
    (active ?? menuPanel.current?.querySelector<HTMLAnchorElement>("nav a"))?.focus();
  }, [menu]);

  function dismissMenu() {
    setMenu(false);
    menuButton.current?.focus();
  }
  const pages = [...primary, ...secondary];
  const page = pages.find(({ href }) => href === path || (href !== "/" && path.startsWith(href + "/")));
  const title = path === "/projects/new" ? "新規案件登録"
    : path.startsWith("/projects/") ? "案件詳細"
      : page?.label ?? pageTitles[path] ?? "作業一覧";
  const ownTitle = path === "/" || path === "/meetings" || path.startsWith("/meetings/");

  function navigation(items: typeof pages, label: string) {
    return (
      <nav aria-label={label}>
        {items.filter(({ href }) => href !== "/cash" || canViewFinance).map(({ href, label, icon, tone }) => (
          <Link key={href} href={href} aria-current={href === page?.href ? "page" : undefined} onClick={() => setMenu(false)}>
            <span className="wd-nav-icon" data-tone={tone} aria-hidden="true">{icon}</span>
            {label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <div className="wd-shell">
      <aside id="workspace-navigation" ref={menuPanel} className={"wd-side" + (menu ? " opened" : "")} onKeyDown={event => {
        if (menu && event.key === "Escape") dismissMenu();
      }}>
        <Link href="/" className="wd-logo" aria-label="with dock ホーム" onClick={() => setMenu(false)}>
          <Image src={orbit} alt="" width={42} height={42} />
          <span>with<b>dock</b></span>
        </Link>
        {navigation([...primary], "メインメニュー")}
        {navigation([...secondary], "業務メニュー")}
        {!preview && <details className="wd-switch">
          <summary className="wd-workspace">ワークスペース<span aria-hidden="true">⌄</span></summary>
          <div>
            {workspaces.filter(item => item.id !== WITH_DOCK_ID).map(({ id, name }) => (
              <button key={id} className="block w-full p-2 text-left" onClick={async () => {
                const result = await setWorkspace(id);
                if (result.error) setError(result.error);
                else { setMenu(false); router.push("/"); router.refresh(); }
              }}>{name}</button>
            ))}
            {error && <p role="alert">{error}</p>}
            <span aria-current="true">✓ with dock</span>
          </div>
        </details>}
      </aside>
      {menu && <button className="wd-mobile-overlay" type="button" aria-label="メニューを閉じる" onClick={dismissMenu} />}
      <div className="wd-main">
        <header className="wd-top">
          <button ref={menuButton} type="button" onClick={() => setMenu(open => !open)} aria-expanded={menu} aria-controls="workspace-navigation">
            <span aria-hidden="true">{menu ? "×" : "☰"}</span> メニュー
          </button>
          <Link href="/" className="wd-mobile-logo" aria-label="with dock ホーム">
            <Image src={orbit} alt="" width={32} height={32} />
            <strong>with<b>dock</b></strong>
          </Link>
          <span className="wd-breadcrumb">{preview ? "with dock プレビュー" : path === "/" ? "ワークスペース" : title}</span>
          <div className="wd-top-links">
            {preview && <span className="wd-badge" data-tone="mint">閲覧用</span>}
            <Link href="/customers#search" className="wd-quick-search"><span aria-hidden="true">⌕</span> 顧客を検索</Link>
            <Link href="/settings" className="wd-account" aria-label={user + "の設定"}><span aria-hidden="true">{user.slice(0, 1)}</span>{user}</Link>
          </div>
        </header>
        <main id="main-content" className="wd-body">
          {!ownTitle && <h1>{title}</h1>}
          {children}
        </main>
      </div>
    </div>
  );
}
