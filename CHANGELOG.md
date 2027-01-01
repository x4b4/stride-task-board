# Changelog

## 2.1.0 (December 2026)

### Improved

- Export the selected week of completed tasks as CSV, with recorded finish dates, estimated minutes and lifetime logged minutes. Unknown dates and missing times stay blank.

- Sort a board column by most time logged, with unlogged tasks last and one Undo.

- Filter by whether a task has actual logged time, independently of its time estimate. The choice works in saved filters and reports.

- CSV reports include estimated and logged minutes as separate numeric columns, with blanks for missing values. Shared task links are unchanged.

- Finished by week shows each task’s recorded time next to its title, without treating an estimate as logged time.

- Selected tasks show their total logged time separately from estimates, including completed tasks.

- Sort list tasks by most time logged, with unlogged tasks last.

- Finished by week shows the total logged time on the selected completed tasks, with the number that have time recorded.

- Log time spent directly in task details, even without using Focus.

- Deleting a comment can be undone.

- What now? shows how much of your chosen time is left after the suggested tasks.

### Fixed

- Board and list show logged time even when a task has no time estimate.

- Posting a comment no longer clears text typed while it is saving. Closing and reopening the task keeps the pending post and prevents duplicates.

- Releasing a cancelled drag on the board, rows or calendar no longer opens the task.

- Releasing a list row after cancelling a drag no longer opens the task.

- Cards are tidier. Near dates leave out the year, even across New Year, and phone cards lose the gap under short titles.

- Selecting another week in Finished by week starts at the first completed task instead of keeping the previous list’s scroll position.

- The phone calendar by person marks today and jumps to the first matching task day when you select Today.

- Reselecting the same status update period keeps your edited report.

- Escape and Tab work as soon as a task or dialog opens, even when pressing a key immediately.

- Saving or removing a saved filter in an older open tab no longer overwrites newer saved filters. A failed save keeps the name so you can try again.

- Changing several tasks right after Undo, or twice in a row, no longer works from their old dates, labels or people.

- Closing a task and immediately reloading no longer reopens it, even if the browser reloads an old address after Back has finished. Back, Forward and open-task links still work.

- Searching and sharing tasks no longer drops dependency-like lines inside fenced code examples. Actual dependency IDs still stay private.

- Task menus open where they fit and scroll on short screens instead of hiding options below the drawer.

- Spreadsheet exports, shared task links and Trello imports preserve people and label names that contain commas, semicolons, pipes or quotes.

- Undoing a checklist step moved into its own task keeps the task if the original checklist can no longer be restored. A failed save never removes the only copy.

- Mixed spreadsheet date formats keep each unambiguous date and flag dates that could mean two different days. Retrying only failed rows keeps the original date interpretation.

- CSV and calendar exports reflect the latest change, even if opened immediately after Undo. The chosen tasks and filters still limit the file.

- Restoring a backup or starting over no longer lets a delayed delete, old Undo or focus timer change the replacement board.

- CSV and calendar exports count prerequisites outside the file instead of exposing their titles. Included task titles and notes stay readable.

- Undoing a reset or backup restore no longer replaces newer board settings or a board saved in another tab.

- Moving task dates into order respects other dated prerequisites too, so the moved tasks don't get a new impossible schedule.

- Task priorities and date fields fit narrow phones without scrolling sideways.

- Duplicate-title warnings keep distinct names such as C# and C++ separate, and failed list entries stay visible for retry without a success message covering the button.

- Calendar planning leaves circular waits and tasks with undated prerequisites outside the plan undated, and counts them separately.

- **New task** is no longer cut off on tablets and small windows. On phones, **What now?** stays on the summary line. **Board options** is sorted into groups and scrolls on short screens.

- Copied status updates count blockers outside the filter without naming unselected tasks.

- When the browser is out of space or blocks storage, the demo board keeps your changes on screen, says they aren't being saved and offers a backup. Before, they could vanish without a word.

- Filtered stand-ups keep outside blocker titles off screen, count them honestly, and can include recently finished tasks even with no open work.

- A shared webpage stays one task when its title and link arrive on separate lines. Long shared notes keep their source link.

- Shared tasks open with fresh fields, wait for any open dialog and leave existing drafts alone. Only the demo advertises the Android share target.

- Saving, removing or undoing a list template from an old tab no longer overwrites a newer saved list.

- Dropping a file imports its contents instead of a companion file path. Pasting spreadsheet cells still uses the text.

- Task maps mark circular waits and count every other task held up by them.

- Copy a task link or summary by hand if the browser blocks automatic copying.

- Pasted tasks added to Done keep their full repeat words without picking up an unintended date. Keeping an alternating-weekday repeat in a title also keeps the weekday.

- Code examples in notes stay as written, instead of turning into checklist steps or changing task fields.

### Added

- Finished by week shows the recorded finish date beside each task and keeps long titles readable. Missing dates are marked unknown.

- Catch up shows the estimated time and number of unfinished prerequisites before you reschedule an overdue task.

- Choose a future starting date when planning undated work on the calendar.

- Enter an exact date in the calendar heading’s chooser to jump directly to its month or week.

- Search long people and label menus when changing several selected tasks together.

- Focus shows checklist progress and lets you hide completed steps until you need them again.

- Stand-up keeps the current person visible in the team row as you move through a long meeting.

- Start a task from any person's heading in the phone calendar, even on a day with no tasks.

- Switch the task map to a compact list to see direct waits and open tasks without scrolling sideways.

- Right-click or tap a task’s menu to search long people and label lists without scrolling through every choice.

- Pick the start date for a status update, so you can report from the last meeting or the start of a project.

- Undo a skipped task in What now? without losing the rest of the plan. Keyboard focus follows the updated suggestions.

- Pick an exact due date while catching up on overdue tasks.

- Enter your exact available minutes in What now? instead of rounding to a preset.

- Jump to distinguishes tasks with the same name and status by their differing dates, people, labels or priority.

- Find people by name when changing a task’s assignees directly on a large board.

- Filter menus keep long people and label lists searchable, with checked choices still visible.

- Task forms keep long people and label lists compact, with search and a way to show all choices. Selected chips always stay visible.

- Open a saved filter directly from Jump to.

- Expand the rest of a person’s upcoming tasks in Stand-up without leaving the meeting.

- Choose Checklist and Time needed filters from the search box, just like other filters.

- Click a due date, a person or the priority bars on the board or list to change them. Click **Waiting** or **Due too early** to see what a task waits on, and open it.

- Search filters accept quoted people and label names, just like Quick add.

- Quick add and pasted lists accept quoted people and labels, such as `@"Smith, Jane"` or `#"QA; Review"`, without guessing a different name.

- On a phone, a row above the board shows how many tasks each column has. Tap one to go there.

- Quick add and pasted lists accept an exact date such as `2027-01-05`, without moving overdue dates to another year.

- Add tasks directly to a person's day from Calendar on a phone. Empty people can start an undated task. Calendar additions keep an unrelated draft separate.

- **People** in Calendar shows a week with a row for each person. Days over 8 hours turn red. Drag a task to someone else, another day or both.

- **Start over** and **Restore a backup** can be undone.

- **Due too early** marks a task due before one it waits on. Open it to move the dates into order.

- Stride says when a task you're adding is on the board already. When adding a list, you can leave those out.

- **What now?** brings ready prerequisites forward when they help unblock more urgent matching tasks.

- **Keep timer on top** in Focus moves the timer to a small window above your other apps. Chrome and Edge on a computer.

- **Stand-up** goes round the team one person at a time: what's done, under way, waiting and next. Find it in Board options.

- **Board in rows** splits the board by person, priority or label. Drag a card to another row to change that too. Find it in Board options.

- Install Stride from **Board options**. On Android, you can then share a page or note to it from other apps.

- Rename a task right on the board or list: press `R`, or choose **Rename** in its menu.

- Save a list as a template, and start from it next time.

- Drag a task to another group in List view to change its status, date, person, priority or label.

- Filter from the search box: type a name, label or word such as “overdue” and choose the filter, or type `@mia`, `#bug` or `!high`.

- **Task map** shows which tasks wait on which. Open it from Board options, or **Map** in a task.

- Paste a list, a spreadsheet or a shared Stride link anywhere on the board, or drop a file or some text on it.

- **Plan for me** in the calendar finds a day for every task without a due date.

- **Finished by week** estimates how long your open tasks would take at your recent pace.

- Sort a board column by due date, priority or time needed: click the number beside its name.

- Type how often a task repeats in quick add, such as “Water plants every friday” or “Pay rent every month”. It works in pasted lists too.

- If the browser blocks copying a shared task link, you can select and copy it by hand.

- List view adds up the time each group's open tasks need. Group by **Person** to see who has the most to do.

- Task descriptions show headings, lists, quotes, code, **bold** and named links, including those from Trello.

- Demo boards open and save without internet. Before, changes made offline were lost if you closed the tab.

- A soft chime when the focus timer ends, even from another tab. The speaker button turns it off.

- Select tasks and choose **Share** to copy a link. Whoever opens it can add them to their own board.

- Bring a board from Trello: open its JSON export in **Add a list of tasks**. New labels and people can be added in one click, from a spreadsheet too.

- Click a board column's name to fold it into a narrow strip, and give the others more room.

- Focus adds up the time you spend on each task. See it beside **Time needed**, such as `40m / 1h 30m` on a card.

- **What now?** beside the board's task count picks the most pressing tasks that fit the time you have, then starts Focus on them.

- Select several tasks and choose **Focus** to work through them one after another. The timer starts at each task's **Time needed**, up to 2 hours.

- See the estimated unfinished work in the board or list selection bar; a + means some tasks have no estimate.

- Got 30 minutes? **Filter** can show only tasks that fit, under **Time needed**. List view can sort by **Shortest first**.

- Week view shows the estimated open work per day; a + means some tasks have no estimate.

- Say how long a task takes, with **Time needed** or `~2h` in quick add. Each column adds up its tasks.

- In list selection, use arrow keys to move and Shift+Space to tick a range of tasks.

- **Small cards** in Board options fits more tasks on the board.

- Open task notes and their links without leaving Focus.

- Search marks the words it found. If they're in a task's notes or checklist, the card shows that line.

- Quickly reschedule an already-dated task directly from its details.

- Select several cards on the board: `Ctrl`-click them, press `X`, or choose **Select** in a card's menu. Then change them all at once.

- **Print tasks** in Board options, or `Ctrl P`, puts your open tasks on paper as a list to tick off.

- Turn a checklist step into its own task with the arrow beside it. It keeps the people, labels and priority.

- Misleading web addresses and addresses containing login credentials remain plain text instead of becoming links.

- Open web links in a task's description and checklist with one click.

- Select a date in Month view to open its week directly.

- **Week** in the calendar shows seven days with whole titles and who has each task. Drag between days as in the month.
- Week view on phones shows who has each task, just like the desktop week.

- Plan undated tasks in the calendar: drag one from the strip above the month onto a day, or drag a task back to take its date off.

- **Catch up** beside the board's task count goes through overdue tasks one at a time. Give each a new date or finish it with one key.

- Jump and scroll straight to today's date in the calendar, even when already viewing this month.

- Fold or unfold every list section at once without selecting hidden tasks.

- Add tasks directly to a status group in List view with its plus button.

- Shift selected open due dates one day or one week earlier or later, without losing the spacing between tasks.

- Filter tasks by open checklist steps, all steps checked, or no checklist.

- Move an open task straight to the top or bottom of its board column from its menu.

- Select all visible tasks in a list group with the checkbox beside its heading.

- Paste multiple lines into the checklist field to add separate steps with their checkmarks.

- Reorder checklist steps with the up/down arrows, without losing their completion state.

- Filter tasks by **No label** or **Nobody** even if the board has no labels or people.

- Choose **Group by: None** to sort all tasks in a single list across statuses.

- Click the calendar month to choose another month or year.

- Tick checklist steps right on a card: click its count, such as **1/3**.

- **Stuck 9 days** on a card means it has sat in In Progress or In Review for a week or more. **Filter** can show just those.

- **Show on calendar** in a dated task’s menu jumps to it, even in a busy day. Switching views keeps the calendar month.

- Drag a card onto a person or label in the sidebar to add it.

- A focus timer survives a refresh in the same browser tab.

- The board's Done column shows the ten tasks at the top. **Show more** opens the rest.

- Return to an active focus timer from the board, even when its task is hidden by search.

- **Focus** fills the screen with one task, its checklist and a timer. Press `F` on a task.

- **Copy task summary** copies a task’s details and checklist as text to paste into a message.

- Hide completed checklist items to focus on what is left; show them again or keep adding steps.

- **Finished by week** charts your last eight weeks. Click **done** at the top of the sidebar, then a bar to see its tasks.

- **Copy task link** in a task’s menu copies a bookmark that opens it on your own board.

- **Write a status update** in Board options turns the board into a short text to paste in a chat or email: what's done, under way, waiting and overdue.

- Add or remove people and labels on selected tasks, without changing the others. Undo the whole change in one click.

- Put your due dates in Apple, Google or Outlook Calendar with **Export** in Calendar view.

- Export just the tasks you select in List view to a CSV spreadsheet.

- Add tasks from a spreadsheet: paste the cells or open a CSV file in **Add a list of tasks**. Reads exports from Stride and other task apps.

- Filter tasks due today or in the next seven days, in any view.

- Sort the list by title A–Z or oldest tasks first.

- See how many tasks match the current search and filters in the board title.

- Move between tasks with the arrow keys. Closing a task keeps your place.
- Search tasks by words in any order, across titles and notes, and clear with one tap.
- Press `Ctrl Z` to undo the last change, even a drag. Press it again to go further back.
- Filter for work that's ready or waiting on another task.
- Hide the sidebar with its button or `S`, for more room.
- Tap the three dots to change a task on a phone.
- Right-click a task, or press `M`, to change it without opening it.
- The sidebar counts open tasks for each person and label, in red when any is overdue. Nobody shows tasks that still need someone.
- Make a task wait on another. It's marked Waiting until the other one is done, and finishing that one says what's ready to start.
- Find tasks to wait on by words in any order, including notes and checklist steps.
- Edit checklist wording without removing the item or losing its checkmark.

- The browser's Back button closes an open task, and a reload keeps it open.
- Start from a ready-made list: a job search, event, trip or software release.
- Repeating tasks: every day, weekday, week, 2 weeks or month. Finishing one adds the next.
- Jump to finds tasks by description or checklist text, with the strongest title matches first.

- Fold or unfold list sections by clicking their headings; hidden tasks are not included in bulk selection.

- Set a limit on a column by clicking its count. The count turns red when the column holds too many tasks.
- Save named searches and filters for repeated workflows; reuse them from the Filter menu in any view.
- Paste a list into quick add to turn every line into a task. You see each one first, with its date, label, person and priority, and indented lines become a checklist. It's also in Board options and the command menu.
- Export tasks matching the current search and filters to a CSV spreadsheet from Board options.
- Group the list view by due date, person, priority or label, not just status. Due date shows what's overdue, due today and coming up in the next 7 days.
- On a phone, show all calendar days to plan tasks on empty days as well as busy ones.

- Select several tasks in list view to move, reprioritize, reschedule, label, assign or delete them together, with one undo.
- Quick add understands dates, labels, people and priority: “Fix login #bug @mia !high friday”. It shows what it picked up before you add the task.
- Calendar view: see the month by due date, drag a task to another day, or add one to a day. On phones it lists the days that have something due.
- Filter by task status in both board and list view, so you can focus on unfinished work or review completed tasks.
- Rename the board, people and labels, and change people's and labels' colors.
- Save a demo board to a file and restore it later.
- Sort the list view by due date, priority or newest.
- Links in comments can be clicked.
- Browser tests, including accessibility checks, run on every pull request.

### Changed

- All four columns fit on a laptop screen without scrolling.
- Duplicate opens a fresh To do copy with unchecked steps, no old due date and no repeat schedule.
- Task details show only the latest three routine updates by default, without hiding comments; earlier activity is one tap away.
- Updated the Stride logo to a clean checklist and blue check, including the app and installed icons.

- Closing a new task or an unposted comment by accident keeps what you typed until you reload.
- Keyboard shortcuts and Start over moved into a Board options menu.

### Fixed

- Damaged task-sharing links show a message and leave the board open.

- Closing **Catch up** puts the keyboard back where it was.

- In a focus queue on a phone, scroll task controls above a completion message without losing Undo.

- Pressing Escape while editing a task title or description now discards the draft instead of saving it.

- The small text in messages was too dark to read in dark mode.
- The New task and Filter buttons' accessible names now match their visible text, for people using voice control.
- The `Ctrl` key hints shown on Windows and Linux were too faint.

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
