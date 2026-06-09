// タイムライン(ガント風): 全案件のステータス・期間・タスク期限を一目で。
import TopBar from "@/components/TopBar";
import Timeline, { type TimelineProject } from "@/components/Timeline";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TimelinePage() {
  if (!hasSupabase()) {
    return <Shell><Notice>Supabase 未設定です。</Notice></Shell>;
  }
  const db = await supabaseServer();
  const { data, error } = await db
    .from("projects")
    .select("id, name, status, start_date, due_date, clients(name), tasks(id, title, due_date, status)")
    .order("created_at", { ascending: false });

  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;

  const projects: TimelineProject[] = (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    clientName: (p.clients as { name: string } | null)?.name ?? "（クライアント未設定）",
    status: p.status,
    start_date: p.start_date,
    due_date: p.due_date,
    tasks: ((p.tasks ?? []) as TimelineProject["tasks"]).map((t) => ({
      id: t.id, title: t.title, due_date: t.due_date, status: t.status,
    })),
  }));

  return (
    <Shell>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">タイムライン</h1>
          <p className="mt-0.5 text-sm text-slate-400">案件の期間とタスク期限を時間軸で</p>
        </div>
        <Legend />
      </div>
      <Timeline projects={projects} />
      <p className="mt-3 text-xs text-slate-400">バー＝案件の期間（開始〜最終タスク期限）／ドット＝タスクの期限／赤線＝本日。バーやタスクをクリックで案件詳細へ。</p>
    </Shell>
  );
}

function Legend() {
  const items: [string, string][] = [
    ["進行中", "bg-indigo-500"],
    ["完了", "bg-emerald-500"],
    ["保留", "bg-amber-400"],
    ["計画中", "bg-slate-300"],
  ];
  return (
    <div className="hidden items-center gap-3 sm:flex">
      {items.map(([label, cls]) => (
        <span key={label} className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span className={`h-2.5 w-2.5 rounded-sm ${cls}`} />
          {label}
        </span>
      ))}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full">
      <TopBar active="timeline" />
      <main className="mx-auto max-w-6xl px-5 py-7">{children}</main>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">{children}</div>;
}
