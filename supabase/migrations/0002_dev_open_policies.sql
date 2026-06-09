-- TEMP (認証導入前の暫定). オーナー本人のみが使う開発フェーズのため、
-- anon/authenticated に全アクセスを許可する。認証増分で auth.uid()/project_members ベースのRLSへ置換する。
do $$
declare t text;
begin
  foreach t in array array[
    'clients','members','project_members','projects','meetings',
    'transcripts','minutes','tasks','task_dependencies','task_notifications','embeddings'
  ]
  loop
    execute format('alter table %I enable row level security;', t);
    execute format('drop policy if exists %I on %I;', t || '_dev_open', t);
    execute format(
      'create policy %I on %I for all to anon, authenticated using (true) with check (true);',
      t || '_dev_open', t
    );
  end loop;
end $$;
