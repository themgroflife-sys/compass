// POST /api/analyze
// 手動ペースト経路: 文字起こしテキストを受け取り、議事録・タスク候補・案件提案を返す。
// 将来 tl;dv の TranscriptReady Webhook(/api/ingest/transcript)も、正規化後この解析を共有する。

import { NextResponse } from "next/server";
import { analyzeTranscript } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストボディが不正です" }, { status: 400 });
  }

  const transcript =
    typeof body === "object" && body !== null && "transcript" in body
      ? String((body as { transcript: unknown }).transcript ?? "")
      : "";

  if (transcript.trim().length < 20) {
    return NextResponse.json(
      { error: "文字起こしが短すぎます。会議の文字起こしを貼り付けてください。" },
      { status: 400 },
    );
  }

  try {
    // 将来は DB から既存案件一覧を渡してマッピング精度を上げる(今は空)
    const result = await analyzeTranscript(transcript, []);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[analyze] failed:", err);
    return NextResponse.json(
      {
        error:
          "解析に失敗しました。GEMINI_API_KEY の設定とモデル名を確認してください。",
      },
      { status: 500 },
    );
  }
}
