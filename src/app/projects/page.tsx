// 案件一覧(クライアント > 案件)。ステータス・納期・タスク進捗を一目で。
import Link from "next/link";
import TopBar from "@/components/TopBar";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";
import { PROJECT_STATUS, dueMeta } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  if (!hasSupabase()) {
    return <Shell><Notice>Supabase 未設定です。.env.local を確認してください。</Notice></Shell>;
  }

  const db = await supabaseServer();
  const { data, error } = await db
    .from("projects")
    .select("id, name, status, due_date, created_at, clients(name), tasks(id, status)")
    .order("created_at", { ascending: false });

  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;
  const projects = data ?? [];

  return (
    <Shell>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">案件一覧</h1>
          <p className="mt-0.5 text-sm text-slate-400">{projects.length} 件の案件</p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + 文字起こしを解析
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/50 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-xl">📁</div>
          <p className="mt-4 text-sm font-medium text-slate-600">まだ案件がありません</p>
          <Link href="/" className="mt-1 text-xs font-medium text-indigo-600 hover:text-indigo-700">
            文字起こしを解析して案件を作成する →
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const tasks = (p.tasks ?? []) as { id: string; status: string }[];
            const open = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length;
            const done = tasks.filter((t) => t.status === "done").length;
            const total = tasks.length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            const status = PROJECT_STATUS[p.status] ?? PROJECT_STATUS.active;
            const due = dueMeta(p.due_date);
            const client = (p.clients as { name: string } | null)?.name ?? "（クライアント未設定）";
            return (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-slate-400">🏢 {client}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${status.cls}`}>{status.label}</span>
                </div>
                <h3 className="mt-2 text-[15px] font-semibold tracking-tight text-slate-900 group-hover:text-indigo-600">{p.name}</h3>

                <div className="mt-3 flex-1" />

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{open} 件未完了{done > 0 && ` · ${done} 完了`}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 text-[11px] text-slate-400">
                    {p.due_date ? `納期 ${p.due_date}` : "納期未定"}
                    {due && <span className={`ml-1 font-medium ${due.cls}`}>({due.label})</span>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full">
      <TopBar active="projects" />
      <main className="mx-auto max-w-6xl px-5 py-7">{children}</main>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">{children}</div>
  );
}
