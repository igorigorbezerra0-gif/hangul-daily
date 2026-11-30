import { db, type Card, type Note } from './db'
import { syncCards } from './srs'
import core from '../content/decks/core.json'
import hangulDeck from '../content/decks/hangul.json'
import curriculumSrc from '../content/curriculum.txt?raw'
import grammarSrc from '../content/grammar.json'

export const CONTENT_VERSION = 6

export interface Unit {
  id: string
  level: number
  title: string
  noteIds: string[]
  kind: 'vocab' | 'grammar'
}

export interface GrammarLesson {
  id: string
  before?: string
  sources?: string[]
  title: string
  pattern: string
  why: string[]
  form: string[][]
  ex: string[][]
  no: string[]
  err: string[]
  vs: string[]
  q: [string, string, string[], string][]
}
export const GRAMMAR = grammarSrc.lessons as unknown as GrammarLesson[]
export const GRAMMAR_BY_ID = new Map(GRAMMAR.map((g) => [g.id, g]))

/** Full sentence for a grammar exercise (blank filled, hints removed). Null if it isn't a real sentence. */
export function filledSentence(q: string, a: string): string {
  const s = q.replace('___', a).replace(/\s*\([^)]*\)/g, '').trim()
  return /[A-Za-z0-9=]/.test(s) ? a : s
}
export interface Level {
  n: number
  title: string
  units: Unit[]
}

function build(): { notes: Note[]; levels: Level[] } {
  const notes: Note[] = []
  const levels: Level[] = []
  let order = 0
  const add = (unit: Unit, n: Omit<Note, 'order' | 'deck'>) => {
    notes.push({ ...n, deck: unit.id, order: order++ })
    unit.noteIds.push(n.id)
  }
  const addGrammar = (level: Level, lesson: GrammarLesson) => {
    const unit: Unit = { id: lesson.id, level: level.n, title: lesson.title, noteIds: [], kind: 'grammar' }
    level.units.push(unit)
    lesson.q.forEach(([question, answer, distractors, en], i) => {
      add(unit, {
        id: `gq:${lesson.id}:${i}`, kind: 'grammar', ko: question, en, rom: answer,
        opts: distractors, info: lesson.pattern, ex: { ko: filledSentence(question, answer), en },
      })
    })
  }

  // Level 0: Hangul
  const L = hangulDeck.letters
  const letter = (u: Unit, i: number) => {
    const [ko, en, ex] = L[i]
    add(u, { id: `hl:${ko}`, kind: 'letter', ko, en, info: `As in ${ex}`, ex: { ko: ex, en: '' } })
  }
  const h1: Unit = { id: 'h1', level: 0, title: 'Basic consonants & vowels', noteIds: [], kind: 'vocab' }
  const h2: Unit = { id: 'h2', level: 0, title: 'Tense consonants & other vowels', noteIds: [], kind: 'vocab' }
  const h3: Unit = { id: 'h3', level: 0, title: 'Batchim & sound rules', noteIds: [], kind: 'vocab' }
  for (let i = 0; i < 14; i++) letter(h1, i)
  for (let i = 19; i < 25; i++) letter(h1, i)
  for (let i = 14; i < 19; i++) letter(h2, i)
  for (let i = 25; i < L.length; i++) letter(h2, i)
  hangulDeck.readings.forEach(([ko, pron, en, rule]) => add(h3, { id: `hr:${ko}`, kind: 'reading', ko, en, rom: pron, info: rule }))
  levels.push({ n: 0, title: 'Hangul', units: [h1, h2, h3] })

  // Levels 1+: curriculum.txt
  const seen = new Map<string, number>()
  let level: Level | null = null
  let unit: Unit | null = null
  for (const raw of curriculumSrc.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('## ')) {
      const [id, title] = line.slice(3).split('|').map((s) => s.trim())
      // grammar lessons that must come before this unit
      for (const g of GRAMMAR.filter((x) => x.before === id)) addGrammar(level!, g)
      unit = { id, level: level!.n, title, noteIds: [], kind: 'vocab' }
      level!.units.push(unit)
    } else if (/^# \d/.test(line)) {
      const [n, title] = line.slice(2).split('|').map((s) => s.trim())
      level = { n: Number(n), title, units: [] }
      levels.push(level)
      unit = null
    } else if (line.startsWith('#')) {
      continue
    } else if (line.startsWith('@grammar ')) {
      const id = line.slice('@grammar '.length).trim()
      const lesson = GRAMMAR_BY_ID.get(id)
      if (!level || !lesson) throw new Error(`Invalid curriculum grammar entry: ${line}`)
      addGrammar(level, lesson)
      unit = null
    } else if (line.startsWith('@core')) {
      const [, a, b] = line.split(/\s+/).map(Number)
      core.notes.slice(a, b).forEach(([ko, en, exKo, exEn, info]) =>
        add(unit!, { id: `core:${ko}`, kind: 'word', ko, en, info, ex: { ko: exKo, en: exEn }, dirs: ['recog', 'prod'] }),
      )
    } else if (unit) {
      const [ko, en, exKo, exEn, info, emoji] = line.split('|').map((s) => s.trim())
      const k = seen.get(ko) ?? 0
      seen.set(ko, k + 1)
      const id = k === 0 ? `v:${ko}` : `v:${ko}#${k + 1}`
      add(unit, { id, kind: 'word', ko, en, info: info || undefined, emoji: emoji || undefined, ex: exKo ? { ko: exKo, en: exEn } : undefined, dirs: ['recog', 'prod'] })
    }
  }
  return { notes, levels }
}

const built = build()
export const LEVELS = built.levels
export const UNITS = LEVELS.flatMap((l) => l.units)
export const UNIT_BY_ID = new Map(UNITS.map((u) => [u.id, u]))

/** Upserts bundled content into IndexedDB when the content version changes (progress is kept). */
export async function seedContent() {
  await db.transaction('rw', db.kv, db.notes, db.cards, async () => {
    const v = await db.kv.get('contentVersion')
    if (v?.value === CONTENT_VERSION && (await db.notes.count()) > 0) return
    const notes = built.notes
    await db.notes.bulkPut(notes)
    await syncCards(notes)
    // keep existing cards in sync with their unit and order
    const byId = new Map(notes.map((n) => [n.id, n]))
    const cards = await db.cards.toArray()
    const fix: Card[] = []
    for (const c of cards) {
      const n = byId.get(c.noteId)
      if (n && (c.deck !== n.deck || c.order !== n.order)) fix.push({ ...c, deck: n.deck, order: n.order })
    }
    if (fix.length) await db.cards.bulkPut(fix)
    await db.kv.put({ key: 'contentVersion', value: CONTENT_VERSION })
  })
}
