-- 案件作成時に作成者(current_member_id)を案件ownerとして自動登録するトリガ。
-- SECURITY DEFINER のため project_members の RLS(with check)に縛られず確実に登録できる。
-- これによりアプリ側は project_members を直接挿入する必要がなくなる。
create or replace function public.handle_new_project() returns trigger
language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  mid := public.current_member_id();
  if mid is not null then
    insert into public.project_members (project_id, member_id, role)
    values (new.id, mid, 'owner')
    on conflict (project_id, member_id) do nothing;
  end if;
  return new;
end $$;

revoke execute on function public.handle_new_project() from public, anon, authenticated;

drop trigger if exists on_project_created on projects;
create trigger on_project_created after insert on projects
for each row execute function public.handle_new_project();
