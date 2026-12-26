# Architecture

Stride is a single-page React app. There is no server of its own: data goes either to Supabase or to the browser.

```mermaid
flowchart TD
  UI[Components] --> Hooks["hooks/queries.ts<br>TanStack Query: cache, optimistic updates, undo"]
  Hooks --> API["lib/api.ts<br>Backend interface"]
  API -->|Supabase configured| Supa["lib/supabaseApi.ts"] --> PG[("Postgres<br>RLS + triggers")]
  API -->|otherwise, or ?demo| Demo["lib/demoApi.ts"] --> LS[(localStorage)]
```

## Where things are

```
src/
  App.tsx              Workspace: which view, dialog and filters are active; global shortcuts
  hooks/
    queries.ts         Every read and write the UI makes
    useBringIn         Text and files pasted or dropped on the board
    useFloatingWindow  A small window on top of other apps, for the focus timer
    useFocusClock      The focus timer's time left
    useGuestSession    Starts the guest session and exposes its state
    useOpenTask        Which task is open, kept in the address
    useTheme           Light and dark
  lib/
    api.ts             The Backend interface, and which implementation to load
    demoApi.ts         localStorage implementation and the sample board
    supabaseApi.ts     Supabase implementation
    activityFeed, boardRows, bulk, calendar, checklist, chime, columnLimits, commandSearch, dateOrder, dates, duration, estimate, filters, finishedWeeks, focusTimer, foldedColumns, group, linkify, listFile, markdown, newTaskLink, nextTask, openCounts, paper, peopleWeek, position, quickAdd, repeat, saving, searchFilters, shareLink, sort, standup, statusUpdate, stuck, taskIcs, taskLink, taskList, taskSearch, taskTable, trello, undo, waiting    Pure helpers, covered by tests
  components/
    board/             Board (drag and drop), RowBoard, Column, TaskCard, ListView, SelectionBar, CalendarView, PeopleWeek
    task/              Create form, list of tasks, details panel, focus screen, checklist, field pickers
    layout/            Sidebar, Toolbar, CommandMenu, PaperBoard, ShortcutsDialog, loading and error screens
    ui/                Buttons, badges, avatars, dialogs, popover, logo
  sw.js                Opens demo boards offline and takes what other apps share. vite.config.ts fills in the file names
supabase/              Database schema and migrations
tests/                 Unit tests
  e2e/                 Browser tests, run against the built demo
```

## Decisions worth knowing

**One interface, two backends.** Components never know which one is running. Each is a dynamic import, so demo visitors don't download the Supabase SDK (about 58 kB gzipped). A feature that touches data has to be added to both.

**The demo copies the database's behavior.** Postgres triggers write the activity log and foreign keys clean up after deletes. `demoApi.ts` does the same in code, so the UI needs no special cases.

**Optimistic updates.** `useUpdateTask` changes the cache first and saves second, so a dropped card never flickers. If the save fails, only the fields it touched are put back, and a message explains why. The board refetches once the last save in flight finishes.

**Fractional ordering.** Each task has a `position`. Dropping one between two others gives it the midpoint, so a move writes a single row. See `lib/position.ts`.

**Delete waits for undo.** The task leaves the screen at once, but the real delete runs about six seconds later. Its comments and history can't be recreated, so nothing is removed until the undo window closes.

**Checklists are Markdown.** They're stored in the description as `- [ ] item`. That needed no migration, and the text stays readable anywhere. The trade-off is that they share its 5,000 character limit.

**Repeats are a line of text too.** A repeating task has `Repeats every week` in its description, for the same reason. `useUpdateTask` sees every way a task can be finished, so that's where the next one is added.

**So are an estimate** (`Takes 1h 30m`), **time spent** (`Spent 25m`) **and waiting on another task** (`Waiting on #<id>`). Search leaves the ids out and the CSV export shows titles.

**Drag and drop.** While dragging, `Board` renders from a local copy of the columns. Collision detection picks the column first and then the closest card inside it, which stops cards flickering between two columns. Keyboard moves use a custom coordinate function, because dnd-kit's default can jump to an unexpected column.

**Theming.** Components use semantic names such as `surface` and `ink-2`. Light and dark each define those once in `index.css`.
