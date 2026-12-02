import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnvironment } from "./supabase-environment.mjs";

export class SetupError extends Error {}

let client: SupabaseClient | null = null;

export function createSupabaseClient(): SupabaseClient {
  const { url, serviceKey } = supabaseEnvironment();
  if (!url || !serviceKey) {
    throw new SetupError("SUPABASE_ENV_MISSING");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function init(): SupabaseClient {
  return client ??= createSupabaseClient();
}

export function isConfigured(): boolean {
  const { url, serviceKey } = supabaseEnvironment();
  return Boolean(url && serviceKey);
}

/**
 * サーバー専用クライアント。テーブルは全て RLS 有効・公開ポリシー無しなので、
 * DB へのアクセスは必ずこのクライアント（= サーバー側）を経由する。
 * 環境変数が未設定でも import 時には落とさず、実際に使った時に SetupError を投げる。
 */
export const db = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    return Reflect.get(init(), prop, receiver);
  },
});
