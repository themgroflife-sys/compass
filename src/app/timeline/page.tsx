// タイムライン(ガント風): 全案件のステータス・期間・タスク期限を一目で。
import AppShell from "@/components/AppShell";
import Timeline, { type TimelineProject } from "@/components/Timeline";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const LEGEND: [string, string][] = [
  ["進行中", "var(--accent-primary)"],
  ["完了", "var(--status-success)"],
  ["保留", "var(--status-warning)"],
  ["計画中", "var(--text-disabled)"],
];

export default async function TimelinePage() {
  if (!hasSupabase()) return <Shell><Notice>Supabase 未設定です。</Notice></Shell>;
  const db = await supabaseServer();
  const { data, error } = await db
    .from("projects")
    .select("id, name, status, start_date, due_date, clients(name), tasks(id, title, due_date, status)")
    .order("created_at", { ascending: false });
  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;

  const projects: TimelineProject[] = (data ?? []).map((p) => ({
    id: p.id, name: p.name,
    clientName: (p.clients as { name: string } | null)?.name ?? "（クライアント未設定）",
    status: p.status, start_date: p.start_date, due_date: p.due_date,
    tasks: ((p.tasks ?? []) as TimelineProject["tasks"]).map((t) => ({ id: t.id, title: t.title, due_date: t.due_date, status: t.status })),
  }));

  return (
    <Shell>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18, gap: 12, flexWrap: "wrap" }}>
        <div>
          <div className="ts-section-label">タイムライン</div>
          <h1 style={{ fontSize: "var(--font-2xl)", color: "var(--text-high)", margin: "2px 0 0" }}>案件タイムライン</h1>
          <p style={{ fontSize: "var(--font-sm)", color: "var(--text-muted)", margin: "2px 0 0" }}>案件の期間とタスク期限を時間軸で</p>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {LEGEND.map(([label, color]) => (
            <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "var(--font-xs)", color: "var(--text-tertiary)" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: color }} />{label}
            </span>
          ))}
        </div>
      </div>
      <Timeline projects={projects} />
      <p style={{ marginTop: 12, fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>バー＝案件の期間 / ドット＝タスク期限 / 赤線＝本日。クリックで案件詳細へ。</p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <AppShell active="timeline"><div className="mx-auto max-w-[1120px] px-5 py-6">{children}</div></AppShell>;
}
function Notice({ children }: { children: React.ReactNode }) {
  return <div className="ts-card" style={{ padding: "12px 16px", color: "var(--status-warning)", background: "var(--status-warning-bg)", borderColor: "var(--status-warning-border)" }}>{children}</div>;
}
