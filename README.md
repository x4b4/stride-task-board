# Stride — Kanban Task Board

A polished, Linear-inspired Kanban board built with **React + TypeScript + Vite**, backed by **Supabase** (Postgres, anonymous auth, Row Level Security, Realtime).

Every visitor automatically gets a private guest workspace — no sign-up — and can only ever see their own data.

## Features

**Core**
- Four columns — To Do, In Progress, In Review, Done — with smooth drag-and-drop between and within columns (mouse, touch and keyboard)
- Create tasks with title, description, priority, due date, assignees and labels (modal, or inline "Add task" per column)
- Optimistic updates: drops land instantly, failures roll back with a toast
- Skeleton loading, error screens with retry, and empty states for every column
- Anonymous guest sessions created on first launch, isolated by RLS
- Responsive: snap-scrolling columns and a slide-over sidebar on mobile; light and dark themes

**Advanced**
- **Team members & assignees** — create teammates (name + colour), assign several per task, avatars on cards
- **Comments** — threaded into the task detail drawer, stored in a `comments` table
- **Activity log** — database triggers record status, priority, due date, title, description, assignment and label changes ("moved from To Do → In Progress · 2 hours ago")
- **Labels** — custom coloured labels, multiple per task, filter by clicking a label in the sidebar
- **Due date indicators** — overdue (red), due today / within 2 days (amber), completed (struck through)
- **Search & filters** — search titles and descriptions; filter by priority, label and assignee
- **Board summary** — total, completed (with progress bar), due soon, overdue
- **Realtime** — changes from another tab sync live via Supabase Realtime
- **Keyboard shortcuts** — `C` new task, `/` search, `Enter` open card, `Space` pick up/drop a card, arrow keys to move, `Esc` close, `⌘/Ctrl+Enter` submit

## Tech stack

| Concern | Choice |
| --- | --- |
| UI | React 19, TypeScript, Tailwind CSS v4 |
| Drag & drop | @dnd-kit (core + sortable) |
| Server state | TanStack Query (caching, optimistic updates, retries) |
| Backend | Supabase: Postgres, Auth (anonymous), RLS, Realtime |
| Hosting | Vercel |

## Running locally

**Prerequisites:** Node 20+ and a free Supabase project.

1. **Create the database.** In the Supabase dashboard open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it. (`schema.sql` is the complete, current schema; `supabase/migrations/` only holds incremental fixes for databases created from an earlier version.)
2. **Enable guest sign-in.** **Authentication → Sign In / Providers → Anonymous Sign-ins → Enable.**
3. **Configure env vars.**
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Project Settings → API**. Use the public **anon / publishable** key — never the `service_role` key.
4. **Install and run.**
   ```bash
   npm install
   npm run dev
   ```
   Open http://localhost:5173. To see data isolation, open a second browser (or a private window) — it becomes a different guest with its own board.

### Deploying to Vercel

Import the GitHub repo in Vercel (framework preset: **Vite**), add the two `VITE_SUPABASE_*` environment variables, and deploy. No other configuration is needed.

## Project structure

```
supabase/schema.sql          Tables, RLS policies, activity triggers, starter-data RPC
src/
  lib/                       Supabase client, typed API layer, types, constants, date + filter helpers
  hooks/                     Guest session bootstrap, React Query hooks (optimistic mutations, realtime), theme
  components/
    board/                   Board (DnD context + collision logic), Column, TaskCard
    task/                    Create modal, detail drawer (fields, activity, comments)
    layout/                  Sidebar (stats, team, labels), Toolbar (search, filters), loading/error states
    ui/                      Button, Avatar, Badges, Modal/Drawer, Popover
```

## Security notes

- RLS is enabled on every table. Each row carries a `user_id` that defaults to `auth.uid()`; policies only allow the owner to read or write it.
- Join tables (`task_assignees`, `task_labels`) and `comments` additionally check that the linked task, member or label belongs to the caller, so IDs from another workspace can't be attached.
- `task_activity` is written only by `SECURITY DEFINER` triggers. Clients have no insert/update/delete privileges on it, so history can't be forged or edited.
- The `anon` role has no table privileges; anonymous sign-in yields the `authenticated` role.
- Only the public anon key is shipped to the browser. `.env` is git-ignored.
