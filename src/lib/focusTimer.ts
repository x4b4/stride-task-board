const FOCUS_MINUTES = [15, 25, 50] as const
/** Longer than this isn't one sitting, so the usual lengths are offered instead. */
const LONGEST = 120

/** The lengths to offer, with the task's own estimate among them, and the one to begin with. */
export function focusLengths(estimate?: number): { choices: number[]; first: number } {
  if (!estimate || estimate > LONGEST) return { choices: [...FOCUS_MINUTES], first: 25 }
  return { choices: [...new Set([...FOCUS_MINUTES, estimate])].sort((a, b) => a - b), first: estimate }
}

/** Where a task is in a run of several, and the next one still to do. Null when it isn't part of one. */
export function focusPlace(queue: readonly string[], taskId: string, isOpen: (id: string) => boolean): { at: number; of: number; next?: string } | null {
  const at = queue.indexOf(taskId)
  return queue.length < 2 || at < 0 ? null : { at: at + 1, of: queue.length, next: queue.slice(at + 1).find(isOpen) }
}

/** Counts down to a clock time, because browsers slow timers in tabs nobody is looking at. */
export interface FocusTimer {
  /** Full length, in ms. */
  length: number
  /** What was left when it last stopped, in ms. */
  left: number
  /** When it reaches zero. Null while it's stopped. */
  endsAt: number | null
  /** How much of this run is already added to the task, in ms. */
  counted?: number
}

export const newTimer = (minutes: number): FocusTimer => ({ length: minutes * 60_000, left: minutes * 60_000, endsAt: null })

export const timeLeft = (timer: FocusTimer, now: number) => (timer.endsAt === null ? timer.left : Math.max(0, timer.endsAt - now))

export const isRunning = (timer: FocusTimer, now: number) => timer.endsAt !== null && timer.endsAt > now

/** Starts, or carries on. One that has run out starts again. */
export const start = (timer: FocusTimer, now: number): FocusTimer => {
  const left = timeLeft(timer, now)
  return left ? { ...timer, endsAt: now + left } : { ...timer, endsAt: now + timer.length, counted: 0 }
}

export const pause = (timer: FocusTimer, now: number): FocusTimer => ({ ...timer, left: timeLeft(timer, now), endsAt: null })

/** Whole minutes to add to the task, and the timer with them counted so they're added only once. */
export function countTime(timer: FocusTimer, now: number): { minutes: number; timer: FocusTimer } {
  const counted = timer.counted ?? 0
  const minutes = Math.max(0, Math.round((timer.length - timeLeft(timer, now) - counted) / 60_000))
  return { minutes, timer: minutes ? { ...timer, counted: counted + minutes * 60_000 } : timer }
}

/** 24:59. Rounds up, so 0:00 means it's over. */
export function formatLeft(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** The timer belongs to the current workspace and browser tab, not the task's stored data. */
export interface FocusSession {
  taskId: string
  timer: FocusTimer
}

const SESSION_KEY = 'stride-focus-session'
export const BOARD_SWAPPED_EVENT = 'stride-board-swapped'
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const nonnegativeInteger = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

export function parseFocusSession(raw: string | null, workspaceId: string, now = Date.now()): FocusSession | null {
  try {
    const value: unknown = JSON.parse(raw ?? 'null')
    if (!object(value) || value.workspaceId !== workspaceId || typeof value.taskId !== 'string' || !value.taskId ||
        !object(value.timer)) return null
    const { length, left, endsAt, counted } = value.timer
    if (!nonnegativeInteger(length) || length === 0 || length % 60_000 !== 0 || length > LONGEST * 60_000 ||
        !nonnegativeInteger(left) || left > length ||
        (counted !== undefined && (!nonnegativeInteger(counted) || counted > length)) ||
        (endsAt !== null && (!nonnegativeInteger(endsAt) || endsAt > now + length))) return null
    return { taskId: value.taskId, timer: { length, left, endsAt, ...(counted !== undefined && { counted }) } }
  } catch {
    return null
  }
}

export function readFocusSession(workspaceId: string): FocusSession | null {
  try {
    return parseFocusSession(sessionStorage.getItem(SESSION_KEY), workspaceId)
  } catch {
    return null
  }
}

export function clearFocusSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* Session storage may be blocked. The in-memory timer is cleared too. */
  }
}

export function saveFocusSession(workspaceId: string, session: FocusSession | null) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ workspaceId, ...session }))
    else clearFocusSession()
  } catch {
    // The timer still works when browser storage is unavailable.
  }
}
