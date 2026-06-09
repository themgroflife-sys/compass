// 取込コア: 正規化済み文字起こし → オーナー解決 → Gemini解析 → service-roleで永続化。
// ベンダー非依存(NormalizedTranscript を受け取るだけ)。tl;dv/Recall どちらのアダプタからも使える。
import { supabaseAdmin } from "@/lib/supabase/admin";
import { analyzeTranscript } from "@/lib/gemini";
import { commitAnalysis, type CommitResult } from "@/lib/persist";
import type { NormalizedTranscript } from "@/lib/ingest/adapters/tldv";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";

type DB = SupabaseClient<Database>;

// 取込会議のオーナー(案件メンバー)を決める:
// organizerメール → members.email、無ければ INGEST_DEFAULT_OWNER_EMAIL、無ければ owner/先頭member。
async function resolveOwnerMemberId(db: DB, organizerEmail: string | null): Promise<string> {
  const tryEmail = async (email?: string | null) => {
    if (!email) return null;
    const { data } = await db.from("members").select("id").eq("email", email).maybeSingle();
    return data?.id ?? null;
  };

  return (
    (await tryEmail(organizerEmail)) ??
    (await tryEmail(process.env.INGEST_DEFAULT_OWNER_EMAIL)) ??
    (await db.from("members").select("id").eq("role", "owner").limit(1).maybeSingle()).data?.id ??
    (await db.from("members").select("id").order("created_at", { ascending: true }).limit(1).maybeSingle()).data?.id ??
    (() => {
      throw new Error("オーナーとなる member が存在しません。先に1人ログイン(登録)してください。");
    })()
  );
}

export async function ingestNormalized(n: NormalizedTranscript): Promise<CommitResult> {
  const db = supabaseAdmin();
  if (!n.transcriptText || n.transcriptText.trim().length < 20) {
    throw new Error("文字起こしが空でした(API取得には TLDV_API_KEY が必要な場合があります)");
  }

  const memberId = await resolveOwnerMemberId(db, n.organizerEmail);
  const result = await analyzeTranscript(n.transcriptText);

  return commitAnalysis(
    {
      minutes: {
        ...result.minutes,
        title: result.minutes.title ?? n.title ?? "（無題の会議）",
        meeting_date: result.minutes.meeting_date ?? (n.occurredAt ? n.occurredAt.slice(0, 10) : null),
      },
      tasks: result.tasks,
      projectSuggestion: result.projectSuggestion,
      transcript: n.transcriptText,
      mode: result.mode,
    },
    {
      db,
      memberId,
      source: n.source,
      externalId: n.externalId,
      segments: n.segments as unknown as Json,
      ensureMembership: true,
    },
  );
}
