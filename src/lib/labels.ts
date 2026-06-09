// 表示用のラベル・色・日付ヘルパー(サーバー/クライアント共用)。
import type { Database } from "@/lib/database.types";

type ProjectStatus = Database["public"]["Enums"]["project_status"];
type TaskStatus = Database["public"]["Enums"]["task_status"];
type Priority = Database["public"]["Enums"]["priority"];
type OwnerKind = Database["public"]["Enums"]["owner_type"];

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; cls: string }> = {
  planned: { label: "計画中", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  active: { label: "進行中", cls: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" },
  on_hold: { label: "保留", cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  done: { label: "完了", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  archived: { label: "アーカイブ", cls: "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400" },
};

export const TASK_STATUS: Record<TaskStatus, { label: string; cls: string }> = {
  todo: { label: "未着手", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  in_progress: { label: "進行中", cls: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" },
  blocked: { label: "ブロック", cls: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
  done: { label: "完了", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  cancelled: { label: "中止", cls: "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400" },
};

export const PRIORITY: Record<Priority, { label: string; cls: string }> = {
  high: { label: "高", cls: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
  medium: { label: "中", cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  low: { label: "低", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

export const OWNER: Record<OwnerKind, string> = {
  self: "自分",
  delegated: "委任",
  unknown: "未定",
};

export function dueMeta(due: string | null): { label: string; cls: string } | null {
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
