import type { Task } from './types'

/** A task on the map. Column 0 can start now unless it is in a circular wait. */
export interface MapTask {
  task: Task
  column: number
  row: number
  /** How many tasks can't start until this one is done, straight away or further along. */
  holdsUp: number
  /** Part of a circular wait, even when a back edge is omitted from the drawing. */
  inLoop: boolean
}

export interface Chain {
  tasks: MapTask[]
  /** The places each line goes through, from a task to one waiting on it. */
  lines: { from: string; to: string; points: { column: number; row: number }[] }[]
  columns: number
  rows: number
}

interface Spot {
  key: string
  column: number
  row: number
  before: Spot[]
}

/** Tasks that wait on each other, laid out from left to right. Separate chains come apart, the largest first. */
export function taskMap(tasks: readonly Task[], waiting: ReadonlyMap<string, Task[]>): Chain[] {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const before = new Map<string, string[]>()
  for (const [id, on] of waiting) {
    before.set(id, on.map((t) => t.id))
    for (const t of on) if (!waiting.has(t.id)) before.set(t.id, [])
  }

  // Lay out as a DAG, but keep the real edges for counting and identifying circular waits.
  const realBefore = new Map(before)
  let hasLoop = false
  const behind = new Map<string, Set<string>>()
  const visiting = new Set<string>()
  const visit = (id: string): Set<string> => {
    const known = behind.get(id)
    if (known) return known
    visiting.add(id)
    const direct = [...new Set(before.get(id))].filter((b) => {
      if (!visiting.has(b)) return true
      hasLoop = true
      return false
    })
    const reach = direct.map(visit)
    visiting.delete(id)
    // A waits on B, B on C, A on C too: the last line adds nothing.
    before.set(id, direct.filter((b) => !reach.some((r) => r.has(b))))
    const all = new Set([...direct, ...reach.flatMap((r) => [...r])])
    behind.set(id, all)
    return all
  }
  const order = tasks.map((t) => t.id).filter((id) => before.has(id))
  order.forEach(visit)

  // A back edge is removed only for layout. Use all the actual waits for the counts if a loop exists.
  // Iteration terminates when a task has been seen; a task reaches itself exactly when it is in a loop.
  const actualBehind = hasLoop ? new Map(order.map((id) => {
    const seen = new Set<string>()
    const pending = [...(realBefore.get(id) ?? [])]
    for (const next of pending) {
      if (seen.has(next)) continue
      seen.add(next)
      pending.push(...(realBefore.get(next) ?? []))
    }
    return [id, seen] as const
  })) : behind
  const stats = new Map(order.map((id) => [id, {
    holdsUp: order.filter((o) => o !== id && actualBehind.get(o)!.has(id)).length,
    inLoop: actualBehind.get(id)!.has(id),
  }]))

  const column = new Map<string, number>()
  const columnOf = (id: string): number => {
    if (!column.has(id)) column.set(id, Math.max(-1, ...before.get(id)!.map(columnOf)) + 1)
    return column.get(id)!
  }
  order.forEach(columnOf)

  const near = new Map(order.map((id) => [id, new Set(before.get(id))]))
  for (const id of order) for (const b of before.get(id)!) near.get(b)!.add(id)
  const seen = new Set<string>()
  const chains: Chain[] = []
  for (const start of order) {
    if (seen.has(start)) continue
    const ids = [start]
    seen.add(start)
    for (const id of ids) for (const n of near.get(id)!) {
      if (seen.has(n)) continue
      seen.add(n)
      ids.push(n)
    }
    const inChain = new Set(ids)
    chains.push(layOut(order.filter((id) => inChain.has(id)), before, column, byId, stats))
  }
  return chains.sort((a, b) => b.tasks.length - a.tasks.length)
}

function layOut(ids: string[], before: Map<string, string[]>, column: Map<string, number>, byId: Map<string, Task>, stats: ReadonlyMap<string, Pick<MapTask, 'holdsUp' | 'inLoop'>>): Chain {
  const spots = new Map<string, Spot>(ids.map((id) => [id, { key: id, column: column.get(id)!, row: 0, before: [] }]))
  const all = [...spots.values()]
  const routes: { from: string; to: string; through: Spot[] }[] = []
  for (const to of ids) {
    for (const from of before.get(to)!) {
      // A line past a whole column keeps a place of its own there, so it never runs behind a task.
      const through = [spots.get(from)!]
      for (let c = column.get(from)! + 1; c < column.get(to)!; c++) {
        const spot: Spot = { key: `${from}>${to}@${c}`, column: c, row: 0, before: [through.at(-1)!] }
        all.push(spot)
        through.push(spot)
      }
      const end = spots.get(to)!
      end.before.push(through.at(-1)!)
      through.push(end)
      routes.push({ from, to, through })
    }
  }

  const columns = Math.max(...all.map((s) => s.column)) + 1
  // Start with tasks that lead to the same place beside each other.
  const first: Spot[] = []
  const walked = new Set<Spot>()
  const walk = (s: Spot) => {
    if (walked.has(s)) return
    walked.add(s)
    s.before.forEach(walk)
    if (s.column === 0) first.push(s)
  }
  ;[...all].sort((a, b) => b.column - a.column).forEach(walk)
  first.forEach((s, i) => (s.row = i))
  for (let c = 1; c < columns; c++) {
    const wanted = all.filter((s) => s.column === c).map((s) => ({ s, at: s.before.reduce((sum, b) => sum + b.row, 0) / s.before.length }))
    let free = 0
    for (const { s, at } of wanted.sort((a, b) => a.at - b.at)) {
      s.row = Math.max(at, free)
      free = s.row + 1
    }
  }

  return {
    tasks: ids.map((id) => ({ task: byId.get(id)!, column: column.get(id)!, row: spots.get(id)!.row, ...stats.get(id)! })).sort((a, b) => a.column - b.column || a.row - b.row),
    lines: routes.map(({ from, to, through }) => ({ from, to, points: through.map((s) => ({ column: s.column, row: s.row })) })),
    columns,
    rows: Math.max(...all.map((s) => s.row)) + 1,
  }
}
