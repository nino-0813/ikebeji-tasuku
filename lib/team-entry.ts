export const noteKinds = { need:"要望・課題", decision:"決定事項", next:"次の約束" } as const;
export type EntryKind = keyof typeof noteKinds | "sale";
export type TeamEntry = {
  id: string; project_id: string | null; project_title: string; customer: string;
  author_id: string; kind: EntryKind; body: string; entry_date: string; amount: number | null;
};
export type EntryInput = Pick<TeamEntry,"id" | "project_id" | "customer" | "kind" | "body" | "entry_date" | "amount">;
export function shiftMonth(month: string, offset: number) {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0,7);
}
export function salesByProject(entries: TeamEntry[]) {
  const groups = new Map<string, { title: string; total: number }>();
  for (const row of entries) {
    if (row.kind !== "sale") continue;
    const key = row.project_id ?? row.project_title;
    const current = groups.get(key) ?? { title: row.project_title, total: 0 };
    current.total += row.amount ?? 0;
    groups.set(key, current);
  }
  return [...groups.values()].sort((a,b) => b.total - a.total);
}
