import { DefaultScheduler, Rating } from 'ts-fsrs'
import { db, today, getSettings, addDayStats, type Card, type Note, type SrsState } from './db'

export { Rating }
export type Grade = 1 | 2 | 3 | 4

const schedulerP = DefaultScheduler({ enableFuzz: true })

const DAY = 86400e3

export function revive(s: SrsState | null): SrsState | null {
  if (!s) return s
  return {
    ...s,
    dueAt: new Date(s.dueAt as unknown as string),
    lastReviewAt: s.lastReviewAt ? new Date(s.lastReviewAt as unknown as string) : null,
  }
}

/** Probability of recall now (FSRS power forgetting curve, approximation). */
export function retrievability(s: SrsState, now = Date.now()): number {
  if (!s.lastReviewAt || s.stability <= 0) return 0
  const t = Math.max(0, (now - s.lastReviewAt.getTime()) / DAY)
  return Math.pow(1 + (19 / 81) * (t / s.stability), -0.5)
}

export async function grade(card: Card, g: Grade, ms: number): Promise<Card> {
  const sched = await schedulerP
  const now = new Date()
  const isNew = !card.srs
  const base = card.srs ? revive(card.srs)! : (sched.newCard({ now }) as unknown as SrsState)
  const res = sched.review({ card: base as never, grade: g as never, now })
  const updated: Card = {
    ...card,
    srs: res.card as unknown as SrsState,
    introducedAt: card.introducedAt ?? (isNew ? now.getTime() : undefined),
  }
  await db.cards.put(updated)
  await db.reviews.add({ cardId: card.id, rating: g, at: now.getTime(), ms })
  await addDayStats({ reviews: 1, newCards: isNew && card.dir === 'recog' ? 1 : 0, seconds: Math.min(60, Math.round(ms / 1000)) })
  return updated
}

/** Preview next interval label for each grade, e.g. "10m", "3d". */
export async function previewIntervals(card: Card): Promise<Record<Grade, string>> {
  const sched = await schedulerP
  const now = new Date()
  const base = card.srs ? revive(card.srs)! : (sched.newCard({ now }) as unknown as SrsState)
  const out = {} as Record<Grade, string>
  for (const item of sched.preview({ card: base as never, now }) as Iterable<{ grade: number; card: { dueAt: Date } }>) {
    if (item.grade >= 1 && item.grade <= 4) out[item.grade as Grade] = fmtInterval(new Date(item.card.dueAt).getTime() - now.getTime())
  }
  return out
}

export function fmtInterval(ms: number): string {
  const min = ms / 60000
  if (min < 60) return `${Math.max(1, Math.round(min))}m`
  const h = min / 60
  if (h < 24) return `${Math.round(h)}h`
  const d = h / 24
  if (d < 30) return `${Math.round(d)}d`
  if (d < 365) return `${Math.round(d / 30)}mo`
  return `${(d / 365).toFixed(1)}y`
}

export interface Session {
  queue: Card[]
  returnMode: boolean
  gapDays: number
  dueTotal: number
  newAvailable: number
}

async function lastStudyGap(): Promise<number> {
  const t = today()
  const days = await db.days.where('date').below(t).toArray()
  const studied = days.filter((d) => d.reviews > 0).map((d) => d.date).sort()
  if (studied.length === 0) return 0 // first time ever: no return mode
  const last = new Date(studied[studied.length - 1] + 'T00:00:00')
  const now = new Date(t + 'T00:00:00')
  return Math.round((now.getTime() - last.getTime()) / DAY)
}

/**
 * Builds today's queue. Rules:
 * - Reviews before new items, capped (no backlog avalanche).
 * - Return mode (3+ days away): small light session, easiest-to-recall first, no new items.
 * - Production cards (English → Korean) unlock only after recognition is solid (stability ≥ 4 days).
 */
export async function buildSession(): Promise<Session> {
  const s = await getSettings()
  const now = Date.now()
  const todayLog = await db.days.get(today())
  const gapDays = await lastStudyGap()
  const returnMode = gapDays >= 3 && (todayLog?.reviews ?? 0) === 0

  const all = (await db.cards.toArray()).filter((c) => !c.suspended)
  // cards already reviewed twice today wait for tomorrow (no endless loops of the same miss)
  const midnight = new Date(today() + 'T00:00:00').getTime()
  const timesToday = new Map<string, number>()
  for (const r of await db.reviews.where('at').aboveOrEqual(midnight).toArray()) timesToday.set(r.cardId, (timesToday.get(r.cardId) ?? 0) + 1)
  all.forEach((c) => (c.srs = revive(c.srs)))
  const due = all.filter((c) => c.srs && c.srs.dueAt.getTime() <= now && (timesToday.get(c.id) ?? 0) < 2)
  const dueTotal = due.length

  const reviewedToday = todayLog?.reviews ?? 0
  const cap = returnMode ? 20 : Math.max(0, s.reviewCap - reviewedToday)
  if (returnMode) due.sort((a, b) => retrievability(b.srs!, now) - retrievability(a.srs!, now))
  else due.sort((a, b) => retrievability(a.srs!, now) - retrievability(b.srs!, now))
  const reviews = due.slice(0, cap)

  // New words are learned in Learn lessons (unit by unit). Here we only add
  // production cards (English → Korean) whose recognition card is already solid.
  const byId = new Map(all.map((c) => [c.id, c]))
  const fresh = all
    .filter((c) => !c.srs && c.dir === 'prod')
    .filter((c) => {
      const sib = byId.get(c.noteId + ':recog')
      return !!sib?.srs && sib.srs.stability >= 4
    })
    .sort((a, b) => a.order - b.order)
  const newCount = returnMode || reviews.length > s.reviewCap * 0.8 ? 0 : 5
  const news = fresh.slice(0, newCount)

  // Interleave: one new item after every 3 reviews, rest at the end
  const queue: Card[] = []
  let ni = 0
  reviews.forEach((r, i) => {
    queue.push(r)
    if ((i + 1) % 3 === 0 && ni < news.length) queue.push(news[ni++])
  })
  while (ni < news.length) queue.push(news[ni++])

  return { queue, returnMode, gapDays, dueTotal, newAvailable: fresh.length }
}

export async function markCompleted() {
  await addDayStats({ completed: true })
}

/** Ensure every note has its cards. Called after seeding/importing notes. */
export async function syncCards(notes: Note[]) {
  const existing = new Set(await db.cards.toCollection().primaryKeys())
  const toAdd: Card[] = []
  for (const n of notes) {
    for (const dir of n.dirs ?? ['recog']) {
      const id = `${n.id}:${dir}`
      if (!existing.has(id)) toAdd.push({ id, noteId: n.id, deck: n.deck, dir, order: n.order, srs: null })
    }
  }
  if (toAdd.length) await db.cards.bulkAdd(toAdd)
}

/** Schedule never-seen cards as already known (placement fast-track). Does not count as study time. */
export async function markKnown(cards: Card[], g: Grade = 4) {
  const sched = await schedulerP
  const now = new Date()
  const updated = cards
    .filter((c) => !c.srs)
    .map((c) => {
      const res = sched.review({ card: sched.newCard({ now }) as never, grade: g as never, now })
      return { ...c, srs: res.card as unknown as SrsState, introducedAt: now.getTime() }
    })
  await db.cards.bulkPut(updated)
  return updated.length
}
