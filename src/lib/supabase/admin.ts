// サーバー専用 Supabase クライアント(service-role / RLSバイパス)。
// Webhook 取込のようにログインセッションが無い経路で使う。
// SUPABASE_SERVICE_ROLE_KEY は絶対にクライアントへ露出させないこと(サーバー環境変数のみ)。
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export function hasServiceRole(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function supabaseAdmin(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY が未設定です。Webhook取込にはサーバー専用のservice-roleキーが必要です。",
    );
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
