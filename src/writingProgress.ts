import { markPractice } from './journey'
import { db, today, addDayStats } from './db'
import { notesOf, pathOverview, isLearned, type LevelInfo, type UnitInfo } from './progress'
import { grade } from './srs'
import { pendingSince, planSession, practiceKey, reviewMisses, type Practice, type Prompt } from './writingWorkshop'

type Writes = Record<string, number>

async function getWrites(): Promise<Writes> {
  return ((await db.kv.get('writes'))?.value as Writes) ?? {}
}

async function getPractice(): Promise<Practice> {
  return ((await db.kv.get(practiceKey))?.value as Practice) ?? {}
}

function canPractice(u: UnitInfo) {
  return u.status === 'passed' || (u.status === 'current' && isLearned(u))
}

/** Home and Notebook use the same ranking from the existing path and three small progress records. */
export async function writingRecommendation(levels: LevelInfo[]) {
  const [written, marked, day] = await db.kv.bulkGet(['writes', practiceKey, 'writeDay'])
  const writes = (written?.value as Writes) ?? {}
  const practice = (marked?.value as Practice) ?? {}
  const rows = levels.filter(level => !level.locked).flatMap(level => level.units).filter(canPractice).map(({ unit }) => {
    const pending = unit.noteIds.flatMap(id => {
      const mark = practice[id]
      return mark?.again ? [mark.at] : []
    })
    return { unit, completedAt: writes[unit.id] ?? 0, pending: pending.length, oldest: pending.length ? Math.min(...pending) : Infinity }
  })
  // Oldest unresolved mistake first. Otherwise offer an unfinished workshop, then the least recent completion.
  rows.sort((a, b) => a.oldest - b.oldest || a.completedAt - b.completedAt)
  return { rows, first: rows[0], practice, wroteToday: day?.value === today() }
}

export async function loadWorkshop(unitId?: string) {
  const { rows, practice } = await writingRecommendation((await pathOverview()).levels)
  const row = rows.find(r => r.unit.id === unitId)
  if (!row) return { rows, items: [] }
  const cardIds = row.unit.noteIds.flatMap(id => [id + ':recog', id + ':prod'])
  const [notes, reviews] = await Promise.all([
    notesOf([row.unit.id]), db.reviews.where('cardId').anyOf(cardIds).toArray(),
  ])
  const misses = reviewMisses(reviews)
  const items = planSession(notes, practice, misses).map(p => ({ ...p, retry: !!pendingSince(p.noteId, practice, misses) }))
  return { rows, items }
}

/** Save one self-assessment. The final assessment and all completion flags commit together. */
export async function saveWritingStep(unitId: string, item: Prompt, again: boolean, last: boolean) {
  await db.transaction('rw', [db.kv, db.cards, db.reviews, db.days], async () => {
    if (again) {
      const card = await db.cards.get(item.noteId + ':recog')
      if (card?.srs && !card.suspended) await grade(card, 1, 0)
    }
    const practice = await getPractice()
    const at = Math.max(Date.now(), (practice[item.noteId]?.at ?? 0) + 1)
    practice[item.noteId] = { at, again, format: item.format }
    await db.kv.put({ key: practiceKey, value: practice })
    if (last) {
      await markPractice('writing')
      const writes = await getWrites()
      writes[unitId] = Math.max(writes[unitId] ?? 0, at)
      await db.kv.put({ key: 'writes', value: writes })
      await db.kv.put({ key: 'writeDay', value: today() })
      await addDayStats({ completed: true })
    }
  })
}
