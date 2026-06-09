// POST /api/commit
// 人間が承認した解析結果(議事録+タスク+案件提案)を Supabase に保存する。
import { NextResponse } from "next/server";
import { commitAnalysis, type CommitPayload } from "@/lib/persist";
import { hasSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!hasSupabase()) {
    return NextResponse.json(
      { error: "Supabase 未設定です。.env.local を確認してください。" },
      { status: 503 },
    );
  }

  let body: CommitPayload;
  try {
    body = (await request.json()) as CommitPayload;
  } catch {
    return NextResponse.json({ error: "リクエストボディが不正です" }, { status: 400 });
  }

  if (!body?.minutes || !Array.isArray(body.tasks)) {
    return NextResponse.json({ error: "minutes と tasks が必要です" }, { status: 400 });
  }

  try {
    const result = await commitAnalysis(body);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[commit] failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存に失敗しました" },
      { status: 500 },
    );
  }
}
