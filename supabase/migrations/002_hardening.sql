-- Migration 002: lock the activity log to triggers; seed due dates in the guest's timezone.
drop policy if exists "task_activity: trigger insert on own tasks" on public.task_activity;
revoke insert, update, delete on public.task_activity from authenticated;
alter function public.log_task_changes() security definer;
alter function public.log_assignee_changes() security definer;
alter function public.log_label_changes() security definer;

drop function if exists public.seed_workspace();
create or replace function public.seed_workspace(today date default current_date)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  m_ava uuid; m_leo uuid; m_mia uuid;
  l_bug uuid; l_feature uuid; l_design uuid; l_research uuid;
  t uuid;
begin
  if uid is null then
    raise exception 'seed_workspace requires an authenticated session';
  end if;
  if exists (select 1 from public.tasks where user_id = uid)
     or exists (select 1 from public.team_members where user_id = uid) then
    return;
  end if;

  insert into public.team_members (name, color) values ('Ava Chen',  '#6E56CF') returning id into m_ava;
  insert into public.team_members (name, color) values ('Leo Park',  '#0D9488') returning id into m_leo;
  insert into public.team_members (name, color) values ('Mia Lopez', '#E5484D') returning id into m_mia;

  insert into public.labels (name, color) values ('Bug',      '#E5484D') returning id into l_bug;
  insert into public.labels (name, color) values ('Feature',  '#3E63DD') returning id into l_feature;
  insert into public.labels (name, color) values ('Design',   '#D6409F') returning id into l_design;
  insert into public.labels (name, color) values ('Research', '#12A594') returning id into l_research;

  insert into public.tasks (title, description, status, priority, due_date, position)
  values ('Design onboarding empty states',
          'Illustrations + copy for the first-run board, empty columns and search with no results.',
          'todo', 'normal', today + 4, 1000) returning id into t;
  insert into public.task_assignees (task_id, member_id) values (t, m_mia);
  insert into public.task_labels (task_id, label_id) values (t, l_design);

  insert into public.tasks (title, description, status, priority, due_date, position)
  values ('Interview 5 users about weekly planning', null, 'todo', 'low', today + 9, 2000)
  returning id into t;
  insert into public.task_labels (task_id, label_id) values (t, l_research);

  insert into public.tasks (title, description, status, priority, due_date, position)
  values ('Fix drag ghost flicker on Safari',
          'Card briefly snaps back to its origin before landing in the new column.',
          'in_progress', 'high', today - 1, 1000) returning id into t;
  insert into public.task_assignees (task_id, member_id) values (t, m_leo);
  insert into public.task_labels (task_id, label_id) values (t, l_bug);

  insert into public.tasks (title, description, status, priority, due_date, position)
  values ('Keyboard shortcuts for board navigation', null, 'in_progress', 'normal', today + 1, 2000)
  returning id into t;
  insert into public.task_assignees (task_id, member_id) values (t, m_ava), (t, m_leo);
  insert into public.task_labels (task_id, label_id) values (t, l_feature);

  insert into public.tasks (title, description, status, priority, due_date, position)
  values ('Weekly digest email', 'Summarise completed and overdue tasks every Monday morning.',
          'in_review', 'normal', today + 2, 1000) returning id into t;
  insert into public.task_assignees (task_id, member_id) values (t, m_ava);
  insert into public.task_labels (task_id, label_id) values (t, l_feature);

  insert into public.tasks (title, description, status, priority, due_date, position)
  values ('Set up Supabase RLS policies', null, 'done', 'high', today - 3, 1000)
  returning id into t;
  insert into public.task_assignees (task_id, member_id) values (t, m_leo);
end $$;
revoke execute on function public.seed_workspace(date) from anon, public;
grant execute on function public.seed_workspace(date) to authenticated;
