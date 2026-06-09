// 議事録ドリブン・タスク管理アプリの共通型定義
// AI(Gemini)が抽出する「候補」を表す型。確定は人間の承認を経る(Human-in-the-loop)。

export type OwnerType = "self" | "delegated" | "unknown";
export type Priority = "high" | "medium" | "low";

/** Gemini が文字起こしから生成する議事録 */
export interface Minutes {
  title: string;
  /** 会議日 (YYYY-MM-DD)。本文から特定できなければ null */
  meeting_date: string | null;
  /** クライアント(顧客企業)名。推定できなければ null */
  client_name: string | null;
  /** 案件・プロジェクト名。推定できなければ null */
  project_name: string | null;
  attendees: string[];
  summary: string;
  decisions: string[];
  discussion_points: string[];
  risks_or_concerns: string[];
}

/** Gemini が抽出するタスク候補 */
export interface ExtractedTask {
  title: string;
  description: string | null;
  /** 担当者名。発言から特定。不明なら null */
  assignee: string | null;
  owner_type: OwnerType;
  /** 期限 (YYYY-MM-DD)。相対表現は会議日基準で換算。不明なら null */
  due_date: string | null;
  /** 関連する案件名。なければ null */
  project_name: string | null;
  priority: Priority;
  /** 抽出の確信度 0.0〜1.0 */
  confidence: number;
  /** 根拠となった発言の引用(短く) */
  source_quote: string | null;
}

/** 案件マッピングの提案。AIは提案までで、起票・更新は人間が承認する */
export interface ProjectSuggestion {
  action: "create_new" | "update_existing";
  client_name: string | null;
  project_name: string | null;
  /** 既存案件と紐づける場合の id (今はDB未接続のため常に null) */
  matched_project_id: string | null;
  reason: string;
}

export interface AnalyzeResult {
  minutes: Minutes;
  tasks: ExtractedTask[];
  projectSuggestion: ProjectSuggestion;
  /** "gemini" = 実APIで生成 / "mock" = APIキー未設定のサンプル応答 */
  mode: "gemini" | "mock";
}

/** 既存案件(将来DBから渡す。今は空配列) */
export interface KnownProject {
  id: string;
  client_name: string;
  project_name: string;
}
