/**
 * Demo implementation of the Backend interface: one workspace in localStorage.
 * It mirrors what the database does (cascading deletes, unique label names and
 * the activity log that Postgres triggers write) so the UI behaves the same.
 */
import { addDays, format } from 'date-fns'
import type { Backend } from './api'
import { setUnsaved } from './saving'
import { PRIORITIES, STATUSES, type Activity, type ActivityKind, type Comment, type Label, type Priority, type Status, type Task, type TeamMember } from './types'

export const DEMO_KEY = 'stride-demo'
const USER = { id: 'demo-guest' }

type StoredTask = Omit<Task, 'comment_count'>
interface Store {
  version: 1
  tasks: StoredTask[]
  members: TeamMember[]
  labels: Label[]
  comments: Comment[]
  activity: Activity[]
}

const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const now = () => new Date().toISOString()

// Used when storage is blocked or full: the demo still works until reload, and the page says so.
let memory: Store | null = null
/** What storage held when a save failed. Undefined while saves work. */
let stale: string | null | undefined

function read(): Store | null {
  if (stale !== undefined) return memory
  try {
    const raw = localStorage.getItem(DEMO_KEY)
    if (raw) {
      const store = JSON.parse(raw) as Store
      if (store.version === 1 && Array.isArray(store.tasks)) return store
    }
  } catch {
    /* unreadable or blocked — fall through */
  }
  return memory
}

/** `replace` is for a board the person chose to swap in, whatever is saved now. */
function write(store: Store, replace = false) {
  memory = store
  try {
    if (stale !== undefined && !replace) {
      // Another tab saved since. Its changes aren't in this one, so don't write over them.
      const saved = localStorage.getItem(DEMO_KEY)
      if (saved !== null && saved !== stale) return
    }
    localStorage.setItem(DEMO_KEY, JSON.stringify(store))
    stale = undefined
  } catch {
    if (stale === undefined) {
      try {
        stale = localStorage.getItem(DEMO_KEY)
      } catch {
        stale = null
      }
    }
  }
  setUnsaved(stale !== undefined)
}

function current(): Store {
  const existing = read()
  if (existing) return existing
  const seeded = seed()
  write(seeded)
  return seeded
}

/** Read, change and save in one step. localStorage is synchronous, so this can't interleave. */
function mutate<T>(fn: (s: Store) => T): T {
  const store = structuredClone(current())
  const result = fn(store)
  write(store)
  return result
}

function log(s: Store, task_id: string, kind: ActivityKind, meta: Activity['meta'] = {}) {
  s.activity.push({ id: uid(), task_id, kind, meta, created_at: now() })
}

const nameIn = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? null

function logLinks(s: Store, taskId: string, before: string[], after: string[], list: { id: string; name: string }[], on: ActivityKind, off: ActivityKind) {
  for (const id of after) if (!before.includes(id)) log(s, taskId, on, { name: nameIn(list, id) })
  for (const id of before) if (!after.includes(id)) log(s, taskId, off, { name: nameIn(list, id) })
}

const find = (s: Store, id: string) => {
  const task = s.tasks.find((t) => t.id === id)
  if (!task) throw new Error('That task no longer exists.')
  return task
}

export const demoApi: Backend = {
  async ensureGuest() {
    current()
    return USER
  },
  async resetGuest() {
    write(seed(), true)
  },
  onGuestChange: () => () => {},
  onTasksChange(_userId, cb) {
    // `storage` only fires in other tabs, which is exactly when a refetch is needed.
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_KEY) cb()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  },

  async fetchTasks() {
    const s = current()
    return s.tasks
      .map((t) => ({ ...t, comment_count: s.comments.filter((c) => c.task_id === t.id).length }))
      .sort((a, b) => a.position - b.position)
  },
  async createTask({ title, status, position, ...rest }) {
    return mutate((s) => {
      const at = now()
      const task: StoredTask = {
        id: uid(),
        user_id: USER.id,
        title,
        status,
        position,
        description: rest.description ?? null,
        priority: rest.priority ?? 'normal',
        due_date: rest.due_date ?? null,
        assignee_ids: rest.assignee_ids ?? [],
        label_ids: rest.label_ids ?? [],
        created_at: at,
        updated_at: at,
      }
      s.tasks.push(task)
      log(s, task.id, 'created', { status })
      logLinks(s, task.id, [], task.assignee_ids, s.members, 'assigned', 'unassigned')
      logLinks(s, task.id, [], task.label_ids, s.labels, 'labeled', 'unlabeled')
      return { ...task, comment_count: 0 }
    })
  },
  async updateTask(id, patch, previous, compareDescription) {
    mutate((s) => {
      const task = find(s, id)
      if (compareDescription && task.description !== previous.description) throw new Error('The checklist has changed.')
      const old = { ...task }
      Object.assign(task, patch, { updated_at: now() })
      if (task.status !== old.status) log(s, id, 'status_changed', { from: old.status, to: task.status })
      if (task.priority !== old.priority) log(s, id, 'priority_changed', { from: old.priority, to: task.priority })
      if (task.due_date !== old.due_date) log(s, id, 'due_date_changed', { from: old.due_date, to: task.due_date })
      if (task.title !== old.title) log(s, id, 'title_changed', { from: old.title, to: task.title })
      if (task.description !== old.description) log(s, id, 'description_changed')
      logLinks(s, id, old.assignee_ids, task.assignee_ids, s.members, 'assigned', 'unassigned')
      logLinks(s, id, old.label_ids, task.label_ids, s.labels, 'labeled', 'unlabeled')
    })
  },
  async deleteTask(id) {
    mutate((s) => {
      s.tasks = s.tasks.filter((t) => t.id !== id)
      s.comments = s.comments.filter((c) => c.task_id !== id)
      s.activity = s.activity.filter((a) => a.task_id !== id)
    })
  },

  fetchMembers: async () => current().members,
  async createMember(input) {
    return mutate((s) => {
      const member = { ...input, id: uid(), created_at: now() }
      s.members.push(member)
      return member
    })
  },
  async updateMember(id, input) {
    return mutate((s) => {
      const member = s.members.find((m) => m.id === id)
      if (!member) throw new Error('That person is no longer on the team.')
      return Object.assign(member, input)
    })
  },
  async deleteMember(id) {
    mutate((s) => {
      s.members = s.members.filter((m) => m.id !== id)
      for (const t of s.tasks) {
        if (!t.assignee_ids.includes(id)) continue
        t.assignee_ids = t.assignee_ids.filter((x) => x !== id)
        log(s, t.id, 'unassigned', { name: 'a removed member' })
      }
    })
  },

  fetchLabels: async () => current().labels,
  async createLabel(input) {
    return mutate((s) => {
      if (s.labels.some((l) => l.name === input.name)) throw new Error('That name is already taken.')
      const label = { ...input, id: uid(), created_at: now() }
      s.labels.push(label)
      return label
    })
  },
  async updateLabel(id, input) {
    return mutate((s) => {
      if (s.labels.some((l) => l.id !== id && l.name === input.name)) throw new Error('That name is already taken.')
      const label = s.labels.find((l) => l.id === id)
      if (!label) throw new Error('That label no longer exists.')
      return Object.assign(label, input)
    })
  },
  async deleteLabel(id) {
    mutate((s) => {
      s.labels = s.labels.filter((l) => l.id !== id)
      for (const t of s.tasks) {
        if (!t.label_ids.includes(id)) continue
        t.label_ids = t.label_ids.filter((x) => x !== id)
        log(s, t.id, 'unlabeled', { name: 'a removed label' })
      }
    })
  },

  fetchComments: async (taskId) => current().comments.filter((c) => c.task_id === taskId),
  async addComment(taskId, body) {
    return mutate((s) => {
      find(s, taskId)
      const comment = { id: uid(), task_id: taskId, body, created_at: now() }
      s.comments.push(comment)
      return comment
    })
  },
  async deleteComment(id) {
    mutate((s) => {
      s.comments = s.comments.filter((c) => c.id !== id)
    })
  },
  fetchActivity: async (taskId) => current().activity.filter((a) => a.task_id === taskId),
}

// ---------------------------------------------------------------- backup

/** The whole demo board as text, for saving to a file. */
export const exportDemo = () => JSON.stringify({ app: 'stride', ...current() }, null, 2)

/** Swaps the whole board and returns a way to put the old one back, which refuses once the new one has changed. */
export async function swapDemo(swap: () => void | Promise<void>): Promise<() => boolean> {
  const before = structuredClone(current())
  await swap()
  // The replacement was written to memory even if storage was full. Don't capture
  // another tab's board as the replacement, or overwrite a newer saved board.
  const after = JSON.stringify(memory)
  const savedAfter = stale === undefined ? after : stale
  return () => {
    if (JSON.stringify(current()) !== after) return false
    try {
      if (localStorage.getItem(DEMO_KEY) !== savedAfter) return false
    } catch {
      if (stale === undefined) return false
    }
    write(before)
    return true
  }
}

/** Replace the demo board with a saved one. Throws, changing nothing, if the file isn't a valid backup. */
export function importDemo(text: string): void {
  prepareDemoImport(text)()
}

/** Validate before any old board action is settled; applying the checked backup is synchronous. */
export function prepareDemoImport(text: string): () => void {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('That file isn’t a Stride backup.')
  }
  if (data?.app !== 'stride' || data.version !== 1) throw new Error('That file isn’t a Stride backup.')

  type Row = Record<string, unknown>
  const text_ = (v: unknown, max: number, min = 1) => typeof v === 'string' && v.length >= min && v.length <= max
  const ids = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string')
  const time = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
  const color = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
  const rows = <T>(key: string, valid: (r: Row) => boolean): T[] => {
    const list = data[key]
    const ok = Array.isArray(list) && list.every((r) => r && typeof r === 'object' && text_(r.id, 100) && time(r.created_at) && valid(r))
    if (!ok || new Set((list as Row[]).map((r) => r.id)).size !== (list as Row[]).length) {
      throw new Error(`That backup is damaged (${key}), so nothing was changed.`)
    }
    return list as T[]
  }

  const members = rows<TeamMember>('members', (r) => text_(r.name, 60) && color(r.color))
  const labels = rows<Label>('labels', (r) => text_(r.name, 30) && color(r.color))
  const tasks = rows<StoredTask>(
    'tasks',
    (r) =>
      text_(r.title, 200) &&
      (r.description === null || text_(r.description, 5000, 0)) &&
      (STATUSES as readonly unknown[]).includes(r.status) &&
      (PRIORITIES as readonly unknown[]).includes(r.priority) &&
      (r.due_date === null || (/^\d{4}-\d{2}-\d{2}$/.test(String(r.due_date)) && time(r.due_date))) &&
      Number.isFinite(r.position) &&
      ids(r.assignee_ids) &&
      ids(r.label_ids),
  )
  const known = new Set(tasks.map((t) => t.id))
  const belongs = (r: Row) => known.has(String(r.task_id))
  const comments = rows<Comment>('comments', (r) => belongs(r) && text_(r.body, 2000))
  const activity = rows<Activity>('activity', (r) => belongs(r) && text_(r.kind, 50) && !!r.meta && typeof r.meta === 'object')
  return () => write({ version: 1, tasks, members, labels, comments, activity }, true)
}

// ---------------------------------------------------------------- sample board

function seed(): Store {
  const at = now()
  const s: Store = { version: 1, tasks: [], members: [], labels: [], comments: [], activity: [] }

  const member = (name: string, color: string) => {
    const id = uid()
    s.members.push({ id, name, color, created_at: at })
    return id
  }
  const label = (name: string, color: string) => {
    const id = uid()
    s.labels.push({ id, name, color, created_at: at })
    return id
  }
  const task = (status: Status, title: string, o: { d?: string; p?: Priority; due?: number; who?: string[]; tags?: string[] } = {}) => {
    const id = uid()
    s.tasks.push({
      id,
      user_id: USER.id,
      title,
      description: o.d ?? null,
      status,
      priority: o.p ?? 'normal',
      due_date: o.due === undefined ? null : format(addDays(new Date(), o.due), 'yyyy-MM-dd'),
      position: (s.tasks.length + 1) * 1024,
      created_at: at,
      updated_at: at,
      assignee_ids: o.who ?? [],
      label_ids: o.tags ?? [],
    })
    s.activity.push({ id: uid(), task_id: id, kind: 'created', meta: { status }, created_at: at })
    return id
  }

  const ava = member('Ava Chen', '#7048C6')
  const leo = member('Leo Park', '#0B7A70')
  const mia = member('Mia Lopez', '#C2374A')
  const bug = label('Bug', '#D93A4A')
  const feature = label('Feature', '#2B6BE4')
  const design = label('Design', '#C43A92')
  const research = label('Research', '#0B8F80')

  task('todo', 'Design onboarding empty states', {
    d: 'Illustrations and copy for the first-run board.\n\n- [x] First-run board\n- [ ] Empty columns\n- [ ] Search with no results\n\nTakes 3h',
    due: 4, who: [mia], tags: [design],
  })
  task('todo', 'Interview five people about weekly planning', { p: 'low', due: 9, tags: [research] })
  const reorder = task('todo', 'Let people reorder labels', { tags: [feature] })
  const flicker = task('in_progress', 'Fix drag flicker in Safari', {
    d: 'The card briefly snaps back to where it started before landing in the new column.\n\nTakes 1h 30m\n\nSpent 40m',
    p: 'high', due: -1, who: [leo], tags: [bug],
  })
  const shortcuts = task('in_progress', 'Keyboard shortcuts for the whole board', {
    d: 'Everything should be reachable without a mouse.\n\n- [x] New task\n- [x] Search\n- [x] Command menu\n- [ ] Write the help page',
    due: 1, who: [ava, leo], tags: [feature],
  })
  const digest = task('in_review', 'Weekly digest email', {
    d: 'Sent every Monday morning:\n\n- **Finished** last week\n- **Overdue**, and who has it\n- Due in the next 7 days', due: 2, who: [ava], tags: [feature],
  })
  task('done', 'Keep every guest’s data private', { p: 'high', due: -3, who: [leo] })
  task('done', 'Pick a name and draw the logo', { who: [mia], tags: [design] })
  s.tasks.find((t) => t.id === reorder)!.description = `Waiting on #${flicker}`
  // Added a while ago, so the sample board has a stuck task.
  const old = addDays(new Date(), -9).toISOString()
  s.tasks.find((t) => t.id === digest)!.created_at = old
  s.activity.find((a) => a.task_id === digest)!.created_at = old
  s.comments.push({ id: uid(), task_id: shortcuts, body: 'Press ? anywhere to see the full list.', created_at: at })
  return s
}
