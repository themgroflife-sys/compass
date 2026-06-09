"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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

const PRIORITY_LABEL: Record<Priority, string> = {
  high: "高",
  medium: "中",
  low: "低",
};
const PRIORITY_CLASS: Record<Priority, string> = {
  high: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  medium: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  low: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};
const OWNER_LABEL: Record<OwnerType, string> = {
  self: "自分",
  delegated: "委任",
  unknown: "未定",
};

function dueMeta(due: string | null): { label: string; cls: string } | null {
  if (!due) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(due + "T00:00:00");
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { label: `期限超過 ${-days}日`, cls: "text-red-600 dark:text-red-400" };
  if (days === 0) return { label: "本日締切", cls: "text-red-600 dark:text-red-400" };
  if (days <= 3) return { label: `あと${days}日`, cls: "text-amber-600 dark:text-amber-400" };
  return { label: `あと${days}日`, cls: "text-slate-500 dark:text-slate-400" };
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
    <div className="min-h-full bg-slate-50 text-slate-900 dark:bg-neutral-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80 sticky top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white font-bold">C</span>
            <div>
              <h1 className="text-sm font-semibold leading-tight">Compass</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">議事録 → 案件・タスク を導くAI秘書</p>
            </div>
          </div>
          <nav className="flex shrink-0 items-center gap-3">
            <Link
              href="/projects"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              案件一覧
            </Link>
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500 sm:block dark:bg-neutral-800 dark:text-slate-400">
              v1 / Phase 2
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[420px_1fr]">
        {/* 左: 取り込み */}
        <section className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="mb-2 text-sm font-semibold">文字起こしを取り込む</h2>
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Web会議の文字起こしを貼り付け…(Plaud / tl;dv からの自動取込は今後接続)"
              className="h-72 w-full resize-y rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm leading-relaxed outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-neutral-700 dark:bg-neutral-950"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={analyze}
                disabled={loading || transcript.trim().length < 20}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "解析中…" : "解析する"}
              </button>
              <button
                onClick={() => setTranscript(SAMPLE_TRANSCRIPT)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
              >
                サンプル挿入
              </button>
              <button
                onClick={() => {
                  setTranscript("");
                  setResult(null);
                  setTasks([]);
                  setError(null);
                  setCommitted(null);
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
              >
                クリア
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              抽出結果は<strong>すべて候補</strong>です。最終確定はあなたの承認で行われます(Human-in-the-loop)。
            </p>
          </div>
        </section>

        {/* 右: 結果 */}
        <section className="min-w-0 space-y-5">
          {!result && !loading && !error && (
            <div className="grid place-items-center rounded-xl border border-dashed border-slate-300 bg-white py-20 text-center text-sm text-slate-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-slate-400">
              左に文字起こしを貼り付けて「解析する」を押してください。
              <br />
              まずは「サンプル挿入」で動作を確認できます。
            </div>
          )}

          {loading && (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-neutral-800" />
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {error}
            </div>
          )}

          {result && (
            <>
              {result.mode === "mock" && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  GEMINI_API_KEY 未設定のため<strong>モック応答</strong>を表示しています。
                  <code className="mx-1 rounded bg-amber-100 px-1 dark:bg-amber-900">.env.local</code>
                  に鍵を設定すると実際の Gemini 解析になります。
                </div>
              )}

              {/* 案件マッピング提案 */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                      {result.projectSuggestion.action === "create_new" ? "新規案件の提案" : "既存案件の更新提案"}
                    </div>
                    <div className="mt-1 text-sm font-semibold">
                      {result.projectSuggestion.client_name ?? "クライアント未特定"} ／ {result.projectSuggestion.project_name ?? "案件名未特定"}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{result.projectSuggestion.reason}</p>
                  </div>
                </div>
              </div>

              {/* 議事録 */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
                <h2 className="text-base font-bold">{result.minutes.title}</h2>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {result.minutes.meeting_date && <Chip>📅 {result.minutes.meeting_date}</Chip>}
                  {result.minutes.client_name && <Chip>🏢 {result.minutes.client_name}</Chip>}
                  {result.minutes.project_name && <Chip>📁 {result.minutes.project_name}</Chip>}
                  {result.minutes.attendees.map((a) => (
                    <Chip key={a}>👤 {a}</Chip>
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{result.minutes.summary}</p>

                <MinutesList title="決定事項" items={result.minutes.decisions} marker="✓" markerCls="text-emerald-600" />
                <MinutesList title="論点・議論の経緯" items={result.minutes.discussion_points} marker="•" markerCls="text-slate-400" />
                {result.minutes.risks_or_concerns.length > 0 && (
                  <MinutesList title="懸念・リスク" items={result.minutes.risks_or_concerns} marker="⚠" markerCls="text-amber-600" />
                )}
              </div>

              {/* タスク候補 */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">
                    抽出タスク候補 <span className="text-slate-400">({tasks.length}件)</span>
                  </h2>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setTasks((prev) => prev.map((t) => ({ ...t, decision: "approved" })))}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      すべて承認
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {tasks.map((t, i) => (
                    <TaskCard key={i} task={t} onChange={(patch) => updateTask(i, patch)} />
                  ))}
                  {tasks.length === 0 && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">抽出されたタスクはありませんでした。</p>
                  )}
                </div>

                {/* 確定 */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-neutral-800">
                  <span className="text-xs text-slate-500 dark:text-slate-400">承認済み {approvedCount} / {tasks.length} 件</span>
                  <button
                    onClick={commit}
                    disabled={approvedCount === 0 || committing}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {committing ? "保存中…" : `承認済みを確定 (${approvedCount})`}
                  </button>
                </div>

                {committed && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                    <span>
                      ✅ 案件「{committed.project}」を{committed.createdProject ? "新規作成" : "更新"}し、{committed.count} 件のタスクを保存しました。
                    </span>
                    <Link
                      href={`/projects/${committed.projectId}`}
                      className="shrink-0 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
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

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-neutral-800 dark:text-slate-300">
      {children}
    </span>
  );
}

function MinutesList({
  title,
  items,
  marker,
  markerCls,
}: {
  title: string;
  items: string[];
  marker: string;
  markerCls: string;
}) {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</h3>
      <ul className="mt-1.5 space-y-1">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-700 dark:text-slate-300">
            <span className={markerCls}>{marker}</span>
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
      className={`rounded-lg border p-3 transition ${
        approved
          ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/30"
          : rejected
            ? "border-slate-200 bg-slate-50 opacity-50 dark:border-neutral-800 dark:bg-neutral-900"
            : "border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${PRIORITY_CLASS[task.priority]}`}>
              優先度 {PRIORITY_LABEL[task.priority]}
            </span>
            <span className="text-xs text-slate-400">確信度 {Math.round(task.confidence * 100)}%</span>
          </div>
          <p className={`mt-1 text-sm font-semibold ${rejected ? "line-through" : ""}`}>{task.title}</p>
          {task.description && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{task.description}</p>}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            onClick={() => onChange({ decision: approved ? "pending" : "approved" })}
            className={`rounded-md px-2 py-1 text-xs font-medium ${
              approved ? "bg-emerald-600 text-white" : "border border-slate-300 hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            }`}
          >
            承認
          </button>
          <button
            onClick={() => onChange({ decision: rejected ? "pending" : "rejected" })}
            className={`rounded-md px-2 py-1 text-xs font-medium ${
              rejected ? "bg-slate-600 text-white" : "border border-slate-300 hover:bg-slate-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            }`}
          >
            却下
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
        {/* 自分でやる / 人に任せる */}
        <div className="inline-flex overflow-hidden rounded-md border border-slate-300 dark:border-neutral-700">
          {(["self", "delegated", "unknown"] as OwnerType[]).map((o) => (
            <button
              key={o}
              onClick={() => onChange({ owner_type: o })}
              className={`px-2 py-0.5 ${
                task.owner_type === o ? "bg-indigo-600 text-white" : "hover:bg-slate-100 dark:hover:bg-neutral-800"
              }`}
            >
              {OWNER_LABEL[o]}
            </button>
          ))}
        </div>
        <span>担当: {task.assignee ?? "未定"}</span>
        <span>
          期限: {task.due_date ?? "未定"}
          {due && <span className={`ml-1 font-medium ${due.cls}`}>({due.label})</span>}
        </span>
        {task.owner_type === "delegated" && (
          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
            Slack通知対象(Phase 2)
          </span>
        )}
      </div>

      {task.source_quote && (
        <p className="mt-2 border-l-2 border-slate-200 pl-2 text-xs italic text-slate-400 dark:border-neutral-700">
          “{task.source_quote}”
        </p>
      )}
    </div>
  );
}
