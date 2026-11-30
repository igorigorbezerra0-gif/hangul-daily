import Dexie, { type Table } from 'dexie'

/** A piece of content (letter, word, sentence, grammar pattern). Cards are generated from notes. */
export interface Note {
  id: string
  deck: string
  kind: 'letter' | 'reading' | 'word' | 'grammar'
  ko: string // what is shown/asked in Korean
  en: string // English meaning
  rom?: string // pronunciation hint
  info?: string // extra explanation shown on the back
  ex?: { ko: string; en: string } // example sentence
  emoji?: string // picture
  opts?: string[] // grammar exercise distractors
  order: number
  /** directions this note produces; default ['recog'] */
  dirs?: Dir[]
}

export type Dir = 'recog' | 'prod'

/** Opaque FSRS card state (from ts-fsrs). Dates are Date objects. */
export type SrsState = Record<string, unknown> & {
  dueAt: Date
  lastReviewAt: Date | null
  stability: number
  difficulty: number
  state: number
  reps: number
  lapses: number
}

export interface Card {
  id: string // `${noteId}:${dir}`
  noteId: string
  deck: string
  dir: Dir
  order: number
  srs: SrsState | null // null = not introduced yet
  introducedAt?: number
  suspended?: boolean
}

export interface ReviewLog {
  id?: number
  cardId: string
  rating: number
  at: number
  ms: number
}

export interface DayLog {
  date: string // YYYY-MM-DD local
  seconds: number
  reviews: number
  newCards: number
  completed: boolean
}

export interface KV {
  key: string
  value: unknown
}

class AppDB extends Dexie {
  notes!: Table<Note, string>
  cards!: Table<Card, string>
  reviews!: Table<ReviewLog, number>
  days!: Table<DayLog, string>
  kv!: Table<KV, string>
  constructor() {
    super('hangul-daily')
    this.version(1).stores({
      notes: 'id, deck',
      cards: 'id, noteId, deck, dir',
      reviews: '++id, cardId, at',
      days: 'date',
      kv: 'key',
    })
  }
}

export const db = new AppDB()

export function today(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export interface Settings {
  newPerDay: number
  reviewCap: number
  showRom: boolean
  reminderTime: string
  startDate: string
  dailyGoalMin: number
}

export const defaultSettings: Settings = {
  newPerDay: 8,
  reviewCap: 60,
  showRom: true,
  reminderTime: '07:30',
  startDate: today(),
  dailyGoalMin: 15,
}

export async function getSettings(): Promise<Settings> {
  const row = await db.kv.get('settings')
  return { ...defaultSettings, ...((row?.value as Partial<Settings>) ?? {}) }
}

export async function saveSettings(s: Partial<Settings>) {
  const cur = await getSettings()
  await db.kv.put({ key: 'settings', value: { ...cur, ...s } })
}

export async function addDayStats(delta: Partial<Omit<DayLog, 'date'>>) {
  const date = today()
  await db.transaction('rw', db.days, async () => {
    const cur = (await db.days.get(date)) ?? { date, seconds: 0, reviews: 0, newCards: 0, completed: false }
    await db.days.put({
      date,
      seconds: cur.seconds + (delta.seconds ?? 0),
      reviews: cur.reviews + (delta.reviews ?? 0),
      newCards: cur.newCards + (delta.newCards ?? 0),
      completed: cur.completed || !!delta.completed,
    })
  })
}

/** A day counts as studied if the session was completed or 8+ active minutes. */
export function isStudied(d?: DayLog) {
  return !!d && (d.completed || d.seconds >= 8 * 60)
}
