"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import TopBar from "@/components/TopBar";
import { SAMPLE_TRANSCRIPT } from "@/lib/sample";
import type {
  AnalyzeResult,
  ExtractedTask,
  OwnerType,
  Priority,
} from "@/lib/types";

type Decision = "pending" | "approved" | "rejected";

interface TaskRow extends ExtractedTask {
  decision: Decision;
}

const PRIORITY_LABEL: Record<Priority, string> = { high: "高", medium: "中", low: "低" };
const PRIORITY_CLASS: Record<Priority, string> = {
  high: "bg-rose-50 text-rose-600 ring-1 ring-rose-100",
  medium: "bg-amber-50 text-amber-600 ring-1 ring-amber-100",
  low: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
};
const OWNER_LABEL: Record<OwnerType, string> = { self: "自分", delegated: "委任", unknown: "未定" };

function dueMeta(due: string | null): { label: string; cls: string } | null {
  if (!due) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(due + "T00:00:00");
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { label: `期限超過 ${-days}日`, cls: "text-rose-600" };
  if (days === 0) return { label: "本日締切", cls: "text-rose-600" };
  if (days <= 3) return { label: `あと${days}日`, cls: "text-amber-600" };
  return { label: `あと${days}日`, cls: "text-slate-400" };
}

export default function Home() {
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [committing, setCommitting] = useState(false);
  const [committed, setCommitted] = useState<null | {
    project: string;
    count: number;
    projectId: string;
    createdProject: boolean;
  }>(null);

  const approvedCount = useMemo(
    () => tasks.filter((t) => t.decision === "approved").length,
    [tasks],
  );

  async function analyze() {
    setLoading(true);
    setError(null);
    setResult(null);
    setCommitted(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "解析に失敗しました");
      const r = data as AnalyzeResult;
      setResult(r);
      setTasks(r.tasks.map((t) => ({ ...t, decision: "pending" })));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function updateTask(i: number, patch: Partial<TaskRow>) {
    setTasks((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }

  async function commit() {
    if (!result) return;
    setCommitting(true);
    setError(null);
    try {
      const approved = tasks
        .filter((t) => t.decision === "approved")
        .map(({ decision, ...t }) => t); // eslint-disable-line @typescript-eslint/no-unused-vars
      const res = await fetch("/api/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minutes: result.minutes,
          tasks: approved,
          projectSuggestion: result.projectSuggestion,
          transcript,
          mode: result.mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "保存に失敗しました");
      setCommitted({
        project: data.projectName,
        count: data.taskCount,
        projectId: data.projectId,
        createdProject: data.createdProject,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="min-h-full">
      <TopBar active="capture" />

      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-7 lg:grid-cols-[400px_1fr]">
        {/* 取込 */}
        <section className="lg:sticky lg:top-[76px] lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <Label>文字起こしを取り込む</Label>
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Web会議の文字起こしを貼り付け…&#10;（Plaud / tl;dv からの自動取込は今後接続）"
              className="mt-2.5 h-72 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
            />
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={analyze}
                disabled={loading || transcript.trim().length < 20}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? "解析中…" : "解析する"}
              </button>
              <GhostButton onClick={() => setTranscript(SAMPLE_TRANSCRIPT)}>サンプル</GhostButton>
              <GhostButton
                onClick={() => {
                  setTranscript("");
                  setResult(null);
                  setTasks([]);
                  setError(null);
                  setCommitted(null);
                }}
              >
                クリア
              </GhostButton>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              抽出はすべて<span className="font-medium text-slate-500">候補</span>。確定はあなたの承認で行われます。
            </p>
          </div>
        </section>

        {/* 結果 */}
        <section className="min-w-0 space-y-4">
          {!result && !loading && !error && (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/50 px-6 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-xl">📝</div>
              <p className="mt-4 text-sm font-medium text-slate-600">文字起こしから議事録とタスクを作成</p>
              <p className="mt-1 text-xs text-slate-400">左に貼り付けて「解析する」、または「サンプル」でお試しください</p>
            </div>
          )}

          {loading && (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-2xl bg-white" />
              <div className="h-44 animate-pulse rounded-2xl bg-white" />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
          )}

          {result && (
            <>
              {result.mode === "mock" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-700">
                  <span className="font-semibold">モック表示中</span> — <code className="rounded bg-amber-100 px-1">.env.local</code> に <code className="rounded bg-amber-100 px-1">GEMINI_API_KEY</code> を設定すると実 Gemini 解析になります。
                </div>
              )}

              {/* 案件マッピング提案 */}
              <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-4">
                <Label tone="indigo">
                  {result.projectSuggestion.action === "create_new" ? "新規案件の提案" : "既存案件の更新提案"}
                </Label>
                <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <span className="text-slate-400">🏢</span>
                  {result.projectSuggestion.client_name ?? "クライアント未特定"}
                  <span className="text-slate-300">/</span>
                  {result.projectSuggestion.project_name ?? "案件名未特定"}
                </div>
                <p className="mt-1 text-xs text-slate-500">{result.projectSuggestion.reason}</p>
              </div>

              {/* 議事録 */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <h2 className="text-[15px] font-bold tracking-tight text-slate-900">{result.minutes.title}</h2>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {result.minutes.meeting_date && <Chip>📅 {result.minutes.meeting_date}</Chip>}
                  {result.minutes.client_name && <Chip>🏢 {result.minutes.client_name}</Chip>}
                  {result.minutes.project_name && <Chip>📁 {result.minutes.project_name}</Chip>}
                  {result.minutes.attendees.map((a) => (
                    <Chip key={a}>👤 {a}</Chip>
                  ))}
                </div>
                <p className="mt-3.5 text-sm leading-relaxed text-slate-600">{result.minutes.summary}</p>
                <MinutesList title="決定事項" items={result.minutes.decisions} marker="✓" markerCls="text-emerald-500" />
                <MinutesList title="論点・経緯" items={result.minutes.discussion_points} marker="•" markerCls="text-slate-300" />
                {result.minutes.risks_or_concerns.length > 0 && (
                  <MinutesList title="懸念・リスク" items={result.minutes.risks_or_concerns} marker="!" markerCls="text-amber-500" />
                )}
              </div>

              {/* タスク候補 */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="mb-3 flex items-center justify-between">
                  <Label>抽出タスク候補 · {tasks.length}</Label>
                  <button
                    onClick={() => setTasks((prev) => prev.map((t) => ({ ...t, decision: "approved" })))}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    すべて承認
                  </button>
                </div>

                <div className="space-y-2.5">
                  {tasks.map((t, i) => (
                    <TaskCard key={i} task={t} onChange={(patch) => updateTask(i, patch)} />
                  ))}
                  {tasks.length === 0 && (
                    <p className="text-sm text-slate-400">抽出されたタスクはありませんでした。</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-400">承認済み {approvedCount} / {tasks.length}</span>
                  <button
                    onClick={commit}
                    disabled={approvedCount === 0 || committing}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {committing ? "保存中…" : `承認済みを確定 (${approvedCount})`}
                  </button>
                </div>

                {committed && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
                    <span>
                      案件「{committed.project}」を{committed.createdProject ? "作成" : "更新"}し、{committed.count} 件のタスクを保存しました。
                    </span>
                    <Link
                      href={`/projects/${committed.projectId}`}
                      className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      案件を開く →
                    </Link>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function GhostButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
    >
      {children}
    </button>
  );
}

function Label({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "indigo" }) {
  return (
    <span
      className={`text-[11px] font-semibold uppercase tracking-wider ${
        tone === "indigo" ? "text-indigo-500" : "text-slate-400"
      }`}
    >
      {children}
    </span>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{children}</span>
  );
}

function MinutesList({ title, items, marker, markerCls }: { title: string; items: string[]; marker: string; markerCls: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-4">
      <Label>{title}</Label>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-600">
            <span className={`mt-0.5 font-semibold ${markerCls}`}>{marker}</span>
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
    <div
      className={`rounded-xl border p-3.5 transition ${
        approved
          ? "border-emerald-200 bg-emerald-50/40"
          : rejected
            ? "border-slate-200 bg-slate-50 opacity-55"
            : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${PRIORITY_CLASS[task.priority]}`}>
              {PRIORITY_LABEL[task.priority]}
            </span>
            <span className="text-[11px] text-slate-400">確信度 {Math.round(task.confidence * 100)}%</span>
          </div>
          <p className={`mt-1.5 text-sm font-semibold text-slate-800 ${rejected ? "line-through" : ""}`}>{task.title}</p>
          {task.description && <p className="mt-0.5 text-xs text-slate-500">{task.description}</p>}
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            onClick={() => onChange({ decision: approved ? "pending" : "approved" })}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              approved ? "bg-emerald-600 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            承認
          </button>
          <button
            onClick={() => onChange({ decision: rejected ? "pending" : "rejected" })}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              rejected ? "bg-slate-700 text-white" : "border border-slate-200 text-slate-500 hover:bg-slate-50"
            }`}
          >
            却下
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-200">
          {(["self", "delegated", "unknown"] as OwnerType[]).map((o) => (
            <button
              key={o}
              onClick={() => onChange({ owner_type: o })}
              className={`px-2 py-1 transition ${
                task.owner_type === o ? "bg-indigo-600 text-white" : "bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              {OWNER_LABEL[o]}
            </button>
          ))}
        </div>
        <span>担当 <span className="font-medium text-slate-700">{task.assignee ?? "未定"}</span></span>
        <span>
          期限 <span className="font-medium text-slate-700">{task.due_date ?? "未定"}</span>
          {due && <span className={`ml-1 ${due.cls}`}>({due.label})</span>}
        </span>
        {task.owner_type === "delegated" && (
          <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-violet-600 ring-1 ring-violet-100">Slack通知 · Phase 2</span>
        )}
      </div>

      {task.source_quote && (
        <p className="mt-2.5 border-l-2 border-slate-200 pl-2.5 text-xs italic text-slate-400">“{task.source_quote}”</p>
      )}
    </div>
  );
}
