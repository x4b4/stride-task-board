-- =============================================================================
-- Kanban Task Board — full database schema
-- Run this once in the Supabase SQL editor (or via `supabase db push`).
-- Prerequisite: Authentication → Sign In / Providers → enable "Anonymous sign-ins".
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(trim(title)) between 1 and 200),
  description text check (char_length(description) <= 5000),
  status      text not null default 'todo'
              check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority    text not null default 'normal'
              check (priority in ('low', 'normal', 'high')),
  due_date    date,
  -- Fractional ordering inside a column: a drop only rewrites the moved row.
  position    double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index tasks_user_status_position_idx on public.tasks (user_id, status, position);

create table public.team_members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  color      text not null default '#6E56CF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
create index team_members_user_idx on public.team_members (user_id);

create table public.labels (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 30),
  color      text not null default '#3E63DD' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- Many-to-many: tasks <-> team members. user_id is denormalised so RLS stays a
-- cheap equality check instead of a join on every read.
create table public.task_assignees (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  member_id  uuid not null references public.team_members (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, member_id)
);
create index task_assignees_member_idx on public.task_assignees (member_id);

-- Many-to-many: tasks <-> labels.
create table public.task_labels (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  label_id   uuid not null references public.labels (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, label_id)
);
create index task_labels_label_idx on public.task_labels (label_id);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index comments_task_idx on public.comments (task_id, created_at);

-- Append-only audit trail, written exclusively by triggers below.
create table public.task_activity (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index task_activity_task_idx on public.task_activity (task_id, created_at);

-- -----------------------------------------------------------------------------
-- Row Level Security
-- Every row is owned by exactly one (anonymous) auth user. Guests can only see
-- and change their own rows, and can only link rows that they also own.
-- -----------------------------------------------------------------------------

alter table public.tasks          enable row level security;
alter table public.team_members   enable row level security;
alter table public.labels         enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_labels    enable row level security;
alter table public.comments       enable row level security;
alter table public.task_activity  enable row level security;

-- Nothing is readable without a session (anonymous sign-in yields the
-- `authenticated` role, so the `anon` role never needs table access).
revoke all on public.tasks, public.team_members, public.labels, public.task_assignees,
              public.task_labels, public.comments, public.task_activity from anon;

-- (select auth.uid()) is evaluated once per statement instead of once per row.

create policy "tasks: owner full access" on public.tasks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "team_members: owner full access" on public.team_members
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "labels: owner full access" on public.labels
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Join tables: the writer must own the row AND both ends of the link, so a
-- guest can't attach their label to someone else's task id (or vice versa).
create policy "task_assignees: owner read" on public.task_assignees
  for select to authenticated using (user_id = (select auth.uid()));
create policy "task_assignees: owner delete" on public.task_assignees
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "task_assignees: owner insert own links" on public.task_assignees
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.team_members m where m.id = member_id and m.user_id = (select auth.uid()))
  );

create policy "task_labels: owner read" on public.task_labels
  for select to authenticated using (user_id = (select auth.uid()));
create policy "task_labels: owner delete" on public.task_labels
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "task_labels: owner insert own links" on public.task_labels
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.labels l where l.id = label_id and l.user_id = (select auth.uid()))
  );

create policy "comments: owner read" on public.comments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "comments: owner delete" on public.comments
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "comments: owner insert on own tasks" on public.comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
  );

-- Activity is read-only from the client: there are no insert/update/delete
-- policies and no write grants. Only the SECURITY DEFINER trigger functions
-- below can write to it, so history can't be forged or edited.
create policy "task_activity: owner read" on public.task_activity
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.task_activity from authenticated;

-- -----------------------------------------------------------------------------
-- Triggers: updated_at + activity log
-- Logging in the database (not the client) means history can't be skipped.
-- The logging functions are SECURITY DEFINER (they write task_activity, which
-- clients cannot), use an empty search_path, and only ever copy user_id from
-- the row that the caller was already allowed to write through RLS.
-- -----------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row execute function public.touch_updated_at();

create or replace function public.log_task_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.id, new.user_id, 'created', jsonb_build_object('status', new.status));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.id, new.user_id, 'status_changed',
            jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.priority is distinct from old.priority then
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.id, new.user_id, 'priority_changed',
            jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.id, new.user_id, 'due_date_changed',
            jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.title is distinct from old.title then
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.id, new.user_id, 'title_changed',
            jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.description is distinct from old.description then
    insert into public.task_activity (task_id, user_id, kind)
    values (new.id, new.user_id, 'description_changed');
  end if;
  return new;
end $$;

create trigger tasks_log_changes
  after insert or update on public.tasks
  for each row execute function public.log_task_changes();

create or replace function public.log_assignee_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  member_name text;
begin
  if tg_op = 'INSERT' then
    select name into member_name from public.team_members where id = new.member_id;
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.task_id, new.user_id, 'assigned', jsonb_build_object('name', member_name));
    return new;
  end if;
  -- Skip when the task itself is being deleted (cascade) — nothing to log onto.
  if exists (select 1 from public.tasks where id = old.task_id) then
    select name into member_name from public.team_members where id = old.member_id;
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (old.task_id, old.user_id, 'unassigned', jsonb_build_object('name', coalesce(member_name, 'a removed member')));
  end if;
  return old;
end $$;

create trigger task_assignees_log
  after insert or delete on public.task_assignees
  for each row execute function public.log_assignee_changes();

create or replace function public.log_label_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  label_name text;
begin
  if tg_op = 'INSERT' then
    select name into label_name from public.labels where id = new.label_id;
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (new.task_id, new.user_id, 'labeled', jsonb_build_object('name', label_name));
    return new;
  end if;
  if exists (select 1 from public.tasks where id = old.task_id) then
    select name into label_name from public.labels where id = old.label_id;
    insert into public.task_activity (task_id, user_id, kind, meta)
    values (old.task_id, old.user_id, 'unlabeled', jsonb_build_object('name', coalesce(label_name, 'a removed label')));
  end if;
  return old;
end $$;

create trigger task_labels_log
  after insert or delete on public.task_labels
  for each row execute function public.log_label_changes();

-- -----------------------------------------------------------------------------
-- Starter workspace for brand-new guests (called once right after sign-in).
-- SECURITY INVOKER: it runs as the guest, so every insert is still checked by RLS.
-- Idempotent: does nothing if the guest already has data.
-- `today` comes from the browser so sample due dates match the guest's timezone.
-- -----------------------------------------------------------------------------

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

-- -----------------------------------------------------------------------------
-- Realtime: stream task changes so other open tabs update live.
-- Realtime respects the RLS policies above.
-- -----------------------------------------------------------------------------
alter publication supabase_realtime add table public.tasks;
