-- 認証ベースの本RLSへ置換。anon は全拒否、authenticated は案件メンバーシップに基づく。
-- 0002 の暫定オープン(*_dev_open)を撤去する。

do $$
declare t text;
begin
  foreach t in array array[
    'clients','members','project_members','projects','meetings',
    'transcripts','minutes','tasks','task_dependencies','task_notifications','embeddings'
  ]
  loop
    execute format('drop policy if exists %I on %I;', t || '_dev_open', t);
  end loop;
end $$;

-- ヘルパー(security definer で RLS 再帰を回避)
create or replace function public.current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.members where auth_user_id = auth.uid() limit 1
$$;

create or replace function public.is_project_member(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.project_members pm
    where pm.project_id = pid and pm.member_id = public.current_member_id()
  )
$$;

create or replace function public.is_meeting_in_my_project(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.meetings m
    where m.id = mid and m.project_id is not null and public.is_project_member(m.project_id)
  )
$$;

create or replace function public.is_task_in_my_project(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.tasks t
    where t.id = tid and public.is_project_member(t.project_id)
  )
$$;

-- ポリシー
create policy members_select on members for select to authenticated using (true);
create policy members_update_self on members for update to authenticated
  using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

create policy clients_select on clients for select to authenticated using (true);
create policy clients_insert on clients for insert to authenticated with check (true);

create policy projects_select on projects for select to authenticated using (public.is_project_member(id));
create policy projects_insert on projects for insert to authenticated with check (true);
create policy projects_update on projects for update to authenticated
  using (public.is_project_member(id)) with check (public.is_project_member(id));

create policy project_members_select on project_members for select to authenticated
  using (public.is_project_member(project_id));
create policy project_members_insert on project_members for insert to authenticated
  with check (member_id = public.current_member_id() or public.is_project_member(project_id));

create policy meetings_all on meetings for all to authenticated
  using (public.is_project_member(project_id)) with check (public.is_project_member(project_id));

create policy transcripts_all on transcripts for all to authenticated
  using (public.is_meeting_in_my_project(meeting_id)) with check (public.is_meeting_in_my_project(meeting_id));

create policy minutes_all on minutes for all to authenticated
  using (public.is_meeting_in_my_project(meeting_id)) with check (public.is_meeting_in_my_project(meeting_id));

create policy tasks_all on tasks for all to authenticated
  using (public.is_project_member(project_id)) with check (public.is_project_member(project_id));

create policy task_deps_all on task_dependencies for all to authenticated
  using (public.is_task_in_my_project(task_id)) with check (public.is_task_in_my_project(task_id));

create policy task_notifs_all on task_notifications for all to authenticated
  using (public.is_task_in_my_project(task_id)) with check (public.is_task_in_my_project(task_id));

create policy embeddings_all on embeddings for all to authenticated
  using (public.is_project_member(project_id)) with check (public.is_project_member(project_id));

-- 新規ユーザー → members 自動作成
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.members (auth_user_id, name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), new.email, 'member')
  on conflict (auth_user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
