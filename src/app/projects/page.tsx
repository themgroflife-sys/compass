// 案件一覧(クライアント > 案件)。ステータス・納期・進捗を一目で。
import Link from "next/link";
import AppShell from "@/components/AppShell";
import Icon from "@/components/Icon";
import { supabaseServer, hasSupabase } from "@/lib/supabase/server";
import { PROJECT_STATUS, dueMeta } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  if (!hasSupabase()) return <Shell><Notice>Supabase 未設定です。</Notice></Shell>;

  const db = await supabaseServer();
  const { data, error } = await db
    .from("projects")
    .select("id, name, status, due_date, created_at, clients(name), tasks(id, status)")
    .order("created_at", { ascending: false });

  if (error) return <Shell><Notice>読み込みエラー: {error.message}</Notice></Shell>;
  const projects = data ?? [];

  return (
    <Shell>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18, gap: 12 }}>
        <div>
          <div className="ts-section-label">案件</div>
          <h1 style={{ fontSize: "var(--font-2xl)", color: "var(--text-high)", margin: "2px 0 0" }}>案件一覧</h1>
          <p style={{ fontSize: "var(--font-sm)", color: "var(--text-muted)", margin: "2px 0 0" }}>{projects.length} 件</p>
        </div>
        <Link href="/" className="ts-btn ts-btn-md ts-btn-primary" style={{ textDecoration: "none" }}>
          <Icon name="inbox" size={16} /> 文字起こしを解析
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="ts-panel" style={{ minHeight: 280, display: "grid", placeItems: "center", textAlign: "center" }}>
          <div>
            <div style={{ display: "grid", placeItems: "center", width: 48, height: 48, borderRadius: 14, background: "var(--accent-primary-soft)", color: "var(--accent-primary)", margin: "0 auto" }}><Icon name="folder" size={22} /></div>
            <p style={{ marginTop: 14, fontSize: "var(--font-md)", color: "var(--text-secondary)" }}>まだ案件がありません</p>
            <Link href="/" style={{ marginTop: 4, display: "inline-block", fontSize: "var(--font-sm)", fontWeight: 600, color: "var(--accent-primary)", textDecoration: "none" }}>文字起こしを解析して案件を作成 →</Link>
          </div>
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
              <Link key={p.id} href={`/projects/${p.id}`} className="ts-card ts-card-hover" style={{ display: "flex", flexDirection: "column", padding: 16, textDecoration: "none" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "var(--font-xs)", color: "var(--text-muted)", overflow: "hidden" }}>
                    <Icon name="building" size={13} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{client}</span>
                  </span>
                  <span className={`ts-badge ${status.cls}`} style={{ flexShrink: 0 }}>{status.label}</span>
                </div>
                <h3 style={{ margin: "8px 0 0", fontSize: "var(--font-md)", fontWeight: 700, color: "var(--text-high)" }}>{p.name}</h3>
                <div style={{ flex: 1, minHeight: 12 }} />
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>
                  <span>{open} 件未完了{done > 0 && ` · ${done} 完了`}</span>
                  <span>{pct}%</span>
                </div>
                <div style={{ height: 6, marginTop: 6, borderRadius: 999, background: "var(--bg-deep)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${pct}%`, borderRadius: 999, background: "var(--status-success)" }} />
                </div>
                <div style={{ marginTop: 8, fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>
                  {p.due_date ? `納期 ${p.due_date}` : "納期未定"}
                  {due && <span style={{ marginLeft: 4, color: due.color, fontWeight: 600 }}>({due.label})</span>}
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
  return <AppShell active="projects"><div className="mx-auto max-w-[1120px] px-5 py-6">{children}</div></AppShell>;
}
function Notice({ children }: { children: React.ReactNode }) {
  return <div className="ts-card" style={{ padding: "12px 16px", color: "var(--status-warning)", background: "var(--status-warning-bg)", borderColor: "var(--status-warning-border)" }}>{children}</div>;
}
