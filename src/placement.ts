import data from '../content/placement.json'
import { db } from './db'

export interface Item {
  q: string
  a: string
  d: string[]
  lv: number
  point?: string
  text?: string
  audio?: string // play this instead of showing the question in Korean
}
export interface Section {
  id: string
  title: string
  desc: string
  bands?: number[]
  items: Item[]
}
export type Outcome = 'right' | 'wrong' | 'idk' | 'skipped'

export interface SectionScore {
  right: number
  wrong: number
  idk: number
  total: number
  byLevel: Record<number, { right: number; total: number }>
}

export interface PlacementResult {
  at: number
  sections: Record<string, SectionScore>
  vocabEstimate: number
  level: string
  levelCode: number
  weakGrammar: string[]
}

export const SECTIONS = data.sections as Section[]
export const COURSE_BANDS = ['Foundations', 'Basic 1', 'Basic 2', 'Pre-intermediate']
export const NOTE = data.note
export const RETEST_DAYS = 30

export function score(answers: Record<string, Outcome[]>): PlacementResult {
  const sections: Record<string, SectionScore> = {}
  const weakGrammar: string[] = []
  for (const s of SECTIONS) {
    const out = answers[s.id] ?? []
    const sc: SectionScore = { right: 0, wrong: 0, idk: 0, total: s.items.length, byLevel: {} }
    s.items.forEach((it, i) => {
      const o = out[i] ?? 'skipped'
      const b = (sc.byLevel[it.lv] ??= { right: 0, total: 0 })
      b.total++
      if (o === 'right') {
        sc.right++
        b.right++
      } else if (o === 'wrong') sc.wrong++
      else sc.idk++
      if (s.id === 'grammar' && o !== 'right' && it.point) weakGrammar.push(it.point)
    })
    sections[s.id] = sc
  }

  // Vocabulary size: each level samples a frequency band; correct for guessing (4 options).
  const vocab = SECTIONS.find((s) => s.id === 'vocab')!
  const bands = vocab.bands ?? []
  let vocabEstimate = 0
  bands.forEach((size, i) => {
    const lv = i + 1
    const items = vocab.items.map((it, idx) => ({ it, o: answers.vocab?.[idx] ?? 'skipped' })).filter((x) => x.it.lv === lv)
    const right = items.filter((x) => x.o === 'right').length
    const wrong = items.filter((x) => x.o === 'wrong').length
    vocabEstimate += Math.max(0, (right - wrong / 3) / Math.max(1, items.length)) * size
  })
  vocabEstimate = Math.round(vocabEstimate / 10) * 10

  const g = sections.grammar.byLevel
  const gp = (lv: number) => (g[lv] ? g[lv].right / g[lv].total : 0)
  let levelCode = 0
  if (vocabEstimate >= 300 && gp(1) >= 0.6) levelCode = 1
  if (levelCode >= 1 && vocabEstimate >= 800 && gp(2) >= 0.5) levelCode = 2
  if (levelCode >= 2 && vocabEstimate >= 1500 && gp(3) >= 0.5) levelCode = 3
  const level = COURSE_BANDS[levelCode]

  return { at: Date.now(), sections, vocabEstimate, level, levelCode, weakGrammar }
}

export async function getPlacements(): Promise<PlacementResult[]> {
  return ((await db.kv.get('placements'))?.value as PlacementResult[]) ?? []
}
export async function savePlacement(r: PlacementResult) {
  const all = await getPlacements()
  await db.kv.put({ key: 'placements', value: [...all, r] })
}
export function nextTestDate(last?: PlacementResult) {
  return last ? new Date(last.at + RETEST_DAYS * 86400e3) : new Date()
}
