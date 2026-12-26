import { describe, expect, it } from 'vitest'
import { parseDescription } from '../src/lib/checklist'
import { LIST_TEMPLATES } from '../src/lib/listTemplates'
import { GAP } from '../src/lib/position'
import { isList, listedTasks, MAX_LIST, parseTaskList } from '../src/lib/taskList'
import type { Task } from '../src/lib/types'

const named = (id: string, name: string) => ({ id, name, color: '#000000', created_at: '' })
const labels = [named('bug', 'Bug')]
const members = [named('ava', 'Ava Chen')]
const now = new Date(2026, 11, 23, 12) // a Wednesday
const read = (text: string, keep?: Record<string, string[]>) => parseTaskList(text, { labels, members, keep, now })
const titles = (text: string) => read(text).tasks.map((t) => t.title)

describe('reading a list of tasks', () => {
  it('knows a list from one line', () => {
    expect(isList('Just one\n\n  \n')).toBe(false)
    expect(isList('One\r\nTwo')).toBe(true)
  })
  it('drops bullets, numbers and checkboxes, and skips empty lines', () => {
    expect(titles('- Dash\r\n* Star\n\n• Dot\n1. One\n12) Twelve\n- [ ] Box\n[ ] Bare box\n☐ Symbol\n☑️ Emoji\n- \nPlain')).toEqual([
      'Dash', 'Star', 'Dot', 'One', 'Twelve', 'Box', 'Bare box', 'Symbol', 'Emoji', 'Plain',
    ])
  })
  it.each(['3.5 release notes', '2026 plan', '-5 degrees', '#42 is broken', '[link] text', '*bold* idea'])('leaves “%s” alone', (line) => {
    expect(titles(line)).toEqual([line])
  })
  it('uses quick add shorthand on each line, and puts a word back in just one', () => {
    const list = '- Fix login #bug @ava !high friday\n- Plan party friday'
    expect(listedTasks(read(list).tasks, 'todo', [])).toMatchObject([
      { title: 'Fix login', due_date: '2026-12-25', priority: 'high', label_ids: ['bug'], assignee_ids: ['ava'] },
      { title: 'Plan party', due_date: '2026-12-25' },
    ])
    expect(read(list, { 'Plan party friday': ['friday'] }).tasks.map((t) => t.title)).toEqual(['Fix login', 'Plan party friday'])
  })
  it('reads exact dates in a list, and leaves invalid dates or kept wording alone', () => {
    const list = '- File report 2026-01-05\n- [x] Send bill 2028-02-29\n- Check release 2027-02-29\n- Review 2027-01-05'
    expect(listedTasks(read(list, { 'Review 2027-01-05': ['2027-01-05'] }).tasks, 'todo', [])).toMatchObject([
      { title: 'File report', due_date: '2026-01-05' },
      { title: 'Send bill', status: 'done', due_date: '2028-02-29' },
      { title: 'Check release 2027-02-29', due_date: null },
      { title: 'Review 2027-01-05', due_date: null },
    ])
  })
  it('repeats a line that says how often, but not one that is already done', () => {
    const list = '- Water plants every friday\n  - Fern\n- [x] Take bins out every monday\n- Pay rent every month ~15m'
    const [plants, bins, rent] = listedTasks(read(list).tasks, 'todo', [])
    expect(plants).toMatchObject({ title: 'Water plants', due_date: '2026-12-25' })
    expect(parseDescription(plants.description!)).toMatchObject({ repeat: 'week', items: [{ text: 'Fern', done: false }] })
    expect(bins).toMatchObject({ title: 'Take bins out every monday', status: 'done', description: null, due_date: null })
    expect(parseDescription(rent.description!)).toMatchObject({ repeat: 'month', estimate: 15 })
    expect(listedTasks(read('Water plants every friday').tasks, 'done', [])[0].description).toBeNull()
  })
  it('keeps recurrence words and only explicit dates when the list destination is Done', () => {
    const text = '- Water plants every friday\n  - Fern\n- Pay rent every month on Jan 1\n- [x] Read email every weekday'
    const done = parseTaskList(text, { labels, members, now, defaultStatus: 'done' }).tasks
    const [plants, rent, email] = listedTasks(done, 'done', [])
    expect(plants).toMatchObject({ title: 'Water plants every friday', status: 'done', due_date: null })
    expect(parseDescription(plants.description)).toMatchObject({ items: [{ text: 'Fern', done: false }], repeat: undefined })
    expect(rent).toMatchObject({ title: 'Pay rent every month', status: 'done', due_date: '2027-01-01', description: null })
    expect(email).toMatchObject({ title: 'Read email every weekday', status: 'done', due_date: null, description: null })
    expect(done.every((t) => !t.matches.some((m) => m.kind === 'repeat'))).toBe(true)
    const open = listedTasks(parseTaskList(text, { labels, members, now, defaultStatus: 'todo' }).tasks, 'todo', [])
    expect(open[0]).toMatchObject({ title: 'Water plants', due_date: '2026-12-25' })
    expect(parseDescription(open[0].description).repeat).toBe('week')
    expect(open[2]).toMatchObject({ title: 'Read email every weekday', status: 'done' })
  })
  it('does not read the weekday as a date when the complete repeat phrase is kept', () => {
    const text = 'Check supplies every other wednesday'
    const keep = { [text]: ['every other wednesday'] }
    const kept = read(text, keep).tasks[0]
    expect(kept.title).toBe(text)
    expect(kept.matches).toEqual([])
    const done = parseTaskList(text, { labels, members, now, defaultStatus: 'done' }).tasks[0]
    expect(done.title).toBe(text)
    expect(listedTasks([done], 'done', [])[0]).toMatchObject({ title: text, due_date: null, description: null })
    const active = listedTasks(read(text).tasks, 'todo', [])[0]
    expect(active).toMatchObject({ title: 'Check supplies', due_date: '2026-12-30' })
    expect(parseDescription(active.description).repeat).toBe('2 weeks')
  })
  it('turns indented lines into the checklist of the task above', () => {
    const { tasks } = read('  - Party\n    - [x] Cake\n\t- Music\n        - Speakers\n  - Tidy up')
    expect(tasks.map((t) => t.title)).toEqual(['Party', 'Tidy up'])
    const [party] = listedTasks(tasks, 'todo', [])
    expect(parseDescription(party.description!).items).toEqual([
      { text: 'Cake', done: true }, { text: 'Music', done: false }, { text: 'Speakers', done: false },
    ])
  })
  it('leaves Markdown headings out and says so', () => {
    expect(read('## Monday\n- Call Sam')).toMatchObject({ headings: ['## Monday'], tasks: [{ title: 'Call Sam' }] })
  })
  it('never loses text that is too long', () => {
    const long = `${'word '.repeat(60)}end`
    const [task] = listedTasks(read(`- ${long}\n  - Step`).tasks, 'todo', [])
    expect(task.title.length).toBeLessThanOrEqual(200)
    expect(task.title).toMatch(/word…$/)
    expect(parseDescription(task.description!)).toEqual({ prose: long, items: [{ text: 'Step', done: false }] })

    const steps = Array.from({ length: 80 }, (_, i) => `  - ${i} ${'x'.repeat(90)}`)
    const { tasks } = read(['Big', ...steps].join('\n'))
    const made = listedTasks(tasks, 'todo', [])
    expect(made.every((t) => (t.description?.length ?? 0) <= 5000)).toBe(true)
    expect(tasks.length - 1 + tasks.reduce((n, t) => n + t.checklist.length, 0)).toBe(80)
  })
  it('counts past the limit, so the window can say how many there are', () => {
    expect(read('Task\n'.repeat(MAX_LIST + 5)).tasks).toHaveLength(MAX_LIST + 5)
  })
})

describe('ready-made lists', () => {
  it.each(LIST_TEMPLATES)('$name: every line is a dated task or a checklist item', ({ text }) => {
    const { tasks, headings } = read(text)
    expect(headings).toEqual([])
    expect(tasks.length).toBeGreaterThan(4)
    expect(tasks.some((t) => t.checklist.length > 1)).toBe(true)
    for (const t of tasks) {
      expect(t.matches.map((m) => m.kind)).toContain('due')
      expect(t.title).not.toMatch(/[!#@]/)
    }
    const dates = tasks.map((t) => t.matches.find((m) => m.kind === 'due')!.date)
    expect(dates).toEqual([...dates].sort())
  })
})

describe('adding a list of tasks', () => {
  it('keeps the order at the top of the column, and puts ticked ones in Done', () => {
    const existing = [{ status: 'in_review', position: 10 }, { status: 'done', position: 7 }] as Task[]
    const made = listedTasks(read('One\n[x] Finished\nTwo\nThree').tasks, 'in_review', existing)
    expect(made.map((t) => [t.title, t.status, t.position])).toEqual([
      ['One', 'in_review', 10 - 3 * GAP],
      ['Finished', 'done', 7 - GAP],
      ['Two', 'in_review', 10 - 2 * GAP],
      ['Three', 'in_review', 10 - GAP],
    ])
  })
  it('remembers the lines each task came from', () => {
    expect(read('- One\n  - Step\n- Two').tasks.map((t) => t.source)).toEqual(['- One\n  - Step', '- Two'])
  })
})
