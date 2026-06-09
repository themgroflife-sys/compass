// 案件タイムライン(ガント風)。案件バー(ステータス色)+ タスクを期限位置にドット + 本日ライン。
// プレゼンテーション専用(propsで受け取ったデータを描画)。サーバーコンポーネントから利用可。
import Link from "next/link";
import type { Database } from "@/lib/database.types";

type ProjectStatus = Database["public"]["Enums"]["project_status"];

export interface TimelineTask {
  id: string;
  title: string;
  due_date: string | null;
  status: string;
}
export interface TimelineProject {
  id: string;
  name: string;
  clientName: string;
  status: ProjectStatus;
  start_date: string | null;
  due_date: string | null;
  tasks: TimelineTask[];
}

const PX_PER_DAY = 22;
const ROW_H = 48;
const HEAD_H = 44;
const LEFT_W = 232;

const STATUS_LABEL: Record<ProjectStatus, string> = {
  planned: "計画中", active: "進行中", on_hold: "保留", done: "完了", archived: "アーカイブ",
};
const BAR_COLOR: Record<ProjectStatus, string> = {
  planned: "bg-slate-300", active: "bg-indigo-500", on_hold: "bg-amber-400",
  done: "bg-emerald-500", archived: "bg-slate-300",
};
const DOT_COLOR: Record<string, string> = {
  todo: "bg-slate-400", in_progress: "bg-indigo-500", blocked: "bg-rose-500",
  done: "bg-emerald-500", cancelled: "bg-slate-300",
};

function parse(d: string): Date {
  return new Date(d + "T00:00:00Z");
}
function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86400000);
}
function fmt(d: Date): string {
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

function projectDates(p: TimelineProject): Date[] {
  const xs: Date[] = [];
  if (p.start_date) xs.push(parse(p.start_date));
  if (p.due_date) xs.push(parse(p.due_date));
  for (const t of p.tasks) if (t.due_date) xs.push(parse(t.due_date));
  return xs;
}

export default function Timeline({ projects }: { projects: TimelineProject[] }) {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const allDates: Date[] = [today];
  for (const p of projects) allDates.push(...projectDates(p));

  if (projects.length === 0) {
    return <Empty>まだ案件がありません。</Empty>;
  }
  if (allDates.length <= 1) {
    return <Empty>日付の付いた案件・タスクがまだありません。タスクに期限が入ると時間軸に表示されます。</Empty>;
  }

  const minRaw = new Date(Math.min(...allDates.map((d) => d.getTime())));
  const maxRaw = new Date(Math.max(...allDates.map((d) => d.getTime())));
  const min = addDays(minRaw, -3);
  const max = addDays(maxRaw, 7);
  const totalDays = daysBetween(min, max) + 1;
  const width = totalDays * PX_PER_DAY;

  // 週ごとの目盛り
  const ticks: { left: number; label: string }[] = [];
  for (let i = 0; i < totalDays; i += 7) {
    ticks.push({ left: i * PX_PER_DAY, label: fmt(addDays(min, i)) });
  }
  const todayLeft = daysBetween(min, today) * PX_PER_DAY;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex">
        {/* 左: 案件名(固定) */}
        <div className="shrink-0 border-r border-slate-200" style={{ width: LEFT_W }}>
          <div className="flex items-center border-b border-slate-200 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400" style={{ height: HEAD_H }}>
            案件
          </div>
          {projects.map((p) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className="flex flex-col justify-center border-b border-slate-100 px-4 transition hover:bg-slate-50"
              style={{ height: ROW_H }}
            >
              <span className="truncate text-sm font-medium text-slate-800">{p.name}</span>
              <span className="truncate text-[11px] text-slate-400">{p.clientName}</span>
            </Link>
          ))}
        </div>

        {/* 右: タイムライン(横スクロール) */}
        <div className="relative flex-1 overflow-x-auto">
          <div className="relative" style={{ width }}>
            {/* 目盛りヘッダ */}
            <div className="relative border-b border-slate-200" style={{ height: HEAD_H }}>
              {ticks.map((t, i) => (
                <div key={i} className="absolute top-0 flex h-full flex-col justify-center pl-1.5 text-[11px] text-slate-400" style={{ left: t.left }}>
                  {t.label}
                </div>
              ))}
            </div>

            {/* 週グリッド線 */}
            {ticks.map((t, i) => (
              <div key={i} className="absolute top-0 bottom-0 w-px bg-slate-100" style={{ left: t.left }} />
            ))}

            {/* 本日ライン */}
            {todayLeft >= 0 && todayLeft <= width && (
              <div className="absolute z-10" style={{ left: todayLeft, top: 0, bottom: 0 }}>
                <div className="h-full w-px bg-rose-400" />
                <div className="absolute -top-0 left-0 -translate-x-1/2 rounded-b bg-rose-400 px-1 text-[10px] font-medium text-white">今日</div>
              </div>
            )}

            {/* 案件バー */}
            {projects.map((p) => {
              const ds = projectDates(p);
              let bar: { left: number; w: number } | null = null;
              if (ds.length > 0) {
                const s = new Date(Math.min(...ds.map((d) => d.getTime())));
                const e = new Date(Math.max(...ds.map((d) => d.getTime())));
                const left = daysBetween(min, s) * PX_PER_DAY;
                const w = Math.max((daysBetween(s, e) + 1) * PX_PER_DAY, 22);
                bar = { left, w };
              }
              return (
                <div key={p.id} className="relative border-b border-slate-100" style={{ height: ROW_H }}>
                  {bar ? (
                    <div
                      className={`absolute top-1/2 flex h-6 -translate-y-1/2 items-center rounded-md ${BAR_COLOR[p.status]} px-2 text-[11px] font-medium text-white shadow-sm`}
                      style={{ left: bar.left, width: bar.w }}
                      title={`${p.name}（${STATUS_LABEL[p.status]}）`}
                    >
                      <span className="truncate">{bar.w > 56 ? STATUS_LABEL[p.status] : ""}</span>
                    </div>
                  ) : (
                    <div className="absolute top-1/2 -translate-y-1/2 text-[11px] text-slate-300" style={{ left: Math.max(todayLeft, 4) }}>
                      日付未設定
                    </div>
                  )}
                  {/* タスク期限ドット */}
                  {p.tasks.map((t) =>
                    t.due_date ? (
                      <div
                        key={t.id}
                        className={`absolute top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${DOT_COLOR[t.status] ?? "bg-slate-400"}`}
                        style={{ left: daysBetween(min, parse(t.due_date)) * PX_PER_DAY }}
                        title={`${t.title} — ${t.due_date}`}
                      />
                    ) : null,
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/50 px-6 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-xl">📊</div>
      <p className="mt-4 max-w-sm text-sm text-slate-500">{children}</p>
    </div>
  );
}
