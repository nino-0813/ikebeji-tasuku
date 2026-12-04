"use client";

import type { ReactNode } from "react";
import type { Member } from "@/lib/types";
import { Nav, LINKS } from "./Nav";
import { useTaskUI } from "./TaskUI";

const dockLinks = [
  { href: "/", label: "ホーム" },
  { href: "/customers", label: "顧客理解" },
  { href: "/stickies", label: "作業付箋" },
  { href: "/months", label: "月別ビュー" },
  { href: "/goals", label: "目標の進捗" },
  { href: "/meetings", label: "打ち合わせ" },
  { href: "/customer-notes", label: "顧客ノート" },
  { href: "/sales", label: "売上台帳" },
  { href: "/cash", label: "目標・入金" },
  { href: "/projects", label: "プロジェクト" },
  { href: "/inbox", label: "インボックス" },
  { href: "/improvements", label: "改善提案" },
  { href: "/settings", label: "設定・連携" },
  { href: "/today", label: "今日" },
  { href: "/board", label: "ボード" },
];

export function WorkspaceFrame({ children, allMembers, dock, finance }: {
  children: ReactNode; allMembers: Member[]; dock: boolean; finance: boolean;
}) {
  const { workspaces, currentWorkspace, me } = useTaskUI();
  const links = dock
    ? dockLinks.filter(({ href }) => finance || (href !== "/cash" && href !== "/sales"))
    : LINKS;

  return (
    <div className="app-shell">
      <Nav key={currentWorkspace?.id} members={allMembers} me={me} workspaces={workspaces}
        currentWorkspace={currentWorkspace} links={links} allowCreateWorkspace={!dock} />
      <main id="main-content" className="app-main">
        <div className="page-content" key={currentWorkspace?.id}>{children}</div>
      </main>
    </div>
  );
}
