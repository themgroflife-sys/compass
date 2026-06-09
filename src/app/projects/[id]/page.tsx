// 案件詳細: タスク(誰が・いつまでに・何を)と、経緯(議事録)を表示。
import Link from "next/link";
import TopBar from "@/components/TopBar";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";
import { PROJECT_STATUS, TASK_STATUS, PRIORITY, OWNER, dueMeta } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function ProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasSupabase()) return <Shell><Notice>Supabase 未設定です。</Notice></Shell>;
  const db = await supabaseServer();

  const { data: project, error } = await db
    .from("projects")
    .select("id, name, status, due_date, start_date, description, clients(name)")
    .eq("id", id)
    .maybeSingle();

  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;
  if (!project) return <Shell><Notice>案件が見つかりません。</Notice></Shell>;

  const { data: taskRows } = await db
    .from("tasks").select("*").eq("project_id", id)
    .order("due_date", { ascending: true, nullsFirst: false });
  const tasks = taskRows ?? [];

  const { data: meetingRows } = await db
    .from("meetings")
    .select("id, title, occurred_at, source, minutes(summary, decisions, discussion, created_at)")
    .eq("project_id", id)
    .order("occurred_at", { ascending: false });
  const meetings = meetingRows ?? [];

  const status = PROJECT_STATUS[project.status] ?? PROJECT_STATUS.active;
  const client = (project.clients as { name: string } | null)?.name ?? "（クライアント未設定）";
  const open = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length;

  return (
    <Shell>
      <Link href="/projects" className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600">
        ← 案件一覧
      </Link>

      {/* 案件ヘッダ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">🏢 {client}</span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${status.cls}`}>{status.label}</span>
        </div>
        <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">{project.name}</h1>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Chip>開始 {project.start_date ?? "未定"}</Chip>
          <Chip>納期 {project.due_date ?? "未定"}</Chip>
          <Chip>未完了 {open} 件</Chip>
        </div>
        {project.description && <p className="mt-3.5 text-sm leading-relaxed text-slate-600">{project.description}</p>}
      </div>

      {/* タスク */}
      <section className="mt-6">
        <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">タスク · {tasks.length}</h2>
        <div className="space-y-2.5">
          {tasks.length === 0 && <p className="text-sm text-slate-400">タスクはまだありません。</p>}
          {tasks.map((t) => {
            const due = dueMeta(t.due_date);
            const pr = PRIORITY[t.priority] ?? PRIORITY.medium;
            const st = TASK_STATUS[t.status] ?? TASK_STATUS.todo;
            return (
              <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.label}</span>
                      <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${pr.cls}`}>優先度 {pr.label}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-800">{t.title}</p>
                    {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
                  </div>
                  {t.owner_kind === "delegated" && (
                    <span className="shrink-0 rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] text-violet-600 ring-1 ring-violet-100">
                      Slack通知 · Phase 2
                    </span>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>区分 <span className="font-medium text-slate-700">{OWNER[t.owner_kind]}</span></span>
                  <span>担当 <span className="font-medium text-slate-700">{t.assignee_name ?? "未定"}</span></span>
                  <span>
                    期限 <span className="font-medium text-slate-700">{t.due_date ?? "未定"}</span>
                    {due && <span className={`ml-1 ${due.cls}`}>({due.label})</span>}
                  </span>
                </div>
                {t.source_quote && (
                  <p className="mt-2.5 border-l-2 border-slate-200 pl-2.5 text-xs italic text-slate-400">“{t.source_quote}”</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 経緯(議事録) */}
      <section className="mt-7">
        <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">経緯（議事録）· {meetings.length}</h2>
        <div className="space-y-3">
          {meetings.length === 0 && <p className="text-sm text-slate-400">議事録はまだありません。</p>}
          {meetings.map((m) => {
            const mins = (m.minutes ?? []) as { summary: string | null; decisions: unknown; created_at: string }[];
            const min = mins[0];
            const decisions = Array.isArray(min?.decisions) ? (min!.decisions as string[]) : [];
            return (
              <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">{m.title ?? "（無題の会議）"}</h3>
                  <span className="text-[11px] text-slate-400">
                    {m.occurred_at ? new Date(m.occurred_at).toLocaleDateString("ja-JP") : ""}
                  </span>
                </div>
                {min?.summary && <p className="mt-2 text-sm leading-relaxed text-slate-600">{min.summary}</p>}
                {decisions.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {decisions.map((d, i) => (
                      <li key={i} className="flex gap-2 text-sm text-slate-600">
                        <span className="mt-0.5 font-semibold text-emerald-500">✓</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full">
      <TopBar active="projects" />
      <main className="mx-auto max-w-3xl px-5 py-7">{children}</main>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{children}</span>;
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">{children}</div>;
}
