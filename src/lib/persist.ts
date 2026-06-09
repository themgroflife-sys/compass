// 解析結果を Supabase に永続化する。
// 2経路に対応:
//  (A) セッション経路(手動ペースト): ログインユーザーとして RLS 下で保存(既定)。
//  (B) service-role 経路(Webhook取込): ctx.db に admin クライアント, ctx.memberId にオーナーを渡す。
//      RLSをバイパスするため project_members は手動登録(ensureMembership)。external_id で冪等化。
import { supabaseServer } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";
import type { ExtractedTask, Minutes, ProjectSuggestion } from "@/lib/types";

type DB = SupabaseClient<Database>;
type Source = Database["public"]["Enums"]["meeting_source"];

export interface CommitPayload {
  minutes: Minutes;
  tasks: ExtractedTask[]; // 承認済み(手動) or AI候補(取込)
  projectSuggestion: ProjectSuggestion;
  transcript: string;
  mode: "gemini" | "mock";
}

export interface CommitContext {
  db?: DB; // 既定: セッションクライアント
  memberId?: string; // 既定: セッションから解決
  source?: Source; // 既定: 'manual'
  externalId?: string | null; // 冪等キー(tl;dv meetingId 等)
  segments?: Json; // 構造化セグメント(取込時)。既定: []
  ensureMembership?: boolean; // true: project_members を手動登録(admin経路)
}

export interface CommitResult {
  projectId: string;
  clientId: string;
  meetingId: string;
  taskCount: number;
  projectName: string;
  createdProject: boolean;
  skipped?: boolean; // 冪等スキップ時 true
}

export async function commitAnalysis(
  p: CommitPayload,
  ctx: CommitContext = {},
): Promise<CommitResult> {
  const db: DB = ctx.db ?? (await supabaseServer());
  const source: Source = ctx.source ?? "manual";

  // 認証ユーザー → member 解決(取込時は ctx.memberId を使用)
  let memberId = ctx.memberId;
  if (!memberId) {
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) throw new Error("ログインが必要です");
    const { data: member, error: memErr } = await db
      .from("members")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (memErr) throw new Error(`members: ${memErr.message}`);
    if (!member) throw new Error("メンバー情報が見つかりません");
    memberId = member.id;
  }

  // 冪等性: 同一 (source, external_id) の会議が既にあれば取込スキップ
  if (ctx.externalId) {
    const { data: existing } = await db
      .from("meetings")
      .select("id, project_id")
      .eq("source", source)
      .eq("external_id", ctx.externalId)
      .maybeSingle();
    if (existing) {
      return {
        projectId: existing.project_id ?? "",
        clientId: "",
        meetingId: existing.id,
        taskCount: 0,
        projectName: p.minutes.project_name ?? "",
        createdProject: false,
        skipped: true,
      };
    }
  }

  const clientName = p.minutes.client_name?.trim() || "（クライアント未設定）";
  const projectName = p.minutes.project_name?.trim() || "（案件未設定）";

  // 1) クライアント find-or-create
  let clientId: string;
  {
    const { data: found, error } = await db
      .from("clients").select("id").eq("name", clientName).limit(1).maybeSingle();
    if (error) throw new Error(`clients select: ${error.message}`);
    if (found) clientId = found.id;
    else {
      const { data, error: insErr } = await db
        .from("clients").insert({ name: clientName }).select("id").single();
      if (insErr) throw new Error(`clients insert: ${insErr.message}`);
      clientId = data.id;
    }
  }

  // 2) 案件 find-or-create
  let projectId: string;
  let createdProject = false;
  const existingId =
    p.projectSuggestion.action === "update_existing" && p.projectSuggestion.matched_project_id
      ? p.projectSuggestion.matched_project_id
      : (
          await db.from("projects").select("id").eq("client_id", clientId).eq("name", projectName).limit(1).maybeSingle()
        ).data?.id;

  if (existingId) {
    projectId = existingId;
  } else {
    projectId = crypto.randomUUID();
    const { error: insErr } = await db.from("projects").insert({
      id: projectId,
      client_id: clientId,
      name: projectName,
      status: "active",
      description: p.minutes.summary ?? null,
    });
    if (insErr) throw new Error(`projects insert: ${insErr.message}`);
    createdProject = true;
  }

  // 3) 案件メンバー登録
  //    セッション経路は projects の AFTER INSERT トリガが auto 登録する。
  //    admin 経路(取込)は auth.uid() が無くトリガが効かないので手動登録する。
  if (ctx.ensureMembership) {
    const { error } = await db
      .from("project_members")
      .upsert(
        { project_id: projectId, member_id: memberId, role: "owner" },
        { onConflict: "project_id,member_id", ignoreDuplicates: true },
      );
    if (error) throw new Error(`project_members: ${error.message}`);
  }

  // 4) 会議
  const { data: meeting, error: meetErr } = await db
    .from("meetings")
    .insert({
      client_id: clientId,
      project_id: projectId,
      source,
      external_id: ctx.externalId ?? null,
      title: p.minutes.title ?? null,
      occurred_at: p.minutes.meeting_date ? `${p.minutes.meeting_date}T00:00:00Z` : null,
    })
    .select("id")
    .single();
  if (meetErr) throw new Error(`meetings insert: ${meetErr.message}`);
  const meetingId = meeting.id;

  // 5) 原文(source of truth)
  const { error: trErr } = await db.from("transcripts").insert({
    meeting_id: meetingId,
    source,
    segments: ctx.segments ?? [],
    raw_payload: { text: p.transcript },
  });
  if (trErr) throw new Error(`transcripts insert: ${trErr.message}`);

  // 6) 議事録
  const { error: minErr } = await db.from("minutes").insert({
    meeting_id: meetingId,
    title: p.minutes.title ?? null,
    summary: p.minutes.summary ?? null,
    decisions: p.minutes.decisions ?? [],
    discussion: p.minutes.discussion_points ?? [],
    next_actions: p.tasks.map((t) => ({ title: t.title, assignee: t.assignee, due_date: t.due_date })),
    generated_by: p.mode,
    approved_by: memberId,
  });
  if (minErr) throw new Error(`minutes insert: ${minErr.message}`);

  if (createdProject) {
    await db.from("projects").update({ origin_meeting_id: meetingId }).eq("id", projectId);
  }

  // 7) タスク
  if (p.tasks.length > 0) {
    const rows = p.tasks.map((t) => ({
      project_id: projectId,
      title: t.title,
      description: t.description ?? null,
      assignee_name: t.assignee ?? null,
      owner_kind: t.owner_type,
      priority: t.priority,
      due_date: t.due_date ?? null,
      source_meeting_id: meetingId,
      source_quote: t.source_quote ?? null,
      created_by: "ai" as const,
      approved_by: memberId,
      status: "todo" as const,
    }));
    const { error: taskErr } = await db.from("tasks").insert(rows);
    if (taskErr) throw new Error(`tasks insert: ${taskErr.message}`);
  }

  return { projectId, clientId, meetingId, taskCount: p.tasks.length, projectName, createdProject };
}
