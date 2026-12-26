import { describe, expect, it } from 'vitest'
import { taskMap } from '../src/lib/taskMap'
import type { Status, Task } from '../src/lib/types'
import { waitingTasks, withWaiting } from '../src/lib/waiting'

const task = (id: string, on: string[] = [], status: Status = 'todo') => ({ id, title: id, description: withWaiting(null, on), status }) as unknown as Task
const map = (tasks: Task[]) => taskMap(tasks, waitingTasks(tasks))
const places = (tasks: Task[]) => map(tasks).map((c) => c.tasks.map((t) => `${t.task.id}${t.column}`).join(' '))
const lines = (tasks: Task[]) => map(tasks).flatMap((c) => c.lines.map((l) => `${l.from}>${l.to}`)).sort()

describe('the task map', () => {
  it('puts each task after everything it waits on, whatever order they come in', () => {
    expect(places([task('d', ['b', 'c']), task('c', ['a']), task('b'), task('a')])).toEqual(['b0 a0 c1 d2'])
  })
  it('leaves out tasks that neither wait nor hold anything up', () => {
    expect(places([task('a'), task('b', ['done']), task('done', [], 'done')])).toEqual([])
  })
  it('keeps separate chains apart, the largest first', () => {
    expect(places([task('a'), task('b', ['a']), task('x'), task('y', ['x']), task('z', ['y'])])).toEqual(['x0 y1 z2', 'a0 b1'])
  })
  it('counts everything held up, not just the next task', () => {
    const [chain] = map([task('a'), task('b', ['a']), task('c', ['b']), task('d', ['a', 'c'])])
    expect(chain.tasks.map((t) => t.holdsUp)).toEqual([3, 2, 1, 0])
  })
  it('draws no line that others already make', () => {
    expect(lines([task('a'), task('b', ['a']), task('c', ['a', 'b'])])).toEqual(['a>b', 'b>c'])
  })
  it('never stacks tasks, or runs a line behind one', () => {
    const [chain] = map([task('a'), task('b', ['a']), task('c', ['b']), task('x'), task('e', ['c', 'x']), task('f', ['a']), task('g', ['a', 'x'])])
    const at = new Map(chain.tasks.map((t) => [t.task.id, t]))
    for (const [i, t] of chain.tasks.entries())
      for (const o of chain.tasks.slice(i + 1)) if (o.column === t.column) expect(Math.abs(o.row - t.row)).toBeGreaterThanOrEqual(1)
    for (const l of chain.lines) {
      expect(l.points.map((p) => p.column)).toEqual(l.points.map((_, i) => l.points[0].column + i))
      expect(l.points[0]).toEqual({ column: at.get(l.from)!.column, row: at.get(l.from)!.row })
      for (const p of l.points.slice(1, -1))
        for (const t of chain.tasks) if (t.column === p.column) expect(Math.abs(t.row - p.row)).toBeGreaterThanOrEqual(1)
    }
    expect(chain.rows).toBeGreaterThan(Math.max(...chain.tasks.map((t) => t.row)))
  })
  it('still draws tasks that wait on each other in a circle', () => {
    const [chain] = map([task('a', ['c']), task('b', ['a']), task('c', ['b'])])
    expect(chain.tasks).toHaveLength(3)
    expect(chain.lines).toHaveLength(2)
  })
  it('marks only circular waits and counts each other task held up through the loop', () => {
    const tasks = [task('a', ['c', 'root']), task('b', ['a']), task('c', ['b']), task('after', ['b']), task('root'), task('separate'), task('sequel', ['separate'])]
    for (const input of [tasks, [...tasks].reverse()]) {
      const maps = map(input).flatMap((chain) => chain.tasks)
      const found = Object.fromEntries(maps.map((item) => [item.task.id, [item.inLoop, item.holdsUp]]))
      expect(found).toEqual({ a: [true, 3], b: [true, 3], c: [true, 3], after: [false, 0], root: [false, 4], separate: [false, 1], sequel: [false, 0] })
    }
  })
  it('handles a long chain and a wide one', () => {
    const long = Array.from({ length: 300 }, (_, i) => task(`t${i}`, i ? [`t${i - 1}`] : []))
    expect(map(long.toReversed())[0].columns).toBe(300)
    const wide = [task('root'), ...Array.from({ length: 200 }, (_, i) => task(`w${i}`, ['root']))]
    expect(map(wide)[0].rows).toBe(200)
  })
})
