-- RLS ハードニング
-- 1) INSERT ポリシーを「登録済みメンバーのみ」に厳格化(always-true を解消)
alter policy clients_insert on clients with check (public.current_member_id() is not null);
alter policy projects_insert on projects with check (public.current_member_id() is not null);

-- 2) security definer ヘルパーの実行権を最小化
--    RLS評価に必要な authenticated のみ 4ヘルパーを保持。anon は全不可、trigger関数は両者不可。
revoke execute on function
  public.current_member_id(),
  public.is_project_member(uuid),
  public.is_meeting_in_my_project(uuid),
  public.is_task_in_my_project(uuid),
  public.handle_new_user()
from public, anon;

revoke execute on function public.handle_new_user() from authenticated;

grant execute on function
  public.current_member_id(),
  public.is_project_member(uuid),
  public.is_meeting_in_my_project(uuid),
  public.is_task_in_my_project(uuid)
to authenticated;

-- 3) vector 拡張を public から extensions スキーマへ
alter extension vector set schema extensions;
