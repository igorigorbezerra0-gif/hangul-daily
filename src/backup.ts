import { db, type Card, type DayLog, type KV, type ReviewLog } from './db'
import { validSkillKey } from './skillGoals'
import { isSentenceMark } from './sentencePractice'
import { checkKey, isCheckIn } from './year'
import { mergePractice, practiceKey, type Practice } from './writingWorkshop'
import { hangulGuides } from './hangulGuides'
import type { PathState } from './progress'
import type { PlacementResult } from './placement'

const BACKUP_VERSION = 2
const guideReadKeys = new Set(hangulGuides.map(guide => 'hangulRead:' + guide.id))
const isTimestamp = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0

async function snapshot() {
  return db.transaction('r', [db.cards, db.reviews, db.days, db.kv], async () => ({
    app: 'hangul-daily',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    cards: (await db.cards.toArray()).filter((c) => c.srs || c.suspended), // only cards with progress
    reviews: await db.reviews.toArray(),
    days: await db.days.toArray(),
    kv: (await db.kv.toArray()).filter((k) => k.key !== 'contentVersion'),
  }))
}

/** Saves a backup file. On phones it opens the share sheet (WhatsApp, Drive, e-mail…). */
export async function exportBackup(): Promise<'shared' | 'downloaded'> {
  const data = await snapshot()
  const name = `hangul-daily-backup-${data.exportedAt.slice(0, 16).replace(':', 'h')}.json`
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' })
  await db.kv.put({ key: 'lastBackup', value: data.exportedAt })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title: 'Hangul Daily backup' })
      return 'shared'
    } catch {
      /* cancelled: fall back to download */
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  return 'downloaded'
}

const reviewsOf = (c: Card) => (c.srs ? (c.srs.reps as number) ?? 0 : -1)
const lastOf = (c: Card) => (c.srs?.lastReviewAt ? new Date(c.srs.lastReviewAt as unknown as string).getTime() : 0)

/**
 * MERGES a backup into this device: nothing here is deleted.
 * For each card, the version with the most recent review wins; logs, days, tests, reads and path progress are combined.
 */
export async function importBackup(file: File): Promise<{ cards: number; reviews: number }> {
  const data = JSON.parse(await file.text())
  if (data.app !== 'hangul-daily') throw new Error('This is not a Hangul Daily backup file.')
  for (const c of data.cards as Card[]) {
    if (c.srs) {
      c.srs.dueAt = new Date(c.srs.dueAt as unknown as string)
      c.srs.lastReviewAt = c.srs.lastReviewAt ? new Date(c.srs.lastReviewAt as unknown as string) : null
    }
  }
  let changedCards = 0
  let addedReviews = 0
  await db.transaction('rw', [db.cards, db.reviews, db.days, db.kv], async () => {
    // cards: keep the most recently reviewed version
    const mine = new Map((await db.cards.toArray()).map((c) => [c.id, c]))
    const put: Card[] = []
    for (const c of data.cards as Card[]) {
      const m = mine.get(c.id)
      if (!m || lastOf(c) > lastOf(m) || (lastOf(c) === lastOf(m) && reviewsOf(c) > reviewsOf(m))) put.push(m ? { ...m, srs: c.srs, introducedAt: c.introducedAt ?? m.introducedAt, suspended: c.suspended } : c)
    }
    if (put.length) await db.cards.bulkPut(put)
    changedCards = put.length
    // review log: union (same card + same moment = same review)
    const seen = new Set((await db.reviews.toArray()).map((r) => `${r.cardId}@${r.at}`))
    const newReviews = (data.reviews as ReviewLog[]).filter((r) => !seen.has(`${r.cardId}@${r.at}`)).map(({ id: _id, ...r }) => r)
    if (newReviews.length) await db.reviews.bulkAdd(newReviews)
    addedReviews = newReviews.length
    // study days: keep the larger numbers
    for (const d of data.days as DayLog[]) {
      const m = await db.days.get(d.date)
      await db.days.put(m ? { date: d.date, seconds: Math.max(m.seconds, d.seconds), reviews: Math.max(m.reviews, d.reviews), newCards: Math.max(m.newCards, d.newCards), completed: m.completed || d.completed } : d)
    }
    // key/values
    const kv = new Map((data.kv as KV[]).map((k) => [k.key, k.value]))
    const get = async <T,>(k: string) => (await db.kv.get(k))?.value as T | undefined
    for (const [key, value] of kv) {
      if (isSentenceMark(key, value)) {
        const local = await get<number>(key)
        // Preserve evidence that support was needed if two devices disagree on the first try.
        await db.kv.put({ key, value: local === 0 ? 0 : value })
        continue
      }
      if (validSkillKey(key) && value === 1) {
        await db.kv.put({ key, value })
        continue
      }
      if (guideReadKeys.has(key) && isTimestamp(value)) {
        const local = await get(key)
        if (!isTimestamp(local) || value > local) await db.kv.put({ key, value })
        continue
      }
      if (!checkKey(key) || !isCheckIn(value)) continue
      const local = await get(key)
      if (!isCheckIn(local) || value.updatedAt > local.updatedAt) await db.kv.put({ key, value })
    }
    if (kv.has(practiceKey)) {
      const marks = mergePractice((await get<Practice>(practiceKey)) ?? {}, kv.get(practiceKey))
      await db.kv.put({ key: practiceKey, value: marks })
    }
    const incomingWrites = kv.get('writes')
    if (incomingWrites && typeof incomingWrites === 'object') {
      const writes = (await get<Record<string, number>>('writes')) ?? {}
      for (const [id, at] of Object.entries(incomingWrites)) {
        if (isTimestamp(at) && at > (writes[id] ?? 0)) writes[id] = at
      }
      await db.kv.put({ key: 'writes', value: writes })
    }
    for (const key of ['writeDay', 'speakDay']) {
      const day = kv.get(key)
      if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && day > ((await get<string>(key)) ?? '')) {
        await db.kv.put({ key, value: day })
      }
    }
    const placements = [...((await get<PlacementResult[]>('placements')) ?? []), ...((kv.get('placements') as PlacementResult[]) ?? [])]
    const uniq = [...new Map(placements.map((p) => [p.at, p])).values()].sort((a, b) => a.at - b.at)
    if (uniq.length) await db.kv.put({ key: 'placements', value: uniq })
    const reads = { ...((kv.get('reads') as object) ?? {}), ...((await get<object>('reads')) ?? {}) }
    await db.kv.put({ key: 'reads', value: reads })
    const a = (await get<PathState>('path')) ?? { units: {}, levels: {} }
    const b = (kv.get('path') as PathState) ?? { units: {}, levels: {} }
    const units: PathState['units'] = { ...b.units }
    for (const [id, u] of Object.entries(a.units)) {
      const o = units[id] ?? {}
      units[id] = { ...o, ...u, passed: u.passed ?? o.passed, pre: u.pre || o.pre, read: u.read ?? o.read, best: Math.max(u.best ?? 0, o.best ?? 0) }
    }
    const levels: PathState['levels'] = { ...b.levels }
    for (const [n, l] of Object.entries(a.levels)) levels[Number(n)] = { ...levels[Number(n)], ...l, passed: l.passed ?? levels[Number(n)]?.passed }
    await db.kv.put({ key: 'path', value: { ...b, ...a, units, levels, placementSkipped: a.placementSkipped || b.placementSkipped } })
    if (!(await get('settings')) && kv.get('settings')) await db.kv.put({ key: 'settings', value: kv.get('settings') })
  })
  return { cards: changedCards, reviews: addedReviews }
}

/** Ask the browser not to evict our data when the phone is low on space. */
export async function protectStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* not supported */
  }
}
