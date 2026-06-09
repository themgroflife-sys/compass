// 案件タイムライン(ガント風)。案件バー(ステータス色)+ タスク期限ドット + 本日ライン。
// プレゼンテーション専用。テーマ対応(CSS変数)。
import Link from "next/link";
import Icon from "@/components/Icon";
import type { Database } from "@/lib/database.types";

type ProjectStatus = Database["public"]["Enums"]["project_status"];

export interface TimelineTask { id: string; title: string; due_date: string | null; status: string; }
export interface TimelineProject {
  id: string; name: string; clientName: string; status: ProjectStatus;
  start_date: string | null; due_date: string | null; tasks: TimelineTask[];
}

const PX_PER_DAY = 22;
const ROW_H = 48;
const HEAD_H = 44;
const LEFT_W = 220;

const STATUS_LABEL: Record<ProjectStatus, string> = { planned: "計画中", active: "進行中", on_hold: "保留", done: "完了", archived: "アーカイブ" };
const BAR_COLOR: Record<ProjectStatus, string> = {
  planned: "var(--text-disabled)", active: "var(--accent-primary)", on_hold: "var(--status-warning)",
  done: "var(--status-success)", archived: "var(--text-faint)",
};
const DOT_COLOR: Record<string, string> = {
  todo: "var(--text-muted)", in_progress: "var(--accent-primary)", blocked: "var(--status-danger)",
  done: "var(--status-success)", cancelled: "var(--text-faint)",
};

function parse(d: string): Date { return new Date(d + "T00:00:00Z"); }
function daysBetween(a: Date, b: Date): number { return Math.round((b.getTime() - a.getTime()) / 86400000); }
function addDays(d: Date, n: number): Date { return new Date(d.getTime() + n * 86400000); }
function fmt(d: Date): string { return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; }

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

  if (projects.length === 0) return <Empty>まだ案件がありません。</Empty>;
  if (allDates.length <= 1) return <Empty>日付の付いた案件・タスクがまだありません。タスクに期限が入ると時間軸に表示されます。</Empty>;

  const min = addDays(new Date(Math.min(...allDates.map((d) => d.getTime()))), -3);
  const max = addDays(new Date(Math.max(...allDates.map((d) => d.getTime()))), 7);
  const totalDays = daysBetween(min, max) + 1;
  const width = totalDays * PX_PER_DAY;
  const ticks: { left: number; label: string }[] = [];
  for (let i = 0; i < totalDays; i += 7) ticks.push({ left: i * PX_PER_DAY, label: fmt(addDays(min, i)) });
  const todayLeft = daysBetween(min, today) * PX_PER_DAY;

  return (
    <div className="ts-card" style={{ overflow: "hidden", padding: 0 }}>
      <div style={{ display: "flex" }}>
        {/* 左: 案件名 */}
        <div style={{ width: LEFT_W, flexShrink: 0, borderRight: "1px solid var(--border-subtle)" }}>
          <div style={{ height: HEAD_H, display: "flex", alignItems: "center", padding: "0 16px", borderBottom: "1px solid var(--border-subtle)" }} className="ts-section-label">案件</div>
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} style={{ height: ROW_H, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 16px", borderBottom: "1px solid var(--border-faint)", textDecoration: "none" }} className="ts-nav-item">
              <span style={{ fontSize: "var(--font-base)", fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
              <span style={{ fontSize: "var(--font-xs)", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.clientName}</span>
            </Link>
          ))}
        </div>

        {/* 右: タイムライン */}
        <div style={{ flex: 1, overflowX: "auto", position: "relative" }}>
          <div style={{ width, position: "relative" }}>
            <div style={{ height: HEAD_H, position: "relative", borderBottom: "1px solid var(--border-subtle)" }}>
              {ticks.map((t, i) => (
                <div key={i} style={{ position: "absolute", top: 0, left: t.left, height: "100%", display: "flex", alignItems: "center", paddingLeft: 6, fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>{t.label}</div>
              ))}
            </div>
            {ticks.map((t, i) => (
              <div key={i} style={{ position: "absolute", top: 0, bottom: 0, left: t.left, width: 1, background: "var(--border-faint)" }} />
            ))}
            {todayLeft >= 0 && todayLeft <= width && (
              <div style={{ position: "absolute", left: todayLeft, top: 0, bottom: 0, zIndex: 5 }}>
                <div style={{ height: "100%", width: 1, background: "var(--status-danger)" }} />
                <div style={{ position: "absolute", top: 0, left: 0, transform: "translateX(-50%)", background: "var(--status-danger)", color: "#fff", fontSize: 10, fontWeight: 600, padding: "0 4px", borderRadius: "0 0 4px 4px" }}>今日</div>
              </div>
            )}
            {projects.map((p) => {
              const ds = projectDates(p);
              let bar: { left: number; w: number } | null = null;
              if (ds.length > 0) {
                const s = new Date(Math.min(...ds.map((d) => d.getTime())));
                const e = new Date(Math.max(...ds.map((d) => d.getTime())));
                bar = { left: daysBetween(min, s) * PX_PER_DAY, w: Math.max((daysBetween(s, e) + 1) * PX_PER_DAY, 22) };
              }
              return (
                <div key={p.id} style={{ height: ROW_H, position: "relative", borderBottom: "1px solid var(--border-faint)" }}>
                  {bar ? (
                    <div title={`${p.name}（${STATUS_LABEL[p.status]}）`} style={{ position: "absolute", top: "50%", transform: "translateY(-50%)", left: bar.left, width: bar.w, height: 24, borderRadius: 6, background: BAR_COLOR[p.status], color: "#fff", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", padding: "0 8px", overflow: "hidden", whiteSpace: "nowrap" }}>
                      {bar.w > 56 ? STATUS_LABEL[p.status] : ""}
                    </div>
                  ) : (
                    <div style={{ position: "absolute", top: "50%", transform: "translateY(-50%)", left: Math.max(todayLeft, 4), fontSize: 11, color: "var(--text-faint)" }}>日付未設定</div>
                  )}
                  {p.tasks.map((t) => t.due_date ? (
                    <div key={t.id} title={`${t.title} — ${t.due_date}`} style={{ position: "absolute", top: "50%", left: daysBetween(min, parse(t.due_date)) * PX_PER_DAY, transform: "translate(-50%, -50%)", width: 10, height: 10, borderRadius: 999, background: DOT_COLOR[t.status] ?? "var(--text-muted)", border: "2px solid var(--bg-card)", zIndex: 4 }} />
                  ) : null)}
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
    <div className="ts-panel" style={{ minHeight: 240, display: "grid", placeItems: "center", textAlign: "center" }}>
      <div>
        <div style={{ display: "grid", placeItems: "center", width: 48, height: 48, borderRadius: 14, background: "var(--accent-primary-soft)", color: "var(--accent-primary)", margin: "0 auto" }}><Icon name="calendar" size={22} /></div>
        <p style={{ marginTop: 14, maxWidth: 360, fontSize: "var(--font-base)", color: "var(--text-muted)" }}>{children}</p>
      </div>
    </div>
  );
}
