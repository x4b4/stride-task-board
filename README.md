<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/stride-logo-dark.svg">
    <img src="docs/brand/stride-logo.svg" alt="Stride" width="260">
  </picture>
</p>

<p align="center">A task board that's quick to use with a mouse, a finger or just the keyboard.<br>No account needed. Works offline.</p>

<p align="center">
  <a href="https://x4b4.github.io/stride/"><b>Try the live demo</b></a> ·
  <a href="docs/USER_GUIDE.md">User guide</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="CHANGELOG.md">What's new</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.png">
  <img src="docs/images/board.png" alt="The Stride board: four columns of tasks, with progress, team and labels in the sidebar">
</picture>

## What it does

- **Move work along.** Drag tasks between To Do, In Progress, In Review and Done, or click a task's circle to finish it. Set a limit on a column to avoid starting too much.
- **Add things fast.** Quick-add several tasks in a row, or press `C` for the full form. Bring a board over from Trello or a spreadsheet.
- **Break work down.** Every task can have a checklist, a due date, a priority, labels, people and comments, and can wait on another task.
- **Find anything.** Press `⌘K` / `Ctrl+K` to jump to a task or run an action. Filter by status, due date, priority, label or person.
- **See it your way.** Switch between board, list and calendar, light and dark. Split the board into rows by person, priority or label, and see each person's week.
- **Undo mistakes.** `Ctrl Z` takes back any change to a task, one step at a time.
- **Run a stand-up.** Go round the team one person at a time: done, doing, waiting and next.
- **Hand tasks over.** Copy a link, and whoever opens it can add them to their own board.
- **See what happened.** Each task keeps a history of its changes.

| Task details | List view | On a phone |
| --- | --- | --- |
| <img src="docs/images/task.png" alt="A task open in the side panel, with its checklist and details" width="380"> | <img src="docs/images/list.png" alt="The same tasks as a list grouped by status" width="380"> | <img src="docs/images/phone.png" alt="Stride on a phone" width="130"> |

## Run it yourself

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
git clone https://github.com/x4b4/stride-task-board.git
cd stride-task-board
npm install
npm run dev
```

Open http://localhost:5173. That's it: without any configuration Stride runs in **demo mode** and saves to your browser.

To store boards in a real database, with a private workspace for each visitor, follow [Deployment](docs/DEPLOYMENT.md). It takes about ten minutes.

### Two modes

| | Demo mode | Supabase mode |
| --- | --- | --- |
| Setup | None | Two environment variables |
| Data lives in | This browser's `localStorage` | Postgres |
| Visitors | One board per browser | A private guest workspace each |
| Live sync | Between tabs | Between tabs, through Supabase Realtime |

Add `?demo` to the address of any deployment to open demo mode. If the database can't be reached, the error screen offers it too.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests |
| `npm run test:e2e` | Run the browser tests (needs Chrome) |
| `npm run lint` | Check the code with oxlint |
| `npm run build` | Type-check and build into `dist/` |
| `npm run check` | Lint, unit test and build. CI runs this and the browser tests |

## Built with

React 19, TypeScript, Tailwind CSS 4, [dnd-kit](https://dndkit.com), TanStack Query, Supabase, Vite, Vitest and Playwright.

## Documentation

| Read this | To |
| --- | --- |
| [User guide](docs/USER_GUIDE.md) | Learn every feature and shortcut |
| [Architecture](docs/ARCHITECTURE.md) | Understand how the code fits together |
| [Database](docs/DATABASE.md) | See the tables, security rules and triggers |
| [Deployment](docs/DEPLOYMENT.md) | Connect Supabase and put it online |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Fix common problems |
| [Accessibility](docs/ACCESSIBILITY.md) | See what's supported and how it's checked |
| [Brand](docs/BRAND.md) | Use the logo, colors and type |
| [Contributing](CONTRIBUTING.md) | Make a change |
| [Security](SECURITY.md) | Report a vulnerability |
