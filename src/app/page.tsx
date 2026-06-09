"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import Icon from "@/components/Icon";
import { SAMPLE_TRANSCRIPT } from "@/lib/sample";
import { dueMeta } from "@/lib/labels";
import type { AnalyzeResult, ExtractedTask, OwnerType, Priority } from "@/lib/types";

type Decision = "pending" | "approved" | "rejected";
interface TaskRow extends ExtractedTask { decision: Decision; }

const PRIORITY_LABEL: Record<Priority, string> = { high: "高", medium: "中", low: "低" };
const PRIORITY_BADGE: Record<Priority, string> = { high: "ts-badge-danger", medium: "ts-badge-warning", low: "ts-badge-neutral" };
const OWNER_LABEL: Record<OwnerType, string> = { self: "自分", delegated: "委任", unknown: "未定" };

export default function Home() {
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [committing, setCommitting] = useState(false);
  const [committed, setCommitted] = useState<null | { project: string; count: number; projectId: string; createdProject: boolean }>(null);

  const approvedCount = useMemo(() => tasks.filter((t) => t.decision === "approved").length, [tasks]);

  async function analyze() {
    setLoading(true); setError(null); setResult(null); setCommitted(null);
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcript }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "解析に失敗しました");
      const r = data as AnalyzeResult;
      setResult(r);
      setTasks(r.tasks.map((t) => ({ ...t, decision: "pending" })));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setLoading(false); }
  }

  function updateTask(i: number, patch: Partial<TaskRow>) {
    setTasks((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }

  async function commit() {
    if (!result) return;
    setCommitting(true); setError(null);
    try {
      const approved = tasks.filter((t) => t.decision === "approved").map(({ decision, ...t }) => t); // eslint-disable-line @typescript-eslint/no-unused-vars
      const res = await fetch("/api/commit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes: result.minutes, tasks: approved, projectSuggestion: result.projectSuggestion, transcript, mode: result.mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "保存に失敗しました");
      setCommitted({ project: data.projectName, count: data.taskCount, projectId: data.projectId, createdProject: data.createdProject });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setCommitting(false); }
  }

  return (
    <AppShell active="capture">
      <div className="mx-auto max-w-[1120px] px-5 py-6">
        <header style={{ marginBottom: 18 }}>
          <div className="ts-section-label">取込</div>
          <h1 style={{ fontSize: "var(--font-2xl)", color: "var(--text-high)", margin: "2px 0 0" }}>文字起こしから議事録・タスク</h1>
        </header>

        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          {/* 取込 */}
          <section className="lg:sticky lg:top-6 lg:self-start">
            <div className="ts-panel">
              <div className="ts-section-label" style={{ marginBottom: 10 }}>文字起こしを取り込む</div>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Web会議の文字起こしを貼り付け…&#10;（tl;dv からの自動取込は接続済み）"
                className="ts-input"
                style={{ height: 280 }}
              />
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button onClick={analyze} disabled={loading || transcript.trim().length < 20} className="ts-btn ts-btn-md ts-btn-primary" style={{ flex: 1 }}>
                  {loading ? "解析中…" : "解析する"}
                </button>
                <button onClick={() => setTranscript(SAMPLE_TRANSCRIPT)} className="ts-btn ts-btn-md ts-btn-subtle">サンプル</button>
                <button onClick={() => { setTranscript(""); setResult(null); setTasks([]); setError(null); setCommitted(null); }} className="ts-btn ts-btn-md ts-btn-ghost">クリア</button>
              </div>
              <p style={{ marginTop: 12, fontSize: "var(--font-xs)", color: "var(--text-muted)", lineHeight: 1.6 }}>
                抽出はすべて<strong style={{ color: "var(--text-tertiary)" }}>候補</strong>。確定はあなたの承認で行われます。
              </p>
            </div>
          </section>

          {/* 結果 */}
          <section style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            {!result && !loading && !error && (
              <div className="ts-panel" style={{ minHeight: 340, display: "grid", placeItems: "center", textAlign: "center" }}>
                <div>
                  <div style={{ display: "grid", placeItems: "center", width: 48, height: 48, borderRadius: 14, background: "var(--accent-primary-soft)", color: "var(--accent-primary)", margin: "0 auto" }}>
                    <Icon name="sparkles" size={22} />
                  </div>
                  <p style={{ marginTop: 14, fontSize: "var(--font-md)", color: "var(--text-secondary)" }}>文字起こしから議事録とタスクを作成</p>
                  <p style={{ marginTop: 4, fontSize: "var(--font-sm)", color: "var(--text-muted)" }}>左に貼り付けて「解析する」、または「サンプル」でお試し</p>
                </div>
              </div>
            )}

            {loading && (
              <>
                <div className="ts-card" style={{ height: 110, opacity: 0.6 }} />
                <div className="ts-card" style={{ height: 200, opacity: 0.4 }} />
              </>
            )}

            {error && (
              <div className="ts-panel ts-animate-up" style={{ borderColor: "var(--status-danger-border)", background: "var(--status-danger-bg)", color: "var(--status-danger)", fontSize: "var(--font-base)" }}>
                {error}
              </div>
            )}

            {result && (
              <>
                {result.mode === "mock" && (
                  <div className="ts-card" style={{ padding: "10px 14px", fontSize: "var(--font-xs)", color: "var(--status-warning)", background: "var(--status-warning-bg)", borderColor: "var(--status-warning-border)" }}>
                    モック表示中 — <code>.env.local</code> に GEMINI_API_KEY を設定すると実Gemini解析になります。
                  </div>
                )}

                {/* 案件マッピング提案 */}
                <div className="ts-card ts-animate-up" style={{ padding: "14px 16px", borderColor: "var(--accent-primary-border)", background: "var(--accent-primary-soft)" }}>
                  <div className="ts-section-label" style={{ color: "var(--accent-primary)" }}>
                    {result.projectSuggestion.action === "create_new" ? "新規案件の提案" : "既存案件の更新提案"}
                  </div>
                  <div style={{ marginTop: 6, fontSize: "var(--font-md)", fontWeight: 600, color: "var(--text-high)", display: "flex", alignItems: "center", gap: 8 }}>
                    <Icon name="building" size={16} style={{ color: "var(--text-muted)" }} />
                    {result.projectSuggestion.client_name ?? "クライアント未特定"}
                    <span style={{ color: "var(--text-faint)" }}>/</span>
                    {result.projectSuggestion.project_name ?? "案件名未特定"}
                  </div>
                  <p style={{ marginTop: 4, fontSize: "var(--font-xs)", color: "var(--text-secondary)" }}>{result.projectSuggestion.reason}</p>
                </div>

                {/* 議事録 */}
                <div className="ts-panel ts-animate-up">
                  <h2 style={{ fontSize: "var(--font-lg)", color: "var(--text-high)", margin: 0 }}>{result.minutes.title}</h2>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                    {result.minutes.meeting_date && <span className="ts-chip">📅 {result.minutes.meeting_date}</span>}
                    {result.minutes.client_name && <span className="ts-chip">🏢 {result.minutes.client_name}</span>}
                    {result.minutes.project_name && <span className="ts-chip">📁 {result.minutes.project_name}</span>}
                    {result.minutes.attendees.map((a) => <span key={a} className="ts-chip">👤 {a}</span>)}
                  </div>
                  <p style={{ marginTop: 14, fontSize: "var(--font-base)", color: "var(--text-secondary)", lineHeight: 1.6 }}>{result.minutes.summary}</p>
                  <MinutesList title="決定事項" items={result.minutes.decisions} marker="✓" markerColor="var(--status-success)" />
                  <MinutesList title="論点・経緯" items={result.minutes.discussion_points} marker="•" markerColor="var(--text-faint)" />
                  {result.minutes.risks_or_concerns.length > 0 && (
                    <MinutesList title="懸念・リスク" items={result.minutes.risks_or_concerns} marker="!" markerColor="var(--status-warning)" />
                  )}
                </div>

                {/* タスク候補 */}
                <div className="ts-panel ts-animate-up">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <div className="ts-section-label">抽出タスク候補 · {tasks.length}</div>
                    <button onClick={() => setTasks((prev) => prev.map((t) => ({ ...t, decision: "approved" })))} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "var(--font-sm)", fontWeight: 600, color: "var(--accent-primary)" }}>
                      すべて承認
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {tasks.map((t, i) => <TaskCard key={i} task={t} onChange={(p) => updateTask(i, p)} />)}
                    {tasks.length === 0 && <p style={{ fontSize: "var(--font-base)", color: "var(--text-muted)" }}>抽出されたタスクはありませんでした。</p>}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid var(--border-subtle)", marginTop: 16, paddingTop: 16 }}>
                    <span style={{ fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>承認済み {approvedCount} / {tasks.length}</span>
                    <button onClick={commit} disabled={approvedCount === 0 || committing} className="ts-btn ts-btn-md ts-btn-primary">
                      {committing ? "保存中…" : `承認済みを確定 (${approvedCount})`}
                    </button>
                  </div>

                  {committed && (
                    <div className="ts-card ts-animate-up" style={{ marginTop: 12, padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "var(--status-success-bg)", borderColor: "var(--status-success-border)" }}>
                      <span style={{ fontSize: "var(--font-base)", color: "var(--status-success)" }}>
                        案件「{committed.project}」を{committed.createdProject ? "作成" : "更新"}し、{committed.count} 件のタスクを保存しました。
                      </span>
                      <Link href={`/projects/${committed.projectId}`} className="ts-btn ts-btn-sm ts-btn-primary" style={{ textDecoration: "none" }}>案件を開く →</Link>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function MinutesList({ title, items, marker, markerColor }: { title: string; items: string[]; marker: string; markerColor: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ marginTop: 16 }}>
      <div className="ts-section-label">{title}</div>
      <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        {items.map((it, i) => (
          <li key={i} style={{ display: "flex", gap: 8, fontSize: "var(--font-base)", color: "var(--text-secondary)" }}>
            <span style={{ color: markerColor, fontWeight: 700 }}>{marker}</span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TaskCard({ task, onChange }: { task: TaskRow; onChange: (patch: Partial<TaskRow>) => void }) {
  const due = dueMeta(task.due_date);
  const rejected = task.decision === "rejected";
  const approved = task.decision === "approved";
  return (
    <div className="ts-card" style={{ padding: 14, borderColor: approved ? "var(--status-success-border)" : undefined, background: approved ? "var(--status-success-bg)" : "var(--bg-card)", opacity: rejected ? 0.5 : 1 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className={`ts-badge ${PRIORITY_BADGE[task.priority]}`}>優先度 {PRIORITY_LABEL[task.priority]}</span>
            <span style={{ fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>確信度 {Math.round(task.confidence * 100)}%</span>
          </div>
          <p style={{ margin: "6px 0 0", fontSize: "var(--font-base)", fontWeight: 600, color: "var(--text-primary)", textDecoration: rejected ? "line-through" : "none" }}>{task.title}</p>
          {task.description && <p style={{ margin: "2px 0 0", fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>{task.description}</p>}
        </div>
        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          <button onClick={() => onChange({ decision: approved ? "pending" : "approved" })} className={`ts-btn ts-btn-sm ${approved ? "ts-btn-primary" : "ts-btn-subtle"}`}>承認</button>
          <button onClick={() => onChange({ decision: rejected ? "pending" : "rejected" })} className="ts-btn ts-btn-sm ts-btn-ghost">却下</button>
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", marginTop: 10, fontSize: "var(--font-xs)", color: "var(--text-tertiary)" }}>
        <div style={{ display: "inline-flex", overflow: "hidden", borderRadius: "var(--radius-md)", border: "1px solid var(--border-default)" }}>
          {(["self", "delegated", "unknown"] as OwnerType[]).map((o) => (
            <button key={o} onClick={() => onChange({ owner_type: o })} style={{ padding: "4px 9px", border: "none", cursor: "pointer", fontSize: "var(--font-xs)", background: task.owner_type === o ? "var(--accent-primary)" : "transparent", color: task.owner_type === o ? "var(--accent-on)" : "var(--text-tertiary)" }}>
              {OWNER_LABEL[o]}
            </button>
          ))}
        </div>
        <span>担当 <strong style={{ color: "var(--text-secondary)", fontWeight: 600 }}>{task.assignee ?? "未定"}</strong></span>
        <span>期限 <strong style={{ color: "var(--text-secondary)", fontWeight: 600 }}>{task.due_date ?? "未定"}</strong>{due && <span style={{ marginLeft: 4, color: due.color }}>({due.label})</span>}</span>
        {task.owner_type === "delegated" && <span className="ts-badge ts-badge-accent">委任</span>}
      </div>
      {task.source_quote && (
        <p style={{ margin: "10px 0 0", paddingLeft: 10, borderLeft: "2px solid var(--border-default)", fontSize: "var(--font-xs)", fontStyle: "italic", color: "var(--text-muted)" }}>“{task.source_quote}”</p>
      )}
    </div>
  );
}
