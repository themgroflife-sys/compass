// デモ用のサンプル文字起こしと、APIキー未設定時に返すモック応答。
import type { ExtractedTask, Minutes } from "./types";

export const SAMPLE_TRANSCRIPT = `田中(ポラリス): では、アクメ商事さんの新ECサイト構築プロジェクトの定例を始めます。本日6月9日時点の状況を確認させてください。
佐藤(アクメ商事): はい、よろしくお願いします。先日いただいたデザイン案、社内で確認しました。トップページの方向性はOKですが、商品一覧のフィルタ機能をもう少し強化したいという要望が出ています。
田中: 承知しました。フィルタの要件を整理して、改めて画面仕様に反映します。こちらで来週水曜、6月17日までに仕様書をアップデートしてお送りしますね。
鈴木(ポラリス): デザインの修正はわたしの方で対応します。商品一覧のフィルタUIの改修案を金曜までに田中さんに共有します。
佐藤: ありがとうございます。それと、決済まわりなのですが、Stripeで進める前提で問題ないか、法務確認が必要そうです。
田中: では決済方式はStripe採用で確定としましょう。佐藤さん、御社の法務確認のほうお願いできますか。期限は今月末でいかがでしょう。
佐藤: 承知しました。6月末までに法務に確認します。
田中: あと懸念点として、ローンチ希望が8月頭なのですが、商品データの移行ボリュームが読めていません。ここはリスクとして共有しておきます。
鈴木: 移行対象の件数、概算でいいので来週中にいただけると助かります。
佐藤: わかりました、商品データの件数を整理して来週金曜6月20日までに送ります。
田中: では次回定例は6月23日の同じ時間で。よろしくお願いします。`;

export const MOCK_MINUTES: Minutes = {
  title: "アクメ商事 新ECサイト構築 定例MTG",
  meeting_date: "2026-06-09",
  client_name: "アクメ商事",
  project_name: "新ECサイト構築",
  attendees: ["田中(ポラリス)", "鈴木(ポラリス)", "佐藤(アクメ商事)"],
  summary:
    "アクメ商事の新ECサイト構築プロジェクトの定例。トップページのデザイン方向性は承認された一方、商品一覧のフィルタ機能強化の要望が挙がった。決済はStripe採用で確定。8月頭のローンチに向け、商品データの移行ボリュームが未確定でリスクとして共有された。",
  decisions: [
    "トップページのデザイン方向性を承認",
    "決済方式はStripe採用で確定",
    "次回定例は6月23日に開催",
  ],
  discussion_points: [
    "商品一覧のフィルタ機能を強化したいという要望",
    "Stripe導入にあたり法務確認が必要",
    "8月頭ローンチに向けた商品データ移行のボリューム把握",
  ],
  risks_or_concerns: [
    "商品データの移行ボリュームが未確定でローンチ時期に影響しうる",
  ],
};

export const MOCK_TASKS: ExtractedTask[] = [
  {
    title: "画面仕様書をフィルタ要件で更新",
    description: "商品一覧のフィルタ強化要望を整理し画面仕様に反映する",
    assignee: "田中",
    owner_type: "self",
    due_date: "2026-06-17",
    project_name: "新ECサイト構築",
    priority: "high",
    confidence: 0.92,
    source_quote: "来週水曜、6月17日までに仕様書をアップデートしてお送りします",
  },
  {
    title: "商品一覧フィルタUIの改修案を共有",
    description: null,
    assignee: "鈴木",
    owner_type: "delegated",
    due_date: "2026-06-12",
    project_name: "新ECサイト構築",
    priority: "medium",
    confidence: 0.84,
    source_quote: "フィルタUIの改修案を金曜までに田中さんに共有します",
  },
  {
    title: "Stripe導入の法務確認",
    description: "アクメ商事側の法務にStripe採用可否を確認",
    assignee: "佐藤(アクメ商事)",
    owner_type: "delegated",
    due_date: "2026-06-30",
    project_name: "新ECサイト構築",
    priority: "high",
    confidence: 0.9,
    source_quote: "6月末までに法務に確認します",
  },
  {
    title: "商品データの移行件数を整理して送付",
    description: "移行対象の商品データ件数を概算で共有",
    assignee: "佐藤(アクメ商事)",
    owner_type: "delegated",
    due_date: "2026-06-20",
    project_name: "新ECサイト構築",
    priority: "medium",
    confidence: 0.88,
    source_quote: "商品データの件数を整理して来週金曜6月20日までに送ります",
  },
];
