# Compass — 議事録ドリブン タスク管理アプリ

Web会議の文字起こしから議事録を自動生成し、**クライアント > 案件**単位でタスク(誰が・いつまでに・何を)を管理するAI秘書アプリ。最終意思決定は人間が行い(Human-in-the-loop)、それ以外をAIが下書きする。

## 現状(Phase 1 プロトタイプ)

実装済みの縦スライス:

- 文字起こしを**貼り付け** → Gemini が **議事録生成** + **タスク抽出**(担当・期限・案件・優先度・確信度)
- 抽出は**すべて候補**。人間が承認/却下・担当区分(自分/委任)を編集して**確定**
- 案件マッピング提案(新規作成 / 既存更新)
- `GEMINI_API_KEY` 未設定でも**モック応答**で UI を確認可能

## セットアップ

```bash
cp .env.local.example .env.local   # GEMINI_API_KEY を入れると実Geminiに
npm run dev                        # http://localhost:3000
```

鍵なしでも「サンプル挿入 → 解析する」で動作を確認できます。

## 構成

| 層 | 採用 |
|---|---|
| フロント/アプリ | Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 |
| AI | Google Gemini API (`@google/genai`, 既定 `gemini-2.5-flash`, Structured Output) |
| DB(予定) | Supabase (Postgres + Auth + RLS + pgvector) — `supabase/migrations/0001_initial_schema.sql` に確定スキーマ |
| 取込(予定) | tl;dv `TranscriptReady` Webhook をメイン、Plaud は Zapier / 公式MCP・CLI |
| 通知(予定) | Slack App + Bot Token + `chat.postMessage`(委任タスク) |
| ガント(予定) | SVAR React Gantt (MIT) |

主要ファイル:

- `src/lib/gemini.ts` — 議事録生成・タスク抽出(responseSchema厳格指定＋後検証、鍵なし時モック)
- `src/lib/types.ts` — 共通型
- `src/app/api/analyze/route.ts` — 手動ペースト解析エンドポイント(将来 Webhook と解析ロジックを共有)
- `src/app/page.tsx` — レビュー&承認UI

## ロードマップ

- **Phase 1**: 基盤・データモデル・RLS / tl;dv Webhook 取込 / 議事録・タスク自動生成(人間承認) / 一覧＋SVARガント
- **Phase 2**: Slack 委任通知(受諾/完了ボタン) / 自己実行・委任フロー / pgvector で AI秘書Q&A
- **Phase 3**: Plaud OAuth API 格上げ / 案件マッピング精度向上 / コスト最適化 / 監査ログ
