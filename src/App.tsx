import { format, parseISO } from 'date-fns'
import { Bookmark, CalendarClock, ChartColumn, ClipboardList, Keyboard, ListPlus, ListX, Moon, PanelLeft, Plus, Printer, Rows3, Sun, TableRowsSplit, Timer, Undo2, Users, Workflow } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Board, type Carried } from './components/board/Board'
import { CalendarView } from './components/board/CalendarView'
import { ListView } from './components/board/ListView'
import { RowBoard } from './components/board/RowBoard'
import { CommandMenu, type Command } from './components/layout/CommandMenu'
import { ShortcutsDialog } from './components/layout/ShortcutsDialog'
import { BoardSkeleton, ErrorState, SplashScreen } from './components/layout/States'
import { CatchUpDialog } from './components/layout/CatchUpDialog'
import { FinishedDialog } from './components/layout/FinishedDialog'
import { PaperBoard } from './components/layout/PaperBoard'
import { TaskMapDialog } from './components/layout/TaskMapDialog'
import { WhatNowDialog } from './components/layout/WhatNowDialog'
import { StandupView } from './components/layout/StandupView'
import { StatusUpdateDialog } from './components/layout/StatusUpdateDialog'
import { Sidebar } from './components/layout/Sidebar'
import { UnsavedNotice } from './components/layout/UnsavedNotice'
import { Toolbar, type SearchHandle } from './components/layout/Toolbar'
import { AddListModal } from './components/task/AddListModal'
import { CreateTaskModal } from './components/task/CreateTaskModal'
import { FloatingTimer } from './components/task/FloatingTimer'
import { FocusResume, FocusView } from './components/task/FocusView'
import { TaskDetailDrawer } from './components/task/TaskDetailDrawer'
import { TaskMenu } from './components/task/TaskMenu'
import { Button } from './components/ui/Button'
import { canUndo, undoLast, useAddSpent, useBulkUpdate, useCreateTask, useDropOn, useExportSnapshot, useLabels, useMembers, useMoveToGroup, useRealtimeTasks, useReschedule, useSetStatus, useTasks, useStuck, useToggleDone, useUpdateTask } from './hooks/queries'
import { useBringIn } from './hooks/useBringIn'
import { useFloatingWindow } from './hooks/useFloatingWindow'
import { useOpenTask } from './hooks/useOpenTask'
import { useGuestSession } from './hooks/useGuestSession'
import { SearchWords } from './hooks/useSearchWords'
import { RenamingTask } from './hooks/useRenaming'
import { useTheme } from './hooks/useTheme'
import { formatDue, todayISO } from './lib/dates'
import { currentFinishedReport, finishedReportCsv, type FinishedEntry } from './lib/finishedWeeks'
import { tasksCsv } from './lib/taskCsv'
import { tasksIcs } from './lib/taskIcs'
import { isFiltering, matchesDue, matchesFilters } from './lib/filters'
import type { Point, TaskPart } from './lib/menuPlace'
import { isArrowKey, nextTask, type ArrowKey } from './lib/nextTask'
import { MOD } from './lib/platform'
import { chimeAt } from './lib/chime'
import { parseDescription } from './lib/checklist'
import { BOARD_SWAPPED_EVENT, countTime, focusLengths, focusPlace, newTimer, readFocusSession, saveFocusSession, type FocusSession, type FocusTimer } from './lib/focusTimer'
import { searchWords } from './lib/searchMatch'
import { linkHash, MAX_FILE, readListFile } from './lib/listFile'
import { isShareHash, readShare } from './lib/shareLink'
import { isNewTaskHash, readNewTask, type SharedIn } from './lib/newTaskLink'
import { planDates } from './lib/planDates'
import { countTasks } from './lib/bulk'
import { canStandup } from './lib/standup'
import { readSavedFilters, sameSavedFilter, savedFilterAvailable, type SavedFilter } from './lib/savedFilters'
import { waitingTasks } from './lib/waiting'
import { ROWS, type Rows } from './lib/boardRows'
import { CARDS_KEY, prefs, ROWS_KEY, SIDEBAR_KEY, SOUND_KEY, VIEW_KEY } from './lib/storage'
import { EMPTY_FILTERS, STATUSES, type Filters, type NewTask, type Status, type Task } from './lib/types'
import { VIEW_META, VIEWS, type View } from './lib/views'

export default function App() {
  const { state, retry } = useGuestSession()
  if (state.status === 'loading') return <SplashScreen />
  if (state.status === 'error') return <ErrorState message={state.message} onRetry={retry} />
  return <Workspace key={state.user.id} userId={state.user.id} />
}

const savedRows = () => (Object.keys(ROWS) as Rows[]).find((r) => r === prefs.get(ROWS_KEY))
const savedView = (): View => VIEWS.find((v) => v === prefs.get(VIEW_KEY)) ?? 'board'

/** The line under the title. Leads with whatever needs attention first. */
function summarize(tasks: Task[]): string {
  if (tasks.length === 0) return 'Nothing here yet. Add your first task.'
  const open = tasks.filter((t) => t.status !== 'done').length
  if (open === 0) return 'Everything is done.'
  const overdue = tasks.filter((t) => matchesDue(t, 'overdue')).length
  const soon = tasks.filter((t) => matchesDue(t, 'soon')).length
  const attention = overdue ? `${overdue} overdue` : soon ? `${soon} due soon` : 'nothing urgent'
  return `${open} open, ${attention}`
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Waits for the menu to close: printing holds the page still. */
const printTasks = () => window.setTimeout(() => window.print(), 0)

const taskAt = (el: Element | null | undefined) => el?.closest<HTMLElement>('[data-task]') ?? undefined

/** Focuses a task on screen, wherever it is now. Leaves an open window alone. */
function focusTask(id: string, openedBy?: string, reveal = false) {
  if (document.querySelector('[role="dialog"]')) return
  const el = [...document.querySelectorAll<HTMLElement>(`[data-task="${CSS.escape(id)}"]`)].find((node) => node.getClientRects().length > 0)
  const button = openedBy ? el?.querySelector<HTMLElement>(openedBy) : undefined
  ;(button ?? el?.querySelector<HTMLElement>('[data-open]') ?? el)?.focus({ preventScroll: true })
  if (reveal) el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/** Focuses the task beside what's focused, or the first on screen. False when focus is outside the board. */
function focusNextTask(key: ArrowKey) {
  const active = document.activeElement
  const from = active === document.body ? null : active
  if (from && !from.closest('main')) return false
  const current = taskAt(from) ?? from
  const others = [...document.querySelectorAll<HTMLElement>('[data-task]')].filter((el) => el !== current && el.getClientRects().length > 0)
  const boxes = others.map((el) => el.getBoundingClientRect())
  let next = current ? nextTask([...boxes, current.getBoundingClientRect()], others.length, key) : -1
  if (next < 0 && !taskAt(from)) {
    const top = document.querySelector('[data-tasks]')?.getBoundingClientRect().top ?? 0
    next = Math.max(0, boxes.findIndex((b) => b.top >= top))
  }
  const el = others[next]
  ;(el?.querySelector<HTMLElement>('[data-open]') ?? el)?.focus()
  return true
}

function Workspace({ userId }: { userId: string }) {
  const tasksQuery = useTasks()
  const membersQuery = useMembers()
  const labelsQuery = useLabels()
  const { data: members = [] } = membersQuery
  const { data: labels = [] } = labelsQuery
  useRealtimeTasks(userId)

  const updateTask = useUpdateTask()
  const createTask = useCreateTask()

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [menuOpen, setMenuOpen] = useState(false)
  const [view, setView] = useState<View>(savedView)
  // Any day in the month or week on show.
  const [calendarDate, setCalendarDate] = useState(() => new Date())
  const [calendarAllDays, setCalendarAllDays] = useState(false)
  const [calendarTarget, setCalendarTarget] = useState<string | null>(null)
  const [sidebarHidden, setSidebarHidden] = useState(() => prefs.get(SIDEBAR_KEY) === 'hidden')
  const [smallCards, setSmallCards] = useState(() => prefs.get(CARDS_KEY) === 'small')
  const [rows, setRows] = useState(savedRows)
  const [commandFilters, setCommandFilters] = useState<SavedFilter[] | null>(null)
  const commandOpen = commandFilters !== null
  const openCommand = useCallback(() => setCommandFilters(readSavedFilters(userId)), [userId])
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [updateOpen, setUpdateOpen] = useState(false)
  // Whose turn it is in a stand-up, or null when there's none. An open task hides it until it closes.
  const [standup, setStandup] = useState<string | null>(null)
  const [standupExpanded, setStandupExpanded] = useState<string | null>(null)
  const [finishedOpen, setFinishedOpen] = useState(false)
  // The task map: every chain, or just the one with a task.
  const [map, setMap] = useState<{ taskId?: string } | null>(null)
  const [catchingUp, setCatchingUp] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const { theme, toggle: toggleTheme } = useTheme()
  const toggleDone = useToggleDone()
  const reschedule = useReschedule()
  const moveToGroup = useMoveToGroup()
  const updateTasks = useBulkUpdate()
  const exportSnapshot = useExportSnapshot()
  const dropOn = useDropOn()
  const [carried, setCarried] = useState<Carried | null>(null)
  const [creating, setCreating] = useState<{ status: Status; due?: string; person?: string; text?: SharedIn; opener?: HTMLElement } | null>(null)
  const setCreateStatus = useCallback((status: Status) => setCreating({ status }), [])
  const [listing, setListing] = useState<{ status: Status; text?: string; shared?: boolean; isolated?: boolean } | null>(null)
  const onPasteList = useCallback((status: Status, text: string) => setListing({ status, text }), [])
  const openTasks = useCallback(async (hash: string) => {
    const text = await readShare(hash)
    if (text) setListing({ status: 'todo', text, shared: true })
    else toast.error('That link is damaged', { description: 'Ask for it again.' })
  }, [])
  const bringingIn = useBringIn(
    (text) => {
      const hash = linkHash(text)
      if (isShareHash(hash)) void openTasks(hash)
      else if (text.length > MAX_FILE) toast.error('That’s too much text to add')
      else setListing({ status: 'todo', text })
    },
    (file) => void readListFile(file).then((read) => ('error' in read ? toast.error(read.error) : setListing({ status: 'todo', text: read.text }))),
  )
  const [incoming, setIncoming] = useState<SharedIn[]>([])
  useEffect(() => {
    const openShare = () => {
      const { hash } = location
      const isNew = isNewTaskHash(hash)
      if (!isNew && !isShareHash(hash)) return
      // Off the address first, so a reload doesn't offer the same tasks again.
      history.replaceState(null, '', location.pathname + location.search)
      if (!isNew) return void openTasks(hash)
      setIncoming((queued) => [...queued, readNewTask(hash)])
    }
    openShare()
    window.addEventListener('hashchange', openShare)
    return () => window.removeEventListener('hashchange', openShare)
  }, [openTasks])
  const [openTaskId, setOpenTaskId, closeTask] = useOpenTask()
  const [taskMenu, setTaskMenu] = useState<{ id: string; row?: string; at: Point; part?: TaskPart; /** The button that opened it. */ openedBy?: string } | null>(null)
  // Ids of tasks ticked on the board, or null when not selecting. The list keeps its own.
  const [ticked, setTicked] = useState<Set<string> | null>(null)
  const lastTicked = useRef<string | null>(null)
  const selecting = ticked !== null
  const tick = useCallback((id: string) => {
    lastTicked.current = id
    setTicked((cur) => {
      const next = new Set(cur)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }, [])
  useEffect(() => {
    // Cards are swapped for tick boxes and back, so carry on from the same one.
    if (lastTicked.current) focusTask(lastTicked.current)
    if (!selecting) lastTicked.current = null
  }, [selecting])
  const openMenuOn = useCallback((el: HTMLElement | undefined, at: Point) => setTaskMenu(el ? { id: el.dataset.task!, row: el.dataset.row, at } : null), [])
  const openTouchMenu = useCallback((id: string, at: Point, part?: TaskPart) => {
    const row = taskAt(document.elementFromPoint(at.x + 4, at.y - 4))?.dataset.row
    setTaskMenu({ id, row, at, part, openedBy: part ? `[data-part="${part}"]` : '[data-task-menu]' })
  }, [])
  const closeTaskMenu = useCallback((reveal = false) => {
    setTaskMenu(null)
    // The task may have moved to another column, so find it again once it has.
    const id = taskMenu?.id
    if (!id) return
    const restore = () => focusTask(id, taskMenu?.openedBy, reveal)
    // WebKit may defer paint callbacks when the menu closes without moving
    // a visible card. Use the next task to restore and reveal focus.
    if (taskMenu?.openedBy || reveal) window.setTimeout(restore, 0)
    else requestAnimationFrame(restore)
  }, [taskMenu])
  const [renaming, setRenaming] = useState<{ id: string; row?: string } | null>(null)
  const renamingTask = useMemo(() => renaming && {
    ...renaming,
    onDone: (byKey: boolean) => {
      setRenaming(null)
      if (byKey) window.setTimeout(() => focusTask(renaming.id), 0)
    },
  }, [renaming])
  const [focusId, setFocusId] = useState<string | null>(null)
  // Tasks picked to focus on one after another.
  const [focusQueue, setFocusQueue] = useState<string[]>([])
  const focusOn = useCallback((ids: string[]) => {
    setFocusQueue(ids)
    setFocusId(ids[0] ?? null)
  }, [])
  const [session, setSession] = useState<FocusSession | null>(() => readFocusSession(userId))
  const focusEpoch = useRef(0)
  useEffect(() => {
    const clear = () => {
      focusEpoch.current++
      setSession(null)
      setFocusId(null)
      setFocusQueue([])
    }
    window.addEventListener(BOARD_SWAPPED_EVENT, clear)
    return () => window.removeEventListener(BOARD_SWAPPED_EVENT, clear)
  }, [])
  const addSpent = useAddSpent()
  const setStatus = useSetStatus()
  /** Adds the time focused so far to the task. */
  const count = useCallback((s: FocusSession): FocusSession => {
    const { minutes, timer } = countTime(s.timer, Date.now())
    return minutes && addSpent(s.taskId, minutes) ? { ...s, timer } : s
  }, [addSpent])
  const endSession = useCallback(() => {
    if (session) count(session)
    setSession(null)
  }, [session, count])
  const fromResume = useRef(false)
  const closeFocus = useCallback(() => {
    setFocusId(null)
    if (fromResume.current) {
      fromResume.current = false
      window.setTimeout(() => document.getElementById('resume-focus')?.focus(), 0)
    } else if (focusId) window.setTimeout(() => focusTask(focusId), 0)
  }, [focusId])
  const searchRef = useRef<SearchHandle>(null)

  const allTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const waiting = useMemo(() => waitingTasks(allTasks), [allTasks])
  const stuck = useStuck(allTasks)
  const words = useMemo(() => searchWords(filters.search), [filters.search])
  const visibleTasks = useMemo(() => allTasks.filter((t) => matchesFilters(t, filters, waiting, stuck)), [allTasks, filters, waiting, stuck])
  const isFiltered = isFiltering(filters)
  const anyOverdue = visibleTasks.some((t) => matchesDue(t, 'overdue'))
  const anyOpen = visibleTasks.some((t) => t.status !== 'done')
  const standupAvailable = canStandup(visibleTasks)
  const openTask = openTaskId ? allTasks.find((t) => t.id === openTaskId) : undefined
  const focused = focusId ? allTasks.find((t) => t.id === focusId) : undefined
  const dialogOpen = !!(commandOpen || shortcutsOpen || updateOpen || standup !== null || finishedOpen || map || catchingUp ||
    choosing || creating || listing || openTask || focused)
  // A share may arrive in an already-open window. Let the current dialog finish
  // rather than replacing its fields (or stacking a second dialog on top of it).
  useEffect(() => {
    if (!incoming.length || dialogOpen) return
    const timer = window.setTimeout(() => {
      const [text, ...remaining] = incoming
      setIncoming(remaining)
      if (text.list) setListing({ status: 'todo', text: text.list, isolated: true })
      else setCreating({ status: 'todo', text })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [incoming, dialogOpen])
  const placeOf = (id: string) => focusPlace(focusQueue, id, (other) => allTasks.some((t) => t.id === other && t.status !== 'done'))
  const place = focused && placeOf(focused.id)
  const sessionTask = session && allTasks.find((t) => t.id === session.taskId && t.status !== 'done')
  const setTimer = (taskId: string, timer: FocusTimer) => {
    if (session && session.taskId !== taskId) count(session)
    setSession(timer.endsAt === null ? count({ taskId, timer }) : { taskId, timer })
  }
  const floating = useFloatingWindow()
  const { win: floatingWindow, close: closeFloating } = floating
  useEffect(() => {
    if (floatingWindow && !session) closeFloating()
  }, [floatingWindow, closeFloating, session])
  // Don't erase a session while the board is still loading or unavailable.
  // Once a successful query shows it is finished or missing, count its time and clear it.
  const ended = !!session && tasksQuery.isSuccess && !sessionTask
  useEffect(() => {
    if (!ended) return
    const epoch = focusEpoch.current
    const id = window.setTimeout(() => { if (epoch === focusEpoch.current) endSession() }, 0)
    return () => window.clearTimeout(id)
  }, [ended, endSession])
  const canCount = !!sessionTask
  useEffect(() => {
    if (!canCount || !session?.timer.endsAt) return
    // Count a timer that runs out, even if nobody comes back to it.
    const epoch = focusEpoch.current
    const id = window.setTimeout(() => { if (epoch === focusEpoch.current) setSession(count(session)) }, Math.max(0, session.timer.endsAt - Date.now()))
    return () => window.clearTimeout(id)
  }, [canCount, session, count])
  useEffect(() => saveFocusSession(userId, session), [userId, session])
  const [sound, setSound] = useState(() => prefs.get(SOUND_KEY) !== 'off')
  const ringsAt = sound && canCount ? session?.timer.endsAt : null
  useEffect(() => (ringsAt ? chimeAt(ringsAt) : undefined), [ringsAt])
  const menuTask = taskMenu ? allTasks.find((t) => t.id === taskMenu.id) : undefined
  // Deleted elsewhere, or an old link.
  const missing = tasksQuery.isSuccess && !!openTaskId && !openTask
  useEffect(() => {
    if (missing) closeTask()
  }, [missing, closeTask])

  const lookups = useMemo(
    () => ({ members: new Map(members.map((m) => [m.id, m])), labels: new Map(labels.map((l) => [l.id, l])), waiting, stuck }),
    [members, labels, waiting, stuck],
  )

  const changeView = useCallback((next: View) => {
    setView(next)
    setTicked(null)
    prefs.set(VIEW_KEY, next)
  }, [])

  const toggleSidebar = useCallback(() => {
    // On a narrow screen the sidebar slides over the board instead.
    if (!window.matchMedia('(min-width: 64rem)').matches) return setMenuOpen((open) => !open)
    const fromInside = document.activeElement?.closest('aside, [data-sidebar-toggle]')
    setSidebarHidden(!sidebarHidden)
    prefs.set(SIDEBAR_KEY, sidebarHidden ? null : 'hidden')
    // The button that was pressed is gone, so focus the one that undoes it.
    if (fromInside) window.setTimeout(() => document.querySelector<HTMLElement>('[data-sidebar-toggle]')?.focus(), 0)
  }, [sidebarHidden])

  // Global shortcuts. Listed for people in ShortcutsDialog; keep the two in step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setTicked(null)
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setMenuOpen(false)
        return openCommand()
      }
      if (isTyping(e.target)) return
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        return undoLast()
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isArrowKey(e.key)) {
        // A card that's picked up has already used the key to move.
        if (!e.shiftKey && !e.defaultPrevented && focusNextTask(e.key)) e.preventDefault()
        return
      }
      const actions: Record<string, () => void> = {
        c: () => setCreateStatus('todo'),
        '/': () => searchRef.current?.focus(),
        v: () => changeView(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]),
        s: toggleSidebar,
        '?': () => setShortcutsOpen(true),
        x: () => {
          const id = taskAt(document.activeElement)?.dataset.task
          if (id && view === 'board') tick(id)
        },
        // While selecting, the bar at the top makes the changes.
        m: () => {
          if (selecting) return
          const el = taskAt(document.activeElement)
          const box = el?.getBoundingClientRect()
          if (box) openMenuOn(el, { x: box.left + 24, y: box.top + 24 })
        },
        r: () => {
          const el = taskAt(document.activeElement)
          if (el && !selecting && view !== 'calendar') setRenaming({ id: el.dataset.task!, row: el.dataset.row })
        },
        f: () => {
          const id = taskAt(document.activeElement)?.dataset.task
          if (id && !selecting) focusOn([id])
        },
      }
      const action = actions[e.key.toLowerCase()]
      if (!action) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, changeView, setCreateStatus, openMenuOn, toggleSidebar, selecting, tick, focusOn, openCommand])

  const changeCards = () => {
    setSmallCards(!smallCards)
    prefs.set(CARDS_KEY, smallCards ? null : 'small')
  }

  const changeRows = (by?: Rows) => {
    setRows(by)
    prefs.set(ROWS_KEY, by ?? null)
  }

  const startStandup = () => (setStandupExpanded(null), setStandup(''))

  const availableFilter = (filters: Filters) => membersQuery.isSuccess && labelsQuery.isSuccess &&
    savedFilterAvailable(filters, members.map((m) => m.id), labels.map((l) => l.id))
  // Read the current workspace's saved searches when Jump to opens. A missing person or label must not broaden a filter.
  const filterCommands: Command[] = (commandFilters ?? []).flatMap((entry, i) => availableFilter(entry.filters) ? [{
    id: `saved-filter-${i}`,
    label: `Saved filter: ${entry.name}`,
    icon: <Bookmark className="size-4" />,
    run: () => {
      const latest = readSavedFilters(userId).find((f) => sameSavedFilter(f, entry))
      if (latest && availableFilter(latest.filters)) setFilters(latest.filters)
      else toast.error('Saved filter unavailable')
    },
  }] : [])

  const commands: Command[] = [
    { id: 'new', label: 'New task', icon: <Plus className="size-4" />, hint: 'C', run: () => setCreateStatus('todo') },
    { id: 'list', label: 'Add a list of tasks', icon: <ListPlus className="size-4" />, run: () => setListing({ status: 'todo' }) },
    { id: 'update', label: 'Write a status update', icon: <ClipboardList className="size-4" />, run: () => setUpdateOpen(true) },
    ...(standupAvailable ? [{ id: 'standup', label: 'Stand-up, one person at a time', icon: <Users className="size-4" />, run: startStandup }] : []),
    ...(anyOverdue ? [{ id: 'catch-up', label: 'Catch up on overdue tasks', icon: <CalendarClock className="size-4" />, run: () => setCatchingUp(true) }] : []),
    ...(anyOpen ? [{ id: 'what-now', label: 'What now? Pick tasks that fit your time', icon: <Timer className="size-4" />, run: () => setChoosing(true) }] : []),
    { id: 'finished', label: 'Finished by week', icon: <ChartColumn className="size-4" />, run: () => setFinishedOpen(true) },
    ...(waiting.size > 0 ? [{ id: 'map', label: 'Task map', icon: <Workflow className="size-4" />, run: () => setMap({}) }] : []),
    ...(canUndo() ? [{ id: 'undo', label: 'Undo the last change', icon: <Undo2 className="size-4" />, hint: `${MOD} Z`, run: undoLast }] : []),
    // In the order V goes through them, so the first is the one it would pick.
    ...VIEWS.map((_, i) => VIEWS[(VIEWS.indexOf(view) + i) % VIEWS.length]).slice(1).map((v, i) => {
      const Icon = VIEW_META[v].icon
      return { id: `view-${v}`, label: `Switch to ${VIEW_META[v].label.toLowerCase()}`, icon: <Icon className="size-4" />, hint: i === 0 ? 'V' : undefined, run: () => changeView(v) }
    }),
    ...(tasksQuery.isSuccess ? [{ id: 'print', label: 'Print tasks', icon: <Printer className="size-4" />, run: printTasks }] : []),
    ...(view === 'board' ? [{ id: 'cards', label: smallCards ? 'Full cards' : 'Small cards', icon: <Rows3 className="size-4" />, run: changeCards }] : []),
    ...(view === 'board' ? [{ id: 'rows', label: rows ? 'Board without rows' : 'Board in rows', icon: <TableRowsSplit className="size-4" />, run: () => changeRows(rows ? undefined : 'person') }] : []),
    { id: 'sidebar', label: 'Show or hide the sidebar', icon: <PanelLeft className="size-4" />, hint: 'S', run: toggleSidebar },
    {
      id: 'theme',
      label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
      icon: theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />,
      run: toggleTheme,
    },
    ...(isFiltered ? [{ id: 'clear', label: 'Clear search and filters', icon: <ListX className="size-4" />, run: () => setFilters(EMPTY_FILTERS) }] : []),
    { id: 'keys', label: 'Keyboard shortcuts', icon: <Keyboard className="size-4" />, hint: '?', run: () => setShortcutsOpen(true) },
    ...filterCommands,
  ]

  const onMove = useCallback(
    (id: string, status: Status, position: number) => updateTask(id, { status, position }, { errorTitle: 'Couldn’t move the task' }),
    [updateTask],
  )
  const onQuickAdd = useCallback((task: NewTask) => createTask.mutate(task), [createTask])

  const exportTasks = tasksQuery.isSuccess && membersQuery.isSuccess && labelsQuery.isSuccess ? (tasks: Task[]) => {
    const snapshot = exportSnapshot(tasks.map((t) => t.id), filters)
    download(`stride-tasks-${todayISO()}.csv`, tasksCsv(snapshot.tasks, snapshot.members, snapshot.labels, snapshot.all, { includeTime: true }), 'text/csv')
  } : undefined

  const exportFinished = (start: Date, entries: readonly FinishedEntry[]) => {
    const snapshot = exportSnapshot(entries.map(({ task }) => task.id), filters)
    const report = currentFinishedReport(entries, snapshot.tasks)
    if (!report) {
      toast.error('Finished tasks changed', { description: 'Wait for the list to update, then export again.' })
      return
    }
    download(`stride-finished-${format(start, 'yyyy-MM-dd')}.csv`, finishedReportCsv(report), 'text/csv')
  }

  const sidebarProps = {
    tasks: allTasks,
    filters,
    onFiltersChange: setFilters,
    carried,
    onOpenMenu: () => (setMenuOpen(false), openCommand()),
    onAddList: () => (setMenuOpen(false), setListing({ status: 'todo' })),
    onStatusUpdate: () => (setMenuOpen(false), setUpdateOpen(true)),
    onStandup: standupAvailable ? () => (setMenuOpen(false), startStandup()) : undefined,
    onOpenFinished: () => (setMenuOpen(false), setFinishedOpen(true)),
    onOpenMap: waiting.size > 0 ? () => (setMenuOpen(false), setMap({})) : undefined,
    onOpenShortcuts: () => (setMenuOpen(false), setShortcutsOpen(true)),
    onExportTasks: exportTasks ? () => exportTasks(visibleTasks) : undefined,
    smallCards,
    onChangeCards: view === 'board' ? () => (setMenuOpen(false), changeCards()) : undefined,
    onAddRows: view === 'board' && !rows ? () => (setMenuOpen(false), changeRows('person')) : undefined,
    onPrint: tasksQuery.isSuccess ? () => (setMenuOpen(false), printTasks()) : undefined,
  }

  const boardProps = {
    workspaceId: userId,
    tasks: visibleTasks,
    allTasks,
    filtered: isFiltered,
    onOpen: setOpenTaskId,
    onMenu: openTouchMenu,
    onCarry: setCarried,
    onDropOn: dropOn,
    onOpenCreate: setCreateStatus,
    onToggleDone: toggleDone,
    ticked,
    onTick: tick,
    onTickedChange: setTicked,
    onFocusTasks: focusOn,
    onExportTasks: exportTasks,
    ...lookups,
    small: smallCards,
  }

  return (
    <div className="flex h-full">
      {/* Sidebar: static on desktop, slide-over on mobile */}
      {!sidebarHidden && (
        <aside className="hidden w-[272px] shrink-0 border-r border-line lg:block">
          <Sidebar {...sidebarProps} onHide={toggleSidebar} />
        </aside>
      )}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-[#0a1230]/45" onClick={() => setMenuOpen(false)} />
          <aside className="animate-slide-in-left absolute inset-y-0 left-0 w-[288px] shadow-overlay">
            <Sidebar {...sidebarProps} onClose={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <Toolbar
          ref={searchRef}
          workspaceId={userId}
          filters={filters}
          onFiltersChange={setFilters}
          members={members}
          labels={labels}
          view={view}
          onViewChange={changeView}
          summary={tasksQuery.isSuccess ? (isFiltered ? `${visibleTasks.length} ${visibleTasks.length === 1 ? 'match' : 'matches'} · ${allTasks.length} total` : summarize(allTasks)) : 'Loading…'}
          onCatchUp={anyOverdue ? () => setCatchingUp(true) : undefined}
          onWhatNow={anyOpen ? () => setChoosing(true) : undefined}
          onCreate={() => setCreateStatus('todo')}
          onOpenMenu={() => setMenuOpen(true)}
          onShowSidebar={sidebarHidden ? toggleSidebar : undefined}
        />
        <UnsavedNotice />
        {!focused && session && sessionTask && <FocusResume task={sessionTask} timer={session.timer} onOpen={() => {
          fromResume.current = true
          setFocusId(sessionTask.id)
        }} onDismiss={() => {
          endSession()
          window.setTimeout(() => searchRef.current?.focus(), 0)
        }} />}
        {isFiltered && visibleTasks.length === 0 && allTasks.length > 0 && (
          <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-xl bg-accent-soft py-2 pr-2 pl-4 text-[13.5px] text-accent-ink sm:mx-6" role="status">
            No tasks match your search and filters.
            <Button size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
              Show everything
            </Button>
          </div>
        )}
        <div
          data-tasks
          className="min-h-0 flex-1"
          onContextMenu={(e) => {
            // On a touch screen a long press picks the card up instead.
            const el = taskAt(e.target as Element)
            if (!el || selecting || (e.nativeEvent as PointerEvent).pointerType === 'touch') return
            e.preventDefault()
            openMenuOn(el, { x: e.clientX, y: e.clientY })
          }}
        >
          <RenamingTask value={renamingTask}>
          <SearchWords value={words}>
          {tasksQuery.isPending ? (
            <BoardSkeleton />
          ) : tasksQuery.isError ? (
            <ErrorState message={tasksQuery.error.message} onRetry={() => void tasksQuery.refetch()} />
          ) : view === 'list' ? (
            <ListView tasks={visibleTasks} filters={filters} onOpen={setOpenTaskId} onAdd={(status, opener) => setCreating({ status, opener })} onToggleDone={toggleDone} onMenu={openTouchMenu} onFocusTasks={focusOn} onExportTasks={exportTasks} {...lookups} />
          ) : view === 'calendar' ? (
            <CalendarView
              tasks={visibleTasks}
              date={calendarDate}
              onDateChange={setCalendarDate}
              members={lookups.members}
              labels={lookups.labels}
              filtered={isFiltered}
              showAllDays={calendarAllDays}
              onShowAllDaysChange={setCalendarAllDays}
              targetTaskId={calendarTarget}
              onTargetShown={() => setCalendarTarget(null)}
              onOpen={setOpenTaskId}
              onMenu={openTouchMenu}
              onReschedule={reschedule}
              onPlan={(tasks, perDay, startOn) => {
                const dueDates = planDates(tasks, allTasks, waiting, perDay, new Date(), startOn)
                const days = [...dueDates.values()].sort()
                const skipped = tasks.length - dueDates.size
                if (days.length === 0) {
                  toast(`No dates planned · ${countTasks(skipped)} blocked`, { description: 'Resolve circular waits or include undated prerequisites.' })
                  return
                }
                const range = days[0] === days.at(-1) ? formatDue(days[0]) : `${formatDue(days[0])} to ${formatDue(days.at(-1)!)}`
                updateTasks(tasks, { dueDates }, `planned, ${range}${skipped ? ` · ${countTasks(skipped)} blocked` : ''}`)
                setCalendarDate(parseISO(days[0]))
              }}
              onExport={() => {
                const snapshot = exportSnapshot(visibleTasks.map((t) => t.id), filters)
                download(`stride-calendar-${todayISO()}.ics`, tasksIcs(snapshot.tasks, snapshot.all), 'text/calendar')
              }}
              onMove={moveToGroup}
              onAdd={(due, person, opener) => setCreating({ status: 'todo', due, person, text: {}, opener })}
              onShowUndated={() => (setFilters({ ...filters, statuses: filters.statuses.length ? filters.statuses : STATUSES.filter((s) => s !== 'done'), due: ['none'] }), changeView('list'))}
            />
          ) : rows ? (
            <RowBoard {...boardProps} by={rows} onByChange={changeRows} />
          ) : (
            <Board {...boardProps} onMove={onMove} onQuickAdd={onQuickAdd} onPasteList={onPasteList} />
          )}
          </SearchWords>
          </RenamingTask>
        </div>
      </main>

      {tasksQuery.isSuccess && <PaperBoard tasks={visibleTasks} filters={filters} members={lookups.members} />}
      {commandOpen && (
        <CommandMenu tasks={allTasks} members={members} labels={labels} commands={commands} onOpenTask={setOpenTaskId} onClose={() => setCommandFilters(null)} />
      )}
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {updateOpen && <StatusUpdateDialog tasks={visibleTasks} filtered={isFiltered} members={lookups.members} waiting={waiting} onClose={() => setUpdateOpen(false)} />}
      {standup !== null && !openTaskId && !focused && !map && <StandupView tasks={visibleTasks} members={filters.memberIds.length ? members.filter((m) => filters.memberIds.includes(m.id)) : members} waiting={waiting} stuck={stuck} person={standup} expandedFor={standupExpanded} onExpandedChange={setStandupExpanded} onPersonChange={(id) => (setStandupExpanded(null), setStandup(id))} onOpenTask={setOpenTaskId} onClose={() => setStandup(null)} />}
      {finishedOpen && <FinishedDialog tasks={visibleTasks} filtered={isFiltered} onExport={exportFinished} onOpenTask={(id) => (setFinishedOpen(false), setOpenTaskId(id))} onClose={() => setFinishedOpen(false)} />}
      {map && <TaskMapDialog tasks={allTasks} waiting={waiting} taskId={map.taskId} onOpenTask={(id) => (setMap(null), setOpenTaskId(id))} onClose={() => setMap(null)} />}
      {catchingUp && <CatchUpDialog tasks={visibleTasks} allTasks={allTasks} waiting={waiting} onOpenTask={(id) => (setCatchingUp(false), setOpenTaskId(id))} onClose={() => setCatchingUp(false)} />}
      {choosing && <WhatNowDialog tasks={visibleTasks} waiting={waiting} onStart={(ids) => (setChoosing(false), focusOn(ids))} onClose={() => setChoosing(false)} />}
      {creating && <CreateTaskModal initialStatus={creating.status} initialDue={creating.due} initialPerson={creating.person} initialText={creating.text} returnFocus={creating.opener} onClose={() => setCreating(null)} />}
      {bringingIn && (
        <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-2xl border-2 border-dashed border-accent bg-canvas/80">
          <p className="font-display text-[20px] font-bold">Drop to add tasks</p>
        </div>
      )}
      {listing && <AddListModal key={listing.text} initialStatus={listing.status} initialText={listing.text} shared={listing.shared} isolated={listing.isolated} onClose={() => setListing(null)} />}
      {menuTask && taskMenu && (taskMenu.part !== 'waiting' || waiting.has(menuTask.id)) && (
        <TaskMenu
          key={menuTask.id}
          task={menuTask}
          at={taskMenu.at}
          part={taskMenu.part}
          waitsOn={waiting.get(menuTask.id)}
          onOpen={(id) => {
            // Focus goes back to the card first, so closing the task returns there.
            closeTaskMenu()
            window.setTimeout(() => setOpenTaskId(id), 0)
          }}
          members={members}
          labels={labels}
          orderTasks={view === 'board' && !rows && menuTask.status !== 'done' ? allTasks : undefined}
          onClose={closeTaskMenu}
          onFocus={() => focusOn([menuTask.id])}
          onRename={view === 'calendar' ? undefined : () => {
            // The title takes focus, not the task.
            setTaskMenu(null)
            setRenaming({ id: menuTask.id, row: taskMenu.row })
          }}
          onSelect={view === 'board' ? () => tick(menuTask.id) : undefined}
          onCalendar={menuTask.due_date ? () => {
            // The calendar takes focus, not the menu button in the old view.
            setTaskMenu(null)
            setCalendarDate(parseISO(menuTask.due_date!))
            setCalendarTarget(menuTask.id)
            changeView('calendar')
          } : undefined}
          onContextMenu={(at) => openMenuOn(taskAt(document.elementsFromPoint(at.x, at.y).find(taskAt)), at)}
        />
      )}
      {openTask && !focused && !map && <TaskDetailDrawer key={openTask.id} task={openTask} onClose={closeTask} onOpen={setOpenTaskId} onFocus={() => focusOn([openTask.id])} onOpenMap={() => setMap({ taskId: openTask.id })} />}
      {focused && <FocusView key={focused.id} task={focused}
        timer={session?.taskId === focused.id ? session.timer : undefined}
        place={place ? `${place.at} of ${place.of}` : undefined}
        next={allTasks.find((t) => t.id === place?.next)}
        sound={sound}
        onSoundChange={(on) => (setSound(on), prefs.set(SOUND_KEY, on ? null : 'off'))}
        // Moving on ends this task's timer.
        onNext={() => (endSession(), setFocusId(place?.next ?? null))}
        onFloat={floating.open && (() => floating.open!('Stride', { width: 320, height: 120 }).then(closeFocus, () => {}))}
        onTimerChange={(timer) => setTimer(focused.id, timer)} onClose={closeFocus} />}
      {floating.win && session && sessionTask && <FloatingTimer win={floating.win} task={sessionTask} timer={session.timer}
        onTimerChange={(timer) => setTimer(sessionTask.id, timer)}
        onDone={() => {
          const next = allTasks.find((t) => t.id === placeOf(sessionTask.id)?.next)
          endSession()
          if (next) setSession({ taskId: next.id, timer: newTimer(focusLengths(parseDescription(next.description).estimate).first) })
          setStatus(sessionTask, 'done')
        }} />}
    </div>
  )
}
