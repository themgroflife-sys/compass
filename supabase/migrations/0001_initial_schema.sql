-- 議事録ドリブン タスク管理アプリ 初期スキーマ
-- 注意: このファイルは設計の確定版。Phase 1 後半で Supabase に適用する。
-- 方針: チーム利用 → RLS で案件メンバーシップに基づく可視範囲制御。
--       原文(transcripts.raw_payload)は不可変・source of truth。録画は保存しない(テキストのみ)。

create extension if not exists "pgcrypto";
-- AI秘書Q&A(Phase 2)で使用
create extension if not exists "vector";

-- ============ マスタ ============

create table clients (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

create table members (
  id            uuid primary key default gen_random_uuid(),
  -- Supabase Auth のユーザー。外部委任先(アプリ未ログイン)は auth_user_id = null も許容
  auth_user_id  uuid unique references auth.users (id) on delete set null,
  name          text not null,
  email         text unique,
  slack_user_id text,                 -- users.lookupByEmail で解決して保存
  role          text not null default 'member',  -- 'owner' | 'member'
  created_at    timestamptz not null default now()
);

-- ============ 案件 ============

create type project_status as enum ('planned', 'active', 'on_hold', 'done', 'archived');

create table projects (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references clients (id) on delete cascade,
  name              text not null,
  status            project_status not null default 'active',
  start_date        date,
  due_date          date,
  description       text,
  -- 「この案件はなぜ生まれたか」を辿るための起点会議(AI秘書Q&A用)
  origin_meeting_id uuid,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- 誰がどの案件を見られるか(RLSの根拠)
create table project_members (
  project_id uuid not null references projects (id) on delete cascade,
  member_id  uuid not null references members (id) on delete cascade,
  role       text not null default 'member',
  primary key (project_id, member_id)
);

-- ============ 会議・文字起こし・議事録 ============

create type meeting_source as enum ('plaud', 'tldv', 'manual');

create table meetings (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid references clients (id) on delete set null,
  project_id    uuid references projects (id) on delete set null,
  source        meeting_source not null,
  external_id   text,                 -- tl;dv meetingId など
  title         text,
  occurred_at   timestamptz,
  organizer     text,
  created_at    timestamptz not null default now(),
  unique (source, external_id)
);

-- 原文(不可変・source of truth)。録画は保存しない。
create table transcripts (
  id          uuid primary key default gen_random_uuid(),
  meeting_id  uuid not null references meetings (id) on delete cascade,
  source      meeting_source not null,
  -- [{ speaker, text, ts_start, ts_end }, ...]
  segments    jsonb not null default '[]'::jsonb,
  raw_payload jsonb,                  -- 取込時の生データ(監査・再処理用)
  created_at  timestamptz not null default now()
);

-- AIが生成する議事録(再生成可能な派生物。version で履歴を持つ)
create table minutes (
  id            uuid primary key default gen_random_uuid(),
  meeting_id    uuid not null references meetings (id) on delete cascade,
  title         text,
  summary       text,
  decisions     jsonb not null default '[]'::jsonb,
  discussion    jsonb not null default '[]'::jsonb,
  next_actions  jsonb not null default '[]'::jsonb,
  generated_by  text not null default 'gemini',
  version       int  not null default 1,
  approved_by   uuid references members (id),  -- 人間承認(Human-in-the-loop)
  created_at    timestamptz not null default now()
);

-- ============ タスク ============

create type task_status as enum ('todo', 'in_progress', 'blocked', 'done', 'cancelled');
create type owner_type  as enum ('self', 'delegated', 'unknown');
create type priority    as enum ('high', 'medium', 'low');

create table tasks (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects (id) on delete cascade,
  title             text not null,
  description       text,
  assignee_member_id uuid references members (id) on delete set null,
  owner_kind        owner_type not null default 'unknown',
  status            task_status not null default 'todo',
  priority          priority not null default 'medium',
  due_date          date,
  source_meeting_id uuid references meetings (id) on delete set null,
  created_by        text not null default 'ai',     -- 'ai' | 'human'
  approved_by       uuid references members (id),    -- 確定した人
  source_quote      text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ガントの依存線
create table task_dependencies (
  task_id      uuid not null references tasks (id) on delete cascade,
  depends_on   uuid not null references tasks (id) on delete cascade,
  primary key (task_id, depends_on),
  check (task_id <> depends_on)
);

-- 委任タスクの Slack 通知記録(Phase 2)
create table task_notifications (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null references tasks (id) on delete cascade,
  slack_channel   text,
  slack_message_ts text,
  status          text not null default 'sent',   -- 'sent' | 'accepted' | 'completed'
  created_at      timestamptz not null default now()
);

-- ============ AI秘書Q&A 用の埋め込み(Phase 2) ============
-- 議事録/タスクのチャンクをベクトル化して案件単位で検索する
create table embeddings (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references projects (id) on delete cascade,
  source_type text not null,            -- 'minutes' | 'transcript' | 'task'
  source_id   uuid,
  content     text not null,
  embedding   vector(768),              -- gemini-embedding 次元に合わせて調整
  created_at  timestamptz not null default now()
);

create index on tasks (project_id);
create index on tasks (due_date);
create index on meetings (project_id);
create index on transcripts (meeting_id);

-- origin_meeting の FK は meetings 定義後に付与
alter table projects
  add constraint projects_origin_meeting_fk
  foreign key (origin_meeting_id) references meetings (id) on delete set null;

-- ============ RLS(雛形) ============
-- 本実装では「自分がメンバーの案件のみ可視」を各テーブルに展開する。
alter table projects        enable row level security;
alter table tasks           enable row level security;
alter table meetings        enable row level security;
alter table transcripts     enable row level security;
alter table minutes         enable row level security;

-- 例: 案件は project_members 経由で本人のみ参照可
create policy "projects are visible to their members"
  on projects for select
  using (
    exists (
      select 1
      from project_members pm
      join members m on m.id = pm.member_id
      where pm.project_id = projects.id
        and m.auth_user_id = auth.uid()
    )
  );
