// サーバー側 Supabase クライアント(ルートハンドラ / サーバーコンポーネント用)。
// 現状は認証前フェーズのため publishable(anon) キー + 暫定RLSで動作。
// 認証増分で @supabase/ssr の createServerClient(cookieセッション)へ差し替え、RLSを auth.uid() ベースに切替える。
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export function supabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase の環境変数が未設定です。.env.local の NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY を確認してください。",
    );
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false },
  });
}

export function hasSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
