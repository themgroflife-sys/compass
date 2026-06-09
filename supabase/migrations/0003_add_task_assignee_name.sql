-- メンバーマスタにまだ紐づかない段階で、AI抽出の担当者名(自由記述)を保持する。
-- 認証増分で members を整備し、assignee_member_id へ正規化する。
alter table tasks add column if not exists assignee_name text;
