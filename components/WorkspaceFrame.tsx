"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { signOut } from "@/lib/actions";
import type { Member } from "@/lib/types";
import { DockShell, dockPages } from "./DockShell";
import { Nav, LINKS, WorkspaceSwitcher } from "./Nav";
import { useTaskUI } from "./TaskUI";
import { Avatar } from "./ui";

export function WorkspaceFrame({ children, allMembers, dock, finance }: {
  children: ReactNode; allMembers: Member[]; dock: boolean; finance: boolean;
}) {
  const path = usePathname();
  const { workspaces, currentWorkspace, me } = useTaskUI();
  const menu = useRef<HTMLDetailsElement>(null);
  const sheets: Record<string,string> = {stickies:"作業付箋",months:"月別ビュー",goals:"目標の進捗",meetings:"打ち合わせ","customer-notes":"顧客ノート",sales:"売上台帳"};
  const section = sheets[path.split("/")[1]];
  const links = dock
    ? dockPages.filter(([href]) => !["/cash","/sales"].includes(href) || finance).map(([href, label]) => ({ href, label }))
    : LINKS;
  if (!section) {
    if (dock && path !== "/") return <DockShell canViewFinance={finance} workspaces={workspaces} user={me?.name ?? "メンバー"}>{children}</DockShell>;
    return (
      <div className="app-shell">
        <Nav key={currentWorkspace?.id} members={allMembers} me={me} workspaces={workspaces} currentWorkspace={currentWorkspace}
          links={dock ? [...links, { href: "/today", label: "今日" }] : links} allowCreateWorkspace={!dock} />
        <main id="main-content" className="app-main"><div className="page-content" key={currentWorkspace?.id}>{children}</div></main>
      </div>
    );
  }
  const shortcuts = dock ? ["/projects", "/inbox"] : ["/today", "/projects"];
  return (
    <div className="journal-frame">
      <div className="journal-paper">
        <a className="skip-link" href="#main-content">本文へ移動</a>
        <header className="journal-top">
          <WorkspaceSwitcher workspaces={workspaces} currentWorkspace={currentWorkspace} members={allMembers} allowCreate={!dock} />
          <span className="journal-crumb">/　<Link href="/">ホーム</Link>　/　{section}</span>
          <nav aria-label="ワークスペースのナビゲーション">
            {links.filter(l => shortcuts.includes(l.href)).map(l => <Link className="journal-shortcut" key={l.href} href={l.href}>{l.label}</Link>)}
            <details ref={menu} className="journal-menu" onBlur={e => {
              if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
            }} onKeyDown={e => {
              if (e.key === "Escape" && menu.current) {
                menu.current.open = false;
                menu.current.querySelector("summary")?.focus();
              }
            }}>
              <summary><LayoutGrid size={15} />メニュー<ChevronDown size={13} /></summary>
              <div>
                {links.map(l => <Link key={l.href} onClick={() => { if (menu.current) menu.current.open = false; }} href={l.href}>{l.label}</Link>)}
                {dock && <><Link href="/today">今日の作業</Link><Link href="/customers#search">顧客検索</Link><Link href="/settings#drive-sync">Drive同期状況</Link></>}
                <form action={signOut}><button>ログアウト</button></form>
              </div>
            </details>
            {dock ? <Link aria-label={`${me?.name || "メンバー"}の設定`} href="/settings"><Avatar member={me} size={26} /></Link> : <Avatar member={me} size={26} />}
          </nav>
        </header>
        <main id="main-content" className="journal-body journal-desk" key={currentWorkspace?.id}>
          <nav className="desk-nav" aria-label="業務ページ"><Link href="/">← ホーム</Link>{Object.entries(sheets).filter(([key])=>key!=="sales" || !dock || finance).map(([key,label])=><Link key={key} href={"/"+key} aria-current={section===label ? "page" : undefined}>{label}</Link>)}</nav>
          {children}</main>
      </div>
    </div>
  );
}
