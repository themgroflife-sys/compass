// POST /api/ingest/transcript — tl;dv の TranscriptReady Webhook 受信口。
// 認証セッションが無いため公開パス。共有シークレットで保護し、内部は service-role で保存。
// 将来 tl;dv の正式な署名検証が出たらそれに置換する。
import { NextResponse } from "next/server";
import { hasServiceRole } from "@/lib/supabase/admin";
import { normalizeTldvWebhook } from "@/lib/ingest/adapters/tldv";
import { ingestNormalized } from "@/lib/ingest/core";

export const runtime = "nodejs";
export const maxDuration = 60;

// tl;dv の疎通確認(GET)に応答
export async function GET() {
  return NextResponse.json({ ok: true, endpoint: "tldv transcript ingest" });
}

export async function POST(req: Request) {
  // 共有シークレット検証(設定時のみ)
  const secret = process.env.INGEST_WEBHOOK_SECRET;
  if (secret) {
    const got = req.headers.get("x-ingest-secret") ?? new URL(req.url).searchParams.get("secret");
    if (got !== secret) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  if (!hasServiceRole()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY が未設定です(Webhook取込に必須)。" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "リクエストボディが不正です" }, { status: 400 });
  }

  try {
    const normalized = await normalizeTldvWebhook(body);
    const result = await ingestNormalized(normalized);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    console.error("[ingest/transcript] failed:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "取込に失敗しました" },
      { status: 500 },
    );
  }
}
