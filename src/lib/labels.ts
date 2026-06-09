// 表示用ラベル・バッジクラス・日付ヘルパー。色はテーマ対応の ts-badge-* / CSS変数。
import type { Database } from "@/lib/database.types";

type ProjectStatus = Database["public"]["Enums"]["project_status"];
type TaskStatus = Database["public"]["Enums"]["task_status"];
type Priority = Database["public"]["Enums"]["priority"];
type OwnerKind = Database["public"]["Enums"]["owner_type"];

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; cls: string }> = {
  planned: { label: "計画中", cls: "ts-badge-neutral" },
  active: { label: "進行中", cls: "ts-badge-info" },
  on_hold: { label: "保留", cls: "ts-badge-warning" },
  done: { label: "完了", cls: "ts-badge-success" },
  archived: { label: "アーカイブ", cls: "ts-badge-neutral" },
};

export const TASK_STATUS: Record<TaskStatus, { label: string; cls: string }> = {
  todo: { label: "未着手", cls: "ts-badge-neutral" },
  in_progress: { label: "進行中", cls: "ts-badge-info" },
  blocked: { label: "ブロック", cls: "ts-badge-danger" },
  done: { label: "完了", cls: "ts-badge-success" },
  cancelled: { label: "中止", cls: "ts-badge-neutral" },
};

export const PRIORITY: Record<Priority, { label: string; cls: string }> = {
  high: { label: "高", cls: "ts-badge-danger" },
  medium: { label: "中", cls: "ts-badge-warning" },
  low: { label: "低", cls: "ts-badge-neutral" },
};

export const OWNER: Record<OwnerKind, string> = {
  self: "自分",
  delegated: "委任",
  unknown: "未定",
};

export function dueMeta(due: string | null): { label: string; color: string } | null {
  if (!due) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(due + "T00:00:00");
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { label: `期限超過 ${-days}日`, color: "var(--status-danger)" };
  if (days === 0) return { label: "本日締切", color: "var(--status-danger)" };
  if (days <= 3) return { label: `あと${days}日`, color: "var(--status-warning)" };
  return { label: `あと${days}日`, color: "var(--text-muted)" };
}
