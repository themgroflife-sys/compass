// 承認された解析結果を Supabase に永続化する(ログインユーザーとして / RLS有効)。
// クライアント > 案件 を find-or-create し、作成者を案件メンバーに登録してから
// 会議・原文(transcript)・議事録・タスクを作成する。
// 「最終意思決定は人間」: ここに来るのは人間が承認したタスクのみ。
import { supabaseServer } from "@/lib/supabase/server";
import type { ExtractedTask, Minutes, ProjectSuggestion } from "@/lib/types";

export interface CommitPayload {
  minutes: Minutes;
  tasks: ExtractedTask[]; // 承認済みのみ
  projectSuggestion: ProjectSuggestion;
  transcript: string;
  mode: "gemini" | "mock";
}

export interface CommitResult {
  projectId: string;
  clientId: string;
  meetingId: string;
  taskCount: number;
  projectName: string;
  createdProject: boolean;
}

export async function commitAnalysis(p: CommitPayload): Promise<CommitResult> {
  const db = await supabaseServer();

  // 認証ユーザー → member 解決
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
  const memberId = member.id;

  const clientName = p.minutes.client_name?.trim() || "（クライアント未設定）";
  const projectName = p.minutes.project_name?.trim() || "（案件未設定）";

  // 1) クライアント find-or-create
  let clientId: string;
  {
    const { data: found, error } = await db
      .from("clients")
      .select("id")
      .eq("name", clientName)
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`clients select: ${error.message}`);
    if (found) {
      clientId = found.id;
    } else {
      const { data, error: insErr } = await db
        .from("clients")
        .insert({ name: clientName })
        .select("id")
        .single();
      if (insErr) throw new Error(`clients insert: ${insErr.message}`);
      clientId = data.id;
    }
  }

  // 2) 案件: 既存更新提案/同名既存ならそれを使い、なければ新規作成
  let projectId: string;
  let createdProject = false;
  const existingId =
    p.projectSuggestion.action === "update_existing" &&
    p.projectSuggestion.matched_project_id
      ? p.projectSuggestion.matched_project_id
      : (
          await db
            .from("projects")
            .select("id")
            .eq("client_id", clientId)
            .eq("name", projectName)
            .limit(1)
            .maybeSingle()
        ).data?.id;

  if (existingId) {
    projectId = existingId;
  } else {
    // RLS: 作成直後は未メンバーで返却SELECTが通らないため id を自前生成して挿入する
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

  // 3) 作成者を案件メンバーに登録(以降の挿入で is_project_member を満たすため先に行う)
  {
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
      source: "manual",
      title: p.minutes.title ?? null,
      occurred_at: p.minutes.meeting_date
        ? `${p.minutes.meeting_date}T00:00:00Z`
        : null,
    })
    .select("id")
    .single();
  if (meetErr) throw new Error(`meetings insert: ${meetErr.message}`);
  const meetingId = meeting.id;

  // 5) 原文(source of truth)。録画は保存しない方針のためテキストのみ。
  const { error: trErr } = await db.from("transcripts").insert({
    meeting_id: meetingId,
    source: "manual",
    segments: [],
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
    next_actions: p.tasks.map((t) => ({
      title: t.title,
      assignee: t.assignee,
      due_date: t.due_date,
    })),
    generated_by: p.mode,
    approved_by: memberId,
  });
  if (minErr) throw new Error(`minutes insert: ${minErr.message}`);

  // 新規案件なら「なぜ生まれたか」を辿れるよう起点会議を記録
  if (createdProject) {
    await db
      .from("projects")
      .update({ origin_meeting_id: meetingId })
      .eq("id", projectId);
  }

  // 7) タスク(承認済み)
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

  return {
    projectId,
    clientId,
    meetingId,
    taskCount: p.tasks.length,
    projectName,
    createdProject,
  };
}
