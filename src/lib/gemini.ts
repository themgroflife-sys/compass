// Gemini API ラッパー: 文字起こし → 議事録生成 / タスク抽出
// 調査メモ準拠: Structured Output(responseSchema) で型/enum/nullable/propertyOrdering を厳格に指定し、
//   抽出後はアプリ側で値の妥当性を後検証する。文字起こし自体は Plaud/tldv に任せ、ここは生成・抽出のみ。
// GEMINI_API_KEY 未設定時は mock 応答を返し、UI/フローを鍵なしで検証可能にする。

import { GoogleGenAI, Type } from "@google/genai";
import type {
  AnalyzeResult,
  ExtractedTask,
  KnownProject,
  Minutes,
  ProjectSuggestion,
} from "./types";
import { MOCK_MINUTES, MOCK_TASKS } from "./sample";

const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// ---- レスポンススキーマ (OpenAPI 準拠) ----

const minutesSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "会議のタイトルを簡潔に。例『〇〇社 定例MTG』" },
    meeting_date: {
      type: Type.STRING,
      nullable: true,
      description: "会議日 YYYY-MM-DD。本文に明示がなければ null",
    },
    client_name: {
      type: Type.STRING,
      nullable: true,
      description: "クライアント(顧客企業)名。推定できなければ null",
    },
    project_name: {
      type: Type.STRING,
      nullable: true,
      description: "案件・プロジェクト名。推定できなければ null",
    },
    attendees: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "参加者の名前または役割",
    },
    summary: { type: Type.STRING, description: "会議全体の要約を3〜5文で" },
    decisions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "この会議で確定した決定事項。各項目は1文",
    },
    discussion_points: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "主要な論点・議論の経緯",
    },
    risks_or_concerns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "懸念・リスク・未解決の宿題",
    },
  },
  required: ["title", "summary", "decisions", "discussion_points", "attendees"],
  propertyOrdering: [
    "title",
    "meeting_date",
    "client_name",
    "project_name",
    "attendees",
    "summary",
    "decisions",
    "discussion_points",
    "risks_or_concerns",
  ],
};

const tasksSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "タスクの簡潔な名前。体言止め推奨" },
      description: {
        type: Type.STRING,
        nullable: true,
        description: "補足説明。不要なら null",
      },
      assignee: {
        type: Type.STRING,
        nullable: true,
        description: "担当者名。発言から特定できなければ null",
      },
      owner_type: {
        type: Type.STRING,
        enum: ["self", "delegated", "unknown"],
        description:
          "発言主自身が実行=self、他者へ依頼=delegated、判断できない=unknown",
      },
      due_date: {
        type: Type.STRING,
        nullable: true,
        description:
          "期限 YYYY-MM-DD。『来週末』等の相対表現は会議日(なければ本日)基準で換算。不明なら null",
      },
      project_name: {
        type: Type.STRING,
        nullable: true,
        description: "関連する案件名。なければ null",
      },
      priority: {
        type: Type.STRING,
        enum: ["high", "medium", "low"],
        description: "優先度",
      },
      confidence: {
        type: Type.NUMBER,
        description: "抽出の確信度 0.0〜1.0",
      },
      source_quote: {
        type: Type.STRING,
        nullable: true,
        description: "根拠となった発言の短い引用",
      },
    },
    required: ["title", "owner_type", "priority", "confidence"],
    propertyOrdering: [
      "title",
      "description",
      "assignee",
      "owner_type",
      "due_date",
      "project_name",
      "priority",
      "confidence",
      "source_quote",
    ],
  },
};

// ---- Gemini 呼び出し ----

let _client: GoogleGenAI | null = null;
function client(): GoogleGenAI {
  if (!_client) {
    _client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return _client;
}

export function hasApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

async function generateMinutes(transcript: string): Promise<Minutes> {
  const res = await client().models.generateContent({
    model: MODEL,
    contents: `以下はWeb会議の文字起こしです。日本語のビジネス議事録として構造化してください。\n本日の日付は ${todayISO()} です。\n\n--- 文字起こし ---\n${transcript}`,
    config: {
      systemInstruction:
        "あなたは有能な日本語の議事録作成アシスタントです。事実に忠実に、推測は控えめにし、文字起こしに無い情報を創作しないでください。決定事項とネクストアクションを取り違えないこと。",
      responseMimeType: "application/json",
      responseSchema: minutesSchema,
      temperature: 0.2,
    },
  });
  return JSON.parse(res.text ?? "{}") as Minutes;
}

async function extractTasks(
  transcript: string,
  minutes: Minutes,
): Promise<ExtractedTask[]> {
  const refDate = minutes.meeting_date ?? todayISO();
  const res = await client().models.generateContent({
    model: MODEL,
    contents: `以下の文字起こしと議事録から、誰が・いつまでに・何をするか(ネクストアクション/タスク)を漏れなく抽出してください。\n基準日(相対表現の換算に使用): ${refDate}\n\n--- 議事録(要約) ---\n${JSON.stringify(
      {
        title: minutes.title,
        client_name: minutes.client_name,
        project_name: minutes.project_name,
        decisions: minutes.decisions,
      },
      null,
      2,
    )}\n\n--- 文字起こし ---\n${transcript}`,
    config: {
      systemInstruction:
        "あなたはタスク抽出の専門家です。明確なアクション(担当・期限・内容)のみを抽出し、単なる感想や決定事項そのものはタスクにしないでください。担当が不明なら assignee は null、owner_type は unknown とし、創作しないこと。",
      responseMimeType: "application/json",
      responseSchema: tasksSchema,
      temperature: 0.2,
    },
  });
  return JSON.parse(res.text ?? "[]") as ExtractedTask[];
}

// ---- 後検証: スキーマ準拠でも値が妥当とは限らないため最低限のサニタイズ ----

function sanitizeTasks(tasks: ExtractedTask[]): ExtractedTask[] {
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  return tasks
    .filter((t) => t && typeof t.title === "string" && t.title.trim().length > 0)
    .map((t) => ({
      ...t,
      due_date: t.due_date && dateRe.test(t.due_date) ? t.due_date : null,
      confidence:
        typeof t.confidence === "number"
          ? Math.min(1, Math.max(0, t.confidence))
          : 0.5,
      owner_type: ["self", "delegated", "unknown"].includes(t.owner_type)
        ? t.owner_type
        : "unknown",
      priority: ["high", "medium", "low"].includes(t.priority)
        ? t.priority
        : "medium",
    }));
}

function buildProjectSuggestion(
  minutes: Minutes,
  known: KnownProject[],
): ProjectSuggestion {
  const match =
    minutes.project_name &&
    known.find(
      (k) =>
        k.project_name.trim() === minutes.project_name?.trim() &&
        (!minutes.client_name ||
          k.client_name.trim() === minutes.client_name?.trim()),
    );
  if (match) {
    return {
      action: "update_existing",
      client_name: minutes.client_name,
      project_name: minutes.project_name,
      matched_project_id: match.id,
      reason: `既存案件「${match.project_name}」と一致したため、更新を提案します。`,
    };
  }
  return {
    action: "create_new",
    client_name: minutes.client_name,
    project_name: minutes.project_name,
    matched_project_id: null,
    reason: minutes.project_name
      ? `一致する既存案件が見つからないため、新規案件「${minutes.project_name}」の作成を提案します。`
      : "案件名を特定できませんでした。案件の指定をお願いします。",
  };
}

/** 文字起こしを解析して議事録・タスク候補・案件提案を返す。鍵が無ければ mock。 */
export async function analyzeTranscript(
  transcript: string,
  known: KnownProject[] = [],
): Promise<AnalyzeResult> {
  if (!hasApiKey()) {
    return {
      minutes: MOCK_MINUTES,
      tasks: MOCK_TASKS,
      projectSuggestion: buildProjectSuggestion(MOCK_MINUTES, known),
      mode: "mock",
    };
  }
  const minutes = await generateMinutes(transcript);
  const tasks = sanitizeTasks(await extractTasks(transcript, minutes));
  return {
    minutes,
    tasks,
    projectSuggestion: buildProjectSuggestion(minutes, known),
    mode: "gemini",
  };
}
