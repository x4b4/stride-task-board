/**
 * Demo implementation of the Backend interface: one workspace in localStorage.
 * It mirrors what the database does (cascading deletes, unique label names and
 * the activity log that Postgres triggers write) so the UI behaves the same.
 */
import { addDays, format } from 'date-fns'
import type { Backend } from './api'
import type { Activity, ActivityKind, Comment, Label, Priority, Status, Task, TeamMember } from './types'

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

// Used when storage is blocked (some private modes): the demo still works until reload.
let memory: Store | null = null

function read(): Store | null {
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

function write(store: Store) {
  memory = store
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(store))
  } catch {
    /* blocked or full — kept in memory */
  }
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
    write(seed())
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
  async updateTask(id, patch) {
    mutate((s) => {
      const task = find(s, id)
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
    d: 'Illustrations and copy for the first-run board.\n\n- [x] First-run board\n- [ ] Empty columns\n- [ ] Search with no results',
    due: 4, who: [mia], tags: [design],
  })
  task('todo', 'Interview five people about weekly planning', { p: 'low', due: 9, tags: [research] })
  task('todo', 'Let people reorder labels', { tags: [feature] })
  task('in_progress', 'Fix drag flicker in Safari', {
    d: 'The card briefly snaps back to where it started before landing in the new column.',
    p: 'high', due: -1, who: [leo], tags: [bug],
  })
  const shortcuts = task('in_progress', 'Keyboard shortcuts for the whole board', {
    d: 'Everything should be reachable without a mouse.\n\n- [x] New task\n- [x] Search\n- [x] Command menu\n- [ ] Write the help page',
    due: 1, who: [ava, leo], tags: [feature],
  })
  task('in_review', 'Weekly digest email', {
    d: 'Summarise completed and overdue tasks every Monday morning.', due: 2, who: [ava], tags: [feature],
  })
  task('done', 'Keep every guest’s data private', { p: 'high', due: -3, who: [leo] })
  task('done', 'Pick a name and draw the logo', { who: [mia], tags: [design] })
  s.comments.push({ id: uid(), task_id: shortcuts, body: 'Press ? anywhere to see the full list.', created_at: at })
  return s
}
