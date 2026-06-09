// 案件詳細: タスク(誰が・いつまでに・何を)と、経緯(議事録)。
import Link from "next/link";
import AppShell from "@/components/AppShell";
import Icon from "@/components/Icon";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";
import { PROJECT_STATUS, TASK_STATUS, PRIORITY, OWNER, dueMeta } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function ProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasSupabase()) return <Shell><Notice>Supabase 未設定です。</Notice></Shell>;
  const db = await supabaseServer();

  const { data: project, error } = await db
    .from("projects").select("id, name, status, due_date, start_date, description, clients(name)").eq("id", id).maybeSingle();
  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;
  if (!project) return <Shell><Notice>案件が見つかりません。</Notice></Shell>;

  const { data: taskRows } = await db.from("tasks").select("*").eq("project_id", id).order("due_date", { ascending: true, nullsFirst: false });
  const tasks = taskRows ?? [];
  const { data: meetingRows } = await db
    .from("meetings").select("id, title, occurred_at, source, minutes(summary, decisions, discussion, created_at)").eq("project_id", id).order("occurred_at", { ascending: false });
  const meetings = meetingRows ?? [];

  const status = PROJECT_STATUS[project.status] ?? PROJECT_STATUS.active;
  const client = (project.clients as { name: string } | null)?.name ?? "（クライアント未設定）";
  const open = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length;

  return (
    <Shell>
      <Link href="/projects" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "var(--font-xs)", fontWeight: 600, color: "var(--text-muted)", textDecoration: "none", marginBottom: 12 }}>← 案件一覧</Link>

      <div className="ts-panel">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "var(--font-xs)", color: "var(--text-muted)" }}><Icon name="building" size={13} /> {client}</span>
          <span className={`ts-badge ${status.cls}`}>{status.label}</span>
        </div>
        <h1 style={{ margin: "6px 0 0", fontSize: "var(--font-2xl)", color: "var(--text-high)" }}>{project.name}</h1>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          <span className="ts-chip">開始 {project.start_date ?? "未定"}</span>
          <span className="ts-chip">納期 {project.due_date ?? "未定"}</span>
          <span className="ts-chip">未完了 {open} 件</span>
        </div>
        {project.description && <p style={{ marginTop: 14, fontSize: "var(--font-base)", color: "var(--text-secondary)", lineHeight: 1.6 }}>{project.description}</p>}
      </div>

      {/* タスク */}
      <section style={{ marginTop: 22 }}>
        <div className="ts-section-label" style={{ marginBottom: 10 }}>タスク · {tasks.length}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {tasks.length === 0 && <p style={{ fontSize: "var(--font-base)", color: "var(--text-muted)" }}>タスクはまだありません。</p>}
          {tasks.map((t) => {
            const due = dueMeta(t.due_date);
            const pr = PRIORITY[t.priority] ?? PRIORITY.medium;
            const st = TASK_STATUS[t.status] ?? TASK_STATUS.todo;
            return (
              <div key={t.id} className="ts-card" style={{ padding: 14 }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                      <span className={`ts-badge ${st.cls}`}>{st.label}</span>
                      <span className={`ts-badge ${pr.cls}`}>優先度 {pr.label}</span>
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: "var(--font-base)", fontWeight: 600, color: "var(--text-primary)" }}>{t.title}</p>
                    {t.description && <p style={{ margin: "2px 0 0", fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>{t.description}</p>}
                  </div>
                  {t.owner_kind === "delegated" && <span className="ts-badge ts-badge-accent" style={{ flexShrink: 0 }}>委任</span>}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px", marginTop: 10, fontSize: "var(--font-xs)", color: "var(--text-tertiary)" }}>
                  <span>区分 <strong style={{ color: "var(--text-secondary)" }}>{OWNER[t.owner_kind]}</strong></span>
                  <span>担当 <strong style={{ color: "var(--text-secondary)" }}>{t.assignee_name ?? "未定"}</strong></span>
                  <span>期限 <strong style={{ color: "var(--text-secondary)" }}>{t.due_date ?? "未定"}</strong>{due && <span style={{ marginLeft: 4, color: due.color }}>({due.label})</span>}</span>
                </div>
                {t.source_quote && <p style={{ margin: "10px 0 0", paddingLeft: 10, borderLeft: "2px solid var(--border-default)", fontSize: "var(--font-xs)", fontStyle: "italic", color: "var(--text-muted)" }}>“{t.source_quote}”</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* 経緯(議事録) */}
      <section style={{ marginTop: 24 }}>
        <div className="ts-section-label" style={{ marginBottom: 10 }}>経緯（議事録） · {meetings.length}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {meetings.length === 0 && <p style={{ fontSize: "var(--font-base)", color: "var(--text-muted)" }}>議事録はまだありません。</p>}
          {meetings.map((m) => {
            const mins = (m.minutes ?? []) as { summary: string | null; decisions: unknown; created_at: string }[];
            const min = mins[0];
            const decisions = Array.isArray(min?.decisions) ? (min!.decisions as string[]) : [];
            return (
              <div key={m.id} className="ts-card" style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: "var(--font-base)", fontWeight: 700, color: "var(--text-primary)" }}>{m.title ?? "（無題の会議）"}</h3>
                  <span style={{ fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>{m.occurred_at ? new Date(m.occurred_at).toLocaleDateString("ja-JP") : ""}</span>
                </div>
                {min?.summary && <p style={{ marginTop: 8, fontSize: "var(--font-base)", color: "var(--text-secondary)", lineHeight: 1.6 }}>{min.summary}</p>}
                {decisions.length > 0 && (
                  <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                    {decisions.map((d, i) => (
                      <li key={i} style={{ display: "flex", gap: 8, fontSize: "var(--font-base)", color: "var(--text-secondary)" }}>
                        <span style={{ color: "var(--status-success)", fontWeight: 700 }}>✓</span><span>{d}</span>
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
  return <AppShell active="projects"><div className="mx-auto max-w-[820px] px-5 py-6">{children}</div></AppShell>;
}
function Notice({ children }: { children: React.ReactNode }) {
  return <div className="ts-card" style={{ padding: "12px 16px", color: "var(--status-warning)", background: "var(--status-warning-bg)", borderColor: "var(--status-warning-border)" }}>{children}</div>;
}
