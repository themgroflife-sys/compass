// 案件一覧(クライアント > 案件)。ステータス・納期・タスク進捗を一目で。
import Link from "next/link";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";
import { PROJECT_STATUS, dueMeta } from "@/lib/labels";
import SignOutButton from "@/components/SignOutButton";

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

  if (error) {
    return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;
  }

  const projects = data ?? [];

  return (
    <Shell>
      {projects.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-slate-300 bg-white py-20 text-center text-sm text-slate-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-slate-400">
          まだ案件がありません。
          <br />
          <Link href="/" className="mt-2 text-indigo-600 hover:underline dark:text-indigo-400">
            文字起こしを解析して案件を作成する →
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const tasks = (p.tasks ?? []) as { id: string; status: string }[];
            const open = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length;
            const done = tasks.filter((t) => t.status === "done").length;
            const status = PROJECT_STATUS[p.status] ?? PROJECT_STATUS.active;
            const due = dueMeta(p.due_date);
            const client = (p.clients as { name: string } | null)?.name ?? "（クライアント未設定）";
            return (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-indigo-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">🏢 {client}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>
                </div>
                <h3 className="mt-1.5 font-semibold group-hover:text-indigo-600 dark:group-hover:text-indigo-400">{p.name}</h3>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    タスク {open} 件未完了{done > 0 && ` / ${done} 完了`}
                  </span>
                  <span>
                    {p.due_date ? `〆 ${p.due_date}` : "納期未定"}
                    {due && <span className={`ml-1 font-medium ${due.cls}`}>({due.label})</span>}
                  </span>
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
    <div className="min-h-full bg-slate-50 text-slate-900 dark:bg-neutral-950 dark:text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 font-bold text-white">C</span>
            <div>
              <h1 className="text-sm font-semibold leading-tight">Compass</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">案件一覧</p>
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
