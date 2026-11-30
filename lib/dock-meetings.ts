import "server-only";
import { cache } from "react";
import { db } from "./supabase";
import { getMeetings } from "./data";

export function isDockId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
}

export function dockMeetingId(source: string | null) {
  const id = source?.startsWith("/meetings/") ? source.slice("/meetings/".length) : null;
  return isDockId(id) ? id : null;
}

export const getDockCustomers = cache(async () => {
  const { data, error } = await db.from("dock_customers")
    .select("id,name,stage,summary,next_action,prefecture,address,email,phone,history_url,created_at")
    .order("name");
  if (error) throw new Error("顧客情報を取得できませんでした。");
  return data;
});

export const getDockMeetings = cache(async () => {
  const [meetings, history, customers] = await Promise.all([
    getMeetings(),
    db.from("dock_history").select("customer_id,source_url").eq("source_kind", "meeting").like("source_url", "/meetings/%"),
    getDockCustomers(),
  ]);
  if (history.error) throw new Error("打ち合わせの紐づけを取得できませんでした。");
  const customersById = new Map(customers.map(customer => [customer.id, customer]));
  const linked = new Map<string, Map<string, string>>();
  for (const record of history.data) {
    const id = dockMeetingId(record.source_url);
    const customer = customersById.get(record.customer_id);
    if (!id || !customer) continue;
    if (!linked.has(id)) linked.set(id, new Map());
    linked.get(id)?.set(customer.id, customer.name);
  }
  return meetings.map(meeting => ({
    ...meeting,
    customers: Array.from(linked.get(meeting.id) ?? [], ([id, name]) => ({ id, name })),
  }));
});
