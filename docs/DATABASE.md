# Database

The full schema is [`supabase/schema.sql`](../supabase/schema.sql). It applies to Supabase mode only.

```mermaid
erDiagram
  tasks ||--o{ task_assignees : has
  team_members ||--o{ task_assignees : "assigned in"
  tasks ||--o{ task_labels : has
  labels ||--o{ task_labels : "used in"
  tasks ||--o{ comments : has
  tasks ||--o{ task_activity : logs
  tasks {
    uuid id PK
    uuid user_id
    text title "1 to 200 characters"
    text description "up to 5000, may hold a checklist"
    text status "todo, in_progress, in_review, done"
    text priority "low, normal, high"
    date due_date
    float position "order within a column"
  }
```

Every table also has a `user_id` that defaults to `auth.uid()`, and deleting a row deletes what depends on it.

## Who can see what

Row Level Security is on for every table.

- You can only read and change rows whose `user_id` is yours.
- Links and comments also check that the task, person or label on the other end is yours. Knowing an ID from someone else's board gets you nothing.
- `task_activity` is read-only to the app. Only database triggers write to it, so history can't be faked or edited.
- The `anon` role has no access to any table. Signing in anonymously gives a visitor the `authenticated` role.

## Triggers and functions

| Name | Does |
| --- | --- |
| `touch_updated_at` | Keeps `updated_at` current |
| `log_task_changes`, `log_assignee_changes`, `log_label_changes` | Write the activity log |
| `seed_workspace(today)` | Fills a new guest's board once. Takes the browser's date so sample due dates suit their time zone |

## Changing the schema

1. Add a numbered file to `supabase/migrations/` for databases that already exist.
2. Make the same change in `schema.sql`, which should always describe a new database in full.
3. Update `src/lib/types.ts` and both backends.

`002_hardening.sql` is only for databases created before it was added. A new database needs just `schema.sql`.
