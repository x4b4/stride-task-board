# Changelog

## 2.0.0 (December 2026)

### Added

- Demo mode: Stride runs with no backend and saves to the browser. It's also offered when the database can't be reached.
- New logo, colors and typography.
- List view, command menu (`⌘K` / `Ctrl+K`) and a shortcuts guide (`?`).
- Checklists inside tasks, with progress on the card.
- One-click complete, duplicate, and undo for completing and deleting.
- Filters for overdue, due soon, no due date and nobody assigned.
- Today, Tomorrow and In a week buttons for due dates.
- Unit tests and continuous integration.
- Guides for users, contributors and deployment.

### Changed

- Removing a person or label, and starting over, now ask first.
- Quick add opens at the top of the column, where new tasks land.
- Cards leave out normal priority and empty rows, so more fit on screen.
- Fonts are served with the app instead of from Google.
- The Supabase SDK loads only when it's used.

### Fixed

- Moving a card with the arrow keys could do nothing or jump to the wrong column.
- If one of several quick changes failed to save, it could be missed without a message.
- Saving several changes quickly could make a card flicker back.
- Swiping on a phone could start dragging a card.
- Tab could leave an open dialog.
- Secondary text was too faint to meet contrast guidelines.
- Remove buttons couldn't be seen on touch screens.

## 1.0.0 (November 2026)

- First version: Kanban board with Supabase guest workspaces, drag and drop, comments, labels, assignees and an activity log.
