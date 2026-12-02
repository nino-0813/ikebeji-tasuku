"use server";

import { revalidatePath } from "next/cache";
import { getActiveWorkspaceId, getMe, getProject } from "./data";
import { requireDock } from "./dock-access";
import { isDockDate } from "./dock-project";
import { WITH_DOCK_ID } from "./meeting-inbox";
import { db } from "./supabase";
import { noteKinds, type EntryInput } from "./team-entry";

export async function saveTeamEntry(workspace: string, input: EntryInput): Promise<{ error?: string }> {
  if (workspace !== await getActiveWorkspaceId()) return { error:"ワークスペースが変わりました。ページを開き直してください。" };
  const sale = input.kind === "sale";
  if (workspace === WITH_DOCK_ID) {
    if (sale) await requireDock("view_finance");
    await requireDock(sale ? "edit_finance" : "edit_operations");
  }
  const author = await getMe();
  const customer = input.customer.trim(), body = input.body.trim();
  if (!author || !isDockDate(input.entry_date) || (!sale && !Object.hasOwn(noteKinds, input.kind)) ||
      !body || body.length > 3000 || !customer || customer.length > 160 ||
      !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(input.id))
    return { error:"日付・顧客名・記録内容を確認してください。" };
  if (sale && (!Number.isSafeInteger(input.amount) || !input.amount || Math.abs(input.amount) > 999999999999))
    return { error:"金額を0円以外の整数で入力してください。" };
  const project = input.project_id ? await getProject(input.project_id) : null;
  if ((sale || input.project_id) && (!project || project.archived)) return { error:"登録先の案件を選び直してください。" };
  const row = { id:input.id, workspace_id:workspace, author_id:author.id, project_id:project?.id ?? null,
    project_title:project?.title ?? "", customer, body, kind:input.kind, entry_date:input.entry_date, amount:sale ? input.amount : null };
  const { error } = await db.from("tm_team_entries").insert(row);
  if (error) {
    if (error.code !== "23505") return { error:"保存できませんでした。入力内容を残したまま再試行できます。" };
    const { data } = await db.from("tm_team_entries").select("*").eq("id",row.id).eq("workspace_id",workspace).maybeSingle();
    if (!data || Object.entries(row).some(([key,value]) => data[key] !== value)) return { error:"別の記録と重複しました。画面を開き直してください。" };
  }
  revalidatePath(sale ? "/sales" : "/customer-notes");
  return {};
}
