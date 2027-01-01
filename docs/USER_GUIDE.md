# User guide

## Your board

Stride opens with a sample board, so there's something to try straight away. Change it, delete it or build on it. Nothing needs an account.

In demo mode (the sidebar footer says **Demo board**) your tasks are saved in this browser only, and it works without internet after your first visit. Clearing your browsing data removes them, so [save a backup](#backing-up) of anything you'd miss.

Click the board's name to change it. The name is remembered in this browser only.

## Adding tasks

- **Quick add** at the bottom of a column: type a title and press `Enter`. The box stays open for the next one. `Esc` closes it.

  You can set details as you type. "Fix login #bug @mia !high friday" makes a task called "Fix login" with that label, person, priority and due date:

  | Type | To set |
  | --- | --- |
  | `today`, `tomorrow`, `friday`, `in 3 days`, `next week`, `Jan 5` or `2027-01-05` at the end | Due date |
  | `every day`, `every friday`, `every 2 weeks` or `every month` at the end | Repeat |
  | `#bug` | A label you already have |
  | `@mia` | A person on your board, by first name |
  | `!high`, `!normal` or `!low` | Priority |
  | `~2h`, `~45m` or `~1h30m` | Time needed |

  Quote a full name with spaces or punctuation: `@"Smith, Jane"` or `#"QA; Review"`. Quoted names match exactly; use `""` inside a quoted name for a literal quote.

  What Stride picked up shows under the box before you add the task. Click one to keep it in the title instead. A day in the middle of a title, as in "Prepare Monday report", is left alone. Day and month names are in English.

- **A whole list:** paste it anywhere on the board, or drag the text there. **Add a list of tasks** in **Board options** (the three dots at the bottom of the sidebar) opens the same window. Notes from a meeting or a Markdown list work well:

  ```
  - Book the venue friday
  - Send invitations @ava !high
    - Write the text
    - Check the guest list
  - [x] Pick a date
  ```

  You see what each line becomes before anything is added. Every line can use the shorthand above. Indented lines become the checklist of the task above them, ticked items go to Done, and Markdown headings are left out. You can add up to 100 tasks at a time, and one **Undo** takes them all back. Nothing to paste? Start from a ready-made list, such as **Job search** or **Trip**, and change what you like. **Save as template** keeps a list of your own there, up to eight, in this browser only.

- **A spreadsheet:** paste its cells the same way, or drop a CSV file on the board. The first row needs column names: **Title** (or Task or Name) and at least one of Status, Priority, Due date, Assignees, Labels or Description. Stride names anything it leaves out, and can add new labels and people for you. With mixed month/day and day/month dates, use YYYY-MM-DD for dates that could mean either.

- **A Trello board:** in Trello's board menu, choose **Print, export, and share**, then **Export as JSON**. Drop that file on the board. Lists, dates, labels, people, descriptions and checklists come along. Comments, attachments and archived cards don't.
- **New task**, or the **+** on a column: opens the full form with description, due date, priority, people and labels. If you close it by accident, what you typed is there when you open it again. **Cancel** clears it.

New tasks appear at the top of their column.

If an unfinished task has the same title, Stride says **Already on your board**. You can still add it. In a list, **Leave out** drops every one at once.

- **From another app:** [install Stride](#installing-stride) on Android, then pick it in the share menu of a web page or note. A page becomes a new task with its link. Several lines open the list window. Nothing is added until you say so, and what you share isn't sent anywhere.

## Moving and finishing tasks

- **Mouse:** drag a card to another column or place.
- **Touch:** press and hold a card for a moment, then drag. A quick swipe scrolls instead.
- **To the sidebar:** drop a card on a person or label to add it, or on **Nobody** to unassign it. The card stays in its column.
- **Keyboard:** see [below](#keyboard-shortcuts).
- **One click:** the circle on a card marks it done. Click again to send it back to To Do. A message at the bottom lets you undo either.

**On a phone:** tap a column's name above the board to go there. While you search or filter, the numbers count the matches.

**Fold a column:** click its name to shrink it to a strip, and click the strip to open it. You can still drop cards on it. Search and filters open every column while you use them. This browser remembers it.

**Sort a column:** click the number beside its name, then **Sort by due date**, **priority**, **time needed** or **logged time** (most recorded minutes first, unlogged last). It happens once, so you can still drag cards anywhere after. Undo puts them back.

**Limit a column:** click the number beside its name and type the most tasks it should hold. The number turns red when there are more, but nothing stops you adding them. Clear the box to remove the limit. Limits are remembered in this browser only.

**Done** shows the ten tasks at the top. **Show more** at the bottom of the column opens the rest, and a search always looks through all of them.

**Board in rows** in **Board options** gives each person, priority or label a row. Drag a card to another row, column or both at once. Click a row's name to fold it. Choose **None** beside **Rows** to go back. This browser remembers it.

**Small cards** in **Board options** fits more on screen: labels become colored squares, and descriptions, comments and tickable steps stay inside the task. This browser remembers it.

The circle also shows progress: dashed for To Do, half full for In Progress, three quarters for In Review and a tick for Done.

## Task details

Click a card to open it. Changes save as you go; there's no save button. The browser's Back button closes it. Each task has its own address, so you can bookmark one in this browser.

- **Title and description:** click the text to edit. `Esc` cancels. Web links in a description appear under it, ready to open. Start a line with `-`, `1.`, `#` or `>` for a list, heading or quote, and use `**bold**`, `*italic*`, `` `code` `` or `[name](address)` inside it. Addresses containing login credentials or ambiguous separators stay as text.
- **Checklist:** type an item and press `Enter`, or paste a list of steps (one per line, with optional checkmarks). Use the pencil to edit an item in place, or the arrow to make it a task of its own. Choose **Reorder**, then use the arrows to move steps; hidden completed steps keep their places. Choose **Reorder** again to finish. The card shows how many are done; click that count to tick items without opening the task. **Hide done** keeps finished steps out of the way; **Show done** brings them back in their original order. Pasting lines like `- [ ] Call Sam` into the description turns them into items.
- **Due date:** pick a date, or use Today, Tomorrow or In a week.
- **Time needed:** pick a length, or type one such as `1h 30m`. It shows on the card, and the top of each board column adds up the tasks you see there. Use **Log time** to enter the total time spent, or let [Focus](#focusing-on-one-task) track it. Click the spent time to correct or clear it; it turns red when it's over the estimate. Board and list show logged time even when no estimate is set.
- **Repeat:** choose every day, weekday, week, 2 weeks or month. When you finish the task, a new one appears in To Do with the next date and an unticked checklist. Dates you missed are skipped. **Undo**, or reopening the task before you reload, takes the new one back unless you've changed it.
- **Waiting on:** pick the tasks that must be finished first. The card says Waiting until they're done; click that to see and open them. **Holding up** lists the tasks waiting on this one. **Map** draws the whole chain. A task due before one it waits on says **Due too early**. Open either one to move the dates into order; tasks after them move too if they must.
- **Activity:** all comments and the latest three routine updates, oldest first. Choose **Show earlier updates** to reveal the full history. Links work in comments and checklists too. Deleting a comment can be undone for about six seconds.
- **Duplicate** opens a fresh To do copy with unchecked steps, no due date or repeat schedule. **Delete** gives you about six seconds to undo.

## Changing a task without opening it

Click a due date, a person or the priority bars on the board or list to change them. Long people lists have search, and assigned people stay visible.

Right-click a task in any view, or focus it and press `M`. On the board or list, **Rename** (or `R`) lets you type over its title right there: `Enter` saves, `Esc` cancels. Set its status, priority or due date, pick people and labels, duplicate it or delete it. Long people and label lists have search and keep selected choices visible. On a phone, tap the three dots instead. On the board, choose **Top** or **Bottom** to move an open task to either end of its column, including tasks hidden by filters. **Undo** restores its old place. **Copy task link** saves a bookmark to the task on your board, not access to your board for anyone else. **Copy task summary** copies its status, dates, people, labels, notes and checklist as plain text (not its comments or board links). If the browser blocks copying, choose **Select text** to copy the exact link or summary by hand.

## Catching up

When something is overdue, **Catch up** appears under the board's name. It shows one overdue task at a time, longest overdue first, with its estimated time and any unfinished prerequisites. Pick Today, Tomorrow, In a week, No date, Done or Skip, or press `1` to `6`. **Pick a date** schedules it for any day from today onward. **Back** or `⌘Z` / `Ctrl+Z` takes back the last choice. Search or filter first to go through only some tasks.

## Picking what to do

**What now?** under the board's name asks how much time you have: choose a preset or enter 1–480 minutes with **Custom**. It picks tasks that fit: late ones first, then those due soon, then by priority. Tasks waiting on others are left out; a ready task can move up if it helps unblock more urgent matching work. One with no **Time needed** counts as 25 minutes and shows a `~`. See how much of your chosen time is left in the summary. Use × to swap one out, or **Undo skip** to bring the last one back. Then **Start** to focus on them one after another. Search or filter first to pick from only some tasks.

## Focusing on one task

Press `F` on a task, or choose **Focus** in its menu. It fills the screen with the title, checklist and a timer for 15, 25 or 50 minutes, or the task's own **Time needed** if that's 2 hours or less. To work through several, [select them](#changing-several-tasks-at-once) and choose **Focus**: finishing one, or **Next**, brings up the one after it. Open **Notes** to read the task's description and links without leaving Focus. **Hide done** shows only the remaining checklist steps; **Show done** brings them back. The browser tab shows the time left, and a chime plays when it ends. The speaker button turns that off. In Chrome and Edge on a computer, **Keep timer on top** moves the timer to a small window above your other apps. Close it with `Esc` to look at the board; the timer keeps running. Click the timer on the board to return to the task, even when it is hidden by a filter. The timer survives a refresh in the same tab. Its minutes are added to the task when it pauses, runs out or ends. Dismiss it with ×; finishing or deleting the task also clears it.

## Finding tasks

- **Search** looks for every word in titles, descriptions and checklists, in any order, and marks them. If a word isn't in the title, the task shows the line that has it. Clear it with ×. The line under the board name counts matching tasks across the whole board.
- **Filter from search:** type part of any filter name, such as `mia`, `overdue`, `open steps` or `no time set`, then click the filter that appears, or press `↓` and `Enter`. `@mia`, `#bug`, `!high` and quoted names like `@"Smith, Jane"` followed by a space work too.
- **Stuck:** a task that has sat in In Progress or In Review for a week or more says how long. Moving it starts the count again.
- **Filter** narrows by status, availability (ready, waiting or stuck), checklist, time needed, logged time, due date, priority, label or person, including tasks with no label or assigned person. Choices in the same group widen the results; choices in different groups narrow them. For example, select To Do, In Progress and In Review to focus on unfinished work. Ready shows unfinished tasks with no open dependencies; Waiting shows tasks waiting on others. The Checklist filter finds open steps, all checked, or no checklist, regardless of task status. Logged time finds tasks with or without actual recorded minutes, separately from estimates. Remove a chip or clear the filters to show everything. Long people and label lists have search; checked choices remain visible.
- **Sidebar shortcuts:** click Overdue, Due soon, a teammate, Nobody or a label to filter by it. The numbers are open tasks, red when any is overdue.
- **Jump to** (`⌘K` / `Ctrl+K`) searches task titles, descriptions and checklists, even when a task is hidden by a filter. The best title matches come first. Tasks with the same title and status show the fields that differ.
- **Saved filters:** set your search and filters, open Filter, name the combination in **Saved filters**, and click Save. Choose it later to replace the current search and filters, or find it by name in **Jump to**. You can save up to eight per workspace in this browser. Remove one using its × button. A filter changed in another tab, or missing a person or label, won’t silently replace your current search. Starting over clears these preferences, and backups do not include them.

In list view, **Group by** splits the list the way you want to look at it:

- **Status**, the same as the board's columns
- **Due date:** Overdue, Today, Next 7 days, Later, No due date and Finished
- **Person**, to see who has what and what nobody has picked up. A bar compares how much time each person's open tasks need
- **Priority** or **Label**
- **None**, a single list sorted across every status, including finished tasks

Drag a task to another group to change it: a new status, priority, person or label, or a due date. Next 7 days means in a week. Groups with no tasks appear at the bottom of the screen while you drag. On a phone, press and hold first.

Click a group heading to fold or unfold its tasks. Use the double-arrow button next to **Group by** to fold or unfold every group. When grouped by Status, use the **+** beside a heading to create a task in that status. It opens again when you change the search, filters or grouping. A task with two people or two labels shows in both groups. **Sort by** orders each group by due date, priority, shortest, most time logged, newest, oldest or title A–Z. Tasks without logged time come last. Choose None to apply the sort to the whole list. Both choices are remembered in this browser. The board itself keeps the order you drag cards into.

In Filter, **Today** shows only tasks due today; **Next 7 days** covers tomorrow through seven days from now. **Due soon** means today or in the next two days. These date filters exclude finished tasks.

## Changing several tasks at once

On the board, `Ctrl`-click a card (`⌘`-click on a Mac), or press `X` on it. On a phone, tap its three dots and choose **Select**. Then click or tap the others.

In list view, click **Select**, then tick the tasks you want. Clicking anywhere on a row works. `Shift`-click (or `Shift+Space` using the keyboard) ticks everything in between. Up and down arrows move between visible selection boxes; changing the list order starts a new range. The box at the top left ticks them all. Tick the box beside an open group’s heading to select just that group. Tasks in two groups are always selected together. The bar adds up estimated time for selected unfinished tasks; + means some have no estimate. It can then:

- move them to another status, or set their priority or due date. Under Due date, shift existing dates one day or week earlier or later (undated and finished tasks stay as they are)
- add or remove an individual label or person (the others stay); long lists have search
- **Share** them: copy a link that lets anyone add copies to their own board. It opens no part of yours. The tasks are inside the link, so whoever has it can read them. If your browser blocks copying, use **Select link** to copy it by hand
- delete them

One message covers the whole change, and its **Undo** puts every task back. Only tasks you can see are changed; folded groups are left out unless a task also appears in an open group. Search or filter first to pick a group. **Done** or `Esc` stops selecting.

## Calendar

Calendar view shows the month, with each task on its due date. Search and filters apply here too. Choose **Show on calendar** in a dated task’s menu to jump to it. Switching views keeps your place.

- **Month or Week:** Week shows whole titles, who has each task and every task in a day. The estimated open work appears under the date; + means some tasks still have no estimate. Stride remembers your choice. Click a date in Month view to open that week.
- **People:** a week with a row for each person. A day with more than 8 hours of estimated work turns red. Drag a task to another person, another day or both at once. On a phone, it lists each person's tasks by day. Use **+** on a day to fill in the person and date, or on a person's row to choose any date or leave it undated.
- **Choose a date:** click the calendar heading to jump to another month or year, or enter an exact date and choose **Go**. **Today** jumps straight to the current day.
- **Change a date:** drag a task to another day. A message lets you undo it. Without a mouse, open the task and change its due date there.
- **Add a task:** use the **+** on a day. The due date is filled in for you.
- **Busy days** show the first three tasks. **More** shows the rest.
- **Use your own calendar app:** **Export** saves unfinished tasks from every month as a calendar file (.ics). Open or import it in Apple, Google or Outlook Calendar. It's a copy, so later changes in Stride need a new export. Tasks outside the calendar file are counted, not named in dependencies.
- **Plan tasks without a due date:** drag them from the strip above the days onto a day. Drag a task back to the strip to take its date off. On a phone, tap **without a due date** to list them.
- **Plan for me** gives those tasks a weekday. Pick the most work each person should have in a day. It counts tasks that already have a date, starts with high priority, and puts a task after the ones it waits on. One with no **Time needed** counts as 25 minutes. After noon it starts with the next day. Change **Start on** before choosing the daily hours to plan from a later date. One **Undo** takes all the dates off. Search or filter first to plan only some tasks. Circular waits and tasks with undated prerequisites outside the plan stay undated.

On a phone it's a list of the days that have something due. Tap **Show all days** to plan something on an empty date, including a future month.

## People and labels

Add them with the **+** next to Team or Labels in the sidebar. Hover over one to edit its name and color, or remove it. On a touch screen the buttons are always visible. Removing a person or label takes it off every task but doesn't delete any tasks.

People are names for organizing your own board. Adding one doesn't invite anybody. When a task has many people or labels to choose from, use the search or **more** button; selected chips stay visible.

## Keyboard shortcuts

Press `?` in Stride to see these.

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` | Open the command menu |
| `C` | New task |
| `⌘V` / `Ctrl+V` | Add the tasks you copied |
| `⌘Z` / `Ctrl+Z` | Undo the last change to a task. Press again to go further back. A reload clears the history |
| `/` | Search |
| `V` | Next view: board, list, calendar |
| `S` | Show or hide the sidebar |
| `?` | Show shortcuts |
| `Esc` | Close what's open |
| Arrow keys | Go to another task, in any view |
| `Enter` on a card | Open it |
| `M` on a task | [Change it](#changing-a-task-without-opening-it) without opening it |
| `R` on a task | Rename it in place, in the board or list |
| `X` on a card | [Select it](#changing-several-tasks-at-once) on the board |
| `F` on a task | [Focus on it](#focusing-on-one-task) |
| `Space` on a card | Pick it up, then drop it |
| Arrow keys while holding a card | Left and right change column, up and down change place |
| `1` to `6` in Catch up | Pick what to do with the task |
| `Space` on a task while selecting | Tick or untick it |
| `↑` / `↓` while selecting in a list | Move between visible selection boxes |
| `Shift+Space` while selecting in a list | Tick or untick a range |
| `⌘Enter` / `Ctrl+Enter` | Save a new task or comment |

## Writing a status update

Open **Board options** and choose **Write a status update**, or find it with `⌘K` / `Ctrl+K`. It lists what was finished since the last working day, in the last 7 days, or since a date you pick, and what's in progress, in review, waiting or overdue. Edit the text if you like, then **Copy**. Filter first to cover matching tasks; outside blockers are counted, not named.

## Running a stand-up

Open **Board options** and choose **Stand-up**. It fills the screen with one person at a time: what they finished since the last working day, what they're doing, what's waiting and up to three tasks that come next. **Show more** reveals the rest. Press **Next** or the arrow keys to move on, or pick a face at the top. Tasks without a person come last. Click a task to open it; closing it brings you back. Search or filter first to cover only matching tasks; outside blockers are counted without showing their titles. Recently finished tasks can have a stand-up even without open work.

## Finished by week

Click **done** at the top of the sidebar for a chart of the last eight weeks. Click a bar to list its tasks and recorded finish dates, and a task to open it. If any have logged time, each shows its own time and the list shows the total and how many have a record; it is time on those tasks, not hours worked during that week. If its completion history is missing, it still counts in the chart, but its finish date is marked unknown. Select **CSV** to download just the chosen week’s matching completed tasks, with their recorded finish dates, estimated minutes and total logged minutes. Missing values stay blank; notes are not included. Under the chart, Stride estimates how long your open tasks would take at the pace of the last four full weeks, if nothing new came in. It needs two weeks and three finished tasks to go on. Search or filter first to see one person or label. Deleted tasks aren't counted.

## Task map

When a task waits on another, **Board options** has a **Task map**. Tasks on the left can start now unless marked **Loop**, meaning they wait on each other. Each line leads to one that waits. **Holds up 3** means three tasks can't start until it's done, now or further along. Choose **List** to see direct waits without scrolling sideways. Click a task to open it.

## Exporting tasks

Open **Board options** (the three dots at the bottom of the sidebar), then **Export tasks (CSV)**. Search and filter first to narrow the export. Each matching task appears once, even if it is grouped under several people or labels. The file includes titles, status, priority, due dates, people, labels, descriptions (including checklist text), comment counts, and separate estimated and logged minutes. Missing time stays blank. It works on both demo and guest boards, regardless of view. Dependencies outside the file are counted without names. The file is for spreadsheets and reports, not for restoring your board. In List view, choose **Select**, tick tasks, then **Export CSV** to download only that selection.

## Printing

Choose **Print tasks** in Board options, or press `⌘P` / `Ctrl+P`, for a list with boxes to tick, people, dates and checklists. Search or filter first to print only some tasks. Finished tasks are left off unless you filter by Done.

## Installing Stride

In Chrome or Edge, choose **Install Stride** in Board options. It opens in its own window with the same board. On Android and Windows, hold or right-click its icon for **New task**.

On the installed demo, share a link or note from Android apps into Stride and review it before adding tasks. Existing drafts stay separate.

In Safari on an iPhone, use **Share**, then **Add to Home Screen**. That copy keeps its own board, so bring yours over with [a backup](#backing-up).

## Backing up

On a demo board, open **Board options** (the three dots at the bottom of the sidebar):

- **Save a backup** downloads the whole board as a file.
- **Restore a backup** replaces the current board with a saved one, in this browser or another. It asks first, and **Undo** brings the old board back until you change something. A damaged file is refused and nothing changes. A successful restore finishes pending deletes on the old board and clears its task Undo history and focus timer.

The board's name isn't part of the backup.

If Stride says **This browser isn’t saving your changes**, the browser is out of space or blocks storage. Save a backup before you close the tab.

## Starting over

**Start over** in Board options replaces your board with a fresh sample. Old task Undo history and the focus timer are cleared. On a demo board, **Undo** or `⌘Z` / `Ctrl+Z` brings yours back until you change something or reload.
