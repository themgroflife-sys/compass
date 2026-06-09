// 案件詳細: タスク(誰が・いつまでに・何を)と、経緯(議事録)を表示。
import Link from "next/link";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";
import { PROJECT_STATUS, TASK_STATUS, PRIORITY, OWNER, dueMeta } from "@/lib/labels";
import SignOutButton from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function ProjectDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!hasSupabase()) {
    return <Shell><Notice>Supabase 未設定です。</Notice></Shell>;
  }
  const db = await supabaseServer();

  const { data: project, error } = await db
    .from("projects")
    .select("id, name, status, due_date, start_date, description, clients(name)")
    .eq("id", id)
    .maybeSingle();

  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;
  if (!project) return <Shell><Notice>案件が見つかりません。</Notice></Shell>;

  const { data: taskRows } = await db
    .from("tasks")
    .select("*")
    .eq("project_id", id)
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

  return (
    <Shell>
      {/* 案件ヘッダ */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">🏢 {client}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>
        </div>
        <h2 className="mt-1 text-xl font-bold">{project.name}</h2>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>開始: {project.start_date ?? "未定"}</span>
          <span>納期: {project.due_date ?? "未定"}</span>
        </div>
        {project.description && (
          <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{project.description}</p>
        )}
      </div>

      {/* タスク */}
      <section className="mt-5">
        <h3 className="mb-2 text-sm font-semibold">タスク <span className="text-slate-400">({tasks.length}件)</span></h3>
        <div className="space-y-2">
          {tasks.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400">タスクはまだありません。</p>
          )}
          {tasks.map((t) => {
            const due = dueMeta(t.due_date);
            const pr = PRIORITY[t.priority] ?? PRIORITY.medium;
            const st = TASK_STATUS[t.status] ?? TASK_STATUS.todo;
            return (
              <div key={t.id} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${pr.cls}`}>優先度 {pr.label}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold">{t.title}</p>
                    {t.description && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.description}</p>}
                  </div>
                  {t.owner_kind === "delegated" && (
                    <span className="shrink-0 rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                      Slack通知(Phase 2)
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <span>区分: {OWNER[t.owner_kind]}</span>
                  <span>担当: {t.assignee_name ?? "未定"}</span>
                  <span>
                    期限: {t.due_date ?? "未定"}
                    {due && <span className={`ml-1 font-medium ${due.cls}`}>({due.label})</span>}
                  </span>
                </div>
                {t.source_quote && (
                  <p className="mt-2 border-l-2 border-slate-200 pl-2 text-xs italic text-slate-400 dark:border-neutral-700">
                    “{t.source_quote}”
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 経緯(議事録) */}
      <section className="mt-6">
        <h3 className="mb-2 text-sm font-semibold">経緯(議事録) <span className="text-slate-400">({meetings.length}件)</span></h3>
        <div className="space-y-3">
          {meetings.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400">議事録はまだありません。</p>
          )}
          {meetings.map((m) => {
            const mins = (m.minutes ?? []) as {
              summary: string | null;
              decisions: unknown;
              created_at: string;
            }[];
            const min = mins[0];
            const decisions = Array.isArray(min?.decisions) ? (min!.decisions as string[]) : [];
            return (
              <div key={m.id} className="rounded-lg border border-slate-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold">{m.title ?? "（無題の会議）"}</h4>
                  <span className="text-xs text-slate-400">
                    {m.occurred_at ? new Date(m.occurred_at).toLocaleDateString("ja-JP") : ""}
                  </span>
                </div>
                {min?.summary && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{min.summary}</p>
                )}
                {decisions.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {decisions.map((d, i) => (
                      <li key={i} className="flex gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <span className="text-emerald-600">✓</span>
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
    <div className="min-h-full bg-slate-50 text-slate-900 dark:bg-neutral-950 dark:text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/projects" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 font-bold text-white">C</span>
            <div>
              <h1 className="text-sm font-semibold leading-tight">Compass</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">← 案件一覧</p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              + 文字起こしを解析
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
      {children}
    </div>
  );
}
