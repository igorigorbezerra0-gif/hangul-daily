import { liveQuery } from 'dexie'
import { useSyncExternalStore } from 'react'
import { db, getSettings } from './db'
import { GRAMMAR, UNIT_BY_ID } from './content'
import { hangulCards, hangulGuides, hangulSoundRule } from './hangulGuides'
import { getPath, type PathState } from './progress'

export const hangulReadPrefix = 'hangulRead:'
const prefixes = ['gq:', 'hl:', 'hr:']
const ranges: [string, string][] = prefixes.map(prefix => [prefix, prefix + '\uffff'])

export function studiedRules(path: PathState, notes: Set<string>, marked: Set<string>, writes: Record<string, number>) {
  const completed = (id: string) => !!(path.units[id]?.read || path.units[id]?.passed)
  const historicalLessons = new Set<string>()
  for (const id of notes) {
    const match = /^gq:([^:]+):\d+$/.exec(id)
    if (match) historicalLessons.add(match[1])
  }
  const grammar = new Set(GRAMMAR.filter(g => completed(g.id) || writes[g.id] > 0 || historicalLessons.has(g.id)).map(g => g.id))
  const hangul = new Set<string>()
  for (const guide of hangulGuides) {
    const unitNotes = UNIT_BY_ID.get(guide.unit)!.noteIds
    const fullUnit = completed(guide.unit) || unitNotes.every(id => notes.has(id))
    const letters = guide.letters && [...guide.letters].every(letter => notes.has('hl:' + letter))
    const sound = guide.soundRule && hangulCards.readings.some(([word, , , rule]) => rule === guide.soundRule && notes.has('hr:' + word))
    if (fullUnit || marked.has(guide.id) || letters || sound) hangul.add(guide.id)
  }
  return { grammar, hangul, notes }
}

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[-()/·]/g, '')

export function findStudiedEntries(history: ReturnType<typeof studiedRules>, query: string) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean)
  const matches = (...fields: string[]) => {
    const text = normalize(fields.join(' '))
    return terms.every(term => text.includes(term))
  }
  const grammar = GRAMMAR.filter(g => history.grammar.has(g.id) && matches(g.title, g.pattern, ...g.form.flat()))
  const hangul = hangulGuides.filter(g => history.hangul.has(g.id)).filter(g => {
    const sound = hangulSoundRule(g)
    return matches(g.title, g.letters ?? '', sound?.name ?? '', g.steps, ...(sound?.examples ?? []).map(e => e.ko))
  })
  const letters = hangulCards.letters.filter(row => history.notes.has('hl:' + row[0]) && matches(...row))
  const readings = hangulCards.readings.filter(row => history.notes.has('hr:' + row[0]) && matches(...row))
  return { grammar, hangul, letters, readings }
}

/** Note IDs survive deck moves and old backups. A seeded card or a global placement estimate is insufficient. */
export async function loadStudiedRules() {
  return db.transaction('r', db.kv, db.cards, db.reviews, async () => {
    const [path, cards, reviewed, marks, writes, settings] = await Promise.all([
      getPath(), db.cards.where('noteId').inAnyRange(ranges).toArray(),
      db.reviews.where('cardId').inAnyRange(ranges).uniqueKeys(),
      db.kv.where('key').startsWith(hangulReadPrefix).toArray(), db.kv.get('writes'), getSettings(),
    ])
    const notes = new Set(cards.filter(c => c.srs || c.introducedAt).map(c => c.noteId))
    for (const key of reviewed) {
      if (typeof key === 'string' && /:(recog|prod)$/.test(key)) notes.add(key.slice(0, key.lastIndexOf(':')))
    }
    const marked = new Set(marks.filter(m => typeof m.value === 'number' && m.value > 0).map(m => m.key.slice(hangulReadPrefix.length)))
    return { ...studiedRules(path, notes, marked, (writes?.value ?? {}) as Record<string, number>), showRom: settings.showRom }
  })
}

// A reader page can contain many chips. Keep one live database subscription for the mounted consumers.
type Snapshot = Awaited<ReturnType<typeof loadStudiedRules>> | 'error' | null
let snapshot: Snapshot = null
const listeners = new Set<() => void>()
let subscription: { unsubscribe(): void } | undefined
function publish(value: Snapshot) {
  snapshot = value
  for (const notify of listeners) notify()
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  subscription ??= liveQuery(loadStudiedRules).subscribe({ next: publish, error: () => publish('error') })
  return () => {
    listeners.delete(notify)
    if (!listeners.size) {
      subscription?.unsubscribe()
      subscription = undefined
      snapshot = null
    }
  }
}
export function useStudiedRules() {
  return useSyncExternalStore(subscribe, () => snapshot)
}
