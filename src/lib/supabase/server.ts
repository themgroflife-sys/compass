// サーバー側 Supabase クライアント(Cookie セッション対応)。
// ログイン中のユーザーとして DB にアクセスするため、RLS(案件メンバーシップ)が効く。
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";

export function hasSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // Server Component から呼ばれた場合は set 不可。middleware がセッションを更新する。
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            /* noop in Server Components */
          }
        },
      },
    },
  );
}

/** 現在ログイン中ユーザーの member 行(なければ null) */
export async function currentMember() {
  const db = await supabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db
    .from("members")
    .select("id, name, email, role")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  return data;
}
