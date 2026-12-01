import { loadSentences, markPractice } from './journey'
import { roundSize } from './sentencePractice'
import { shuffle } from './shuffle'
import { db, getSettings, today, type Card, type Note } from './db'
import { LEVELS, UNITS, UNIT_BY_ID, type Level, type Unit } from './content'
import { buildSession, revive } from './srs'
import { getPlacements } from './placement'
import readingData from '../content/reading.json'

/** Persistent study-path state. */
export interface PathState {
  units: Record<string, { passed?: number; pre?: boolean; read?: number; attempts?: number; best?: number; retryAt?: number }>
  levels: Record<number, { passed?: number; attempts?: number; retryAt?: number }>
  placementSkipped?: boolean
  lastGrammarDay?: string
}

export const PASS = 0.8 // unit check & level exam
export const TEST_OUT = 0.9 // pre-check: pass the whole unit without learning
const CHECK_DELAY = 3 * 3600e3 // a unit check opens 3h after its last new word (tests memory, not short-term recall)

export async function getPath(): Promise<PathState> {
  const r = (await db.kv.get('path'))?.value as PathState | undefined
  return { units: {}, levels: {}, ...(r ?? {}) }
}
export async function savePath(p: PathState) {
  await db.kv.put({ key: 'path', value: p })
}
export async function skipPlacement() {
  const p = await getPath()
  p.placementSkipped = true
  await savePath(p)
}
export async function updateUnit(id: string, patch: PathState['units'][string]) {
  const p = await getPath()
  p.units[id] = { ...p.units[id], ...patch }
  await savePath(p)
}
export async function updateLevel(n: number, patch: PathState['levels'][number]) {
  const p = await getPath()
  p.levels[n] = { ...p.levels[n], ...patch }
  await savePath(p)
}

export type UnitStatus = 'passed' | 'current' | 'locked'
export interface UnitInfo {
  unit: Unit
  status: UnitStatus
  total: number
  introduced: number
  lastIntro: number
  pre: boolean
  read: boolean
  retryAt?: number
}
export interface LevelInfo {
  level: Level
  units: UnitInfo[]
  allUnitsPassed: boolean
  examPassed: boolean
  locked: boolean
  retryAt?: number
}

export async function pathOverview(): Promise<{ levels: LevelInfo[]; current?: UnitInfo; ahead?: UnitInfo; examDue?: LevelInfo; path: PathState }> {
  const path = await getPath()
  const cards = await db.cards.where('dir').equals('recog').toArray()
  const byUnit = new Map<string, Card[]>()
  for (const c of cards) (byUnit.get(c.deck) ?? byUnit.set(c.deck, []).get(c.deck)!).push(c)

  let blocked = false // everything after the first unpassed unit / exam is locked
  let current: UnitInfo | undefined
  let ahead: UnitInfo | undefined // one unit you may start while the current unit's test isn't open yet
  let examDue: LevelInfo | undefined
  const levels: LevelInfo[] = []
  for (const level of LEVELS) {
    const levelLocked = blocked
    const units: UnitInfo[] = level.units.map((unit) => {
      const cs = byUnit.get(unit.id) ?? []
      const st = path.units[unit.id] ?? {}
      const introduced = cs.filter((c) => c.srs).length
      const lastIntro = Math.max(0, ...cs.map((c) => c.introducedAt ?? 0))
      let status: UnitStatus = 'locked'
      const info: UnitInfo = { unit, status: 'locked' as UnitStatus, total: unit.noteIds.length, introduced, lastIntro, pre: !!st.pre, read: !!st.read, retryAt: st.retryAt }
      if (st.passed) info.status = 'passed'
      else if (!blocked) {
        info.status = 'current'
        current = info
        blocked = true
      } else if (current && !ahead && isLearned(current) && current.unit.level === unit.level) {
        info.status = 'current'
        ahead = info
      }
      return info
    })
    const allUnitsPassed = units.every((u) => u.status === 'passed')
    const lv = path.levels[level.n] ?? {}
    const examPassed = !!lv.passed
    const info: LevelInfo = { level, units, allUnitsPassed, examPassed, locked: levelLocked, retryAt: lv.retryAt }
    if (allUnitsPassed && !examPassed && !blocked) {
      examDue = info
      blocked = true
    }
    levels.push(info)
  }
  return { levels, current, ahead, examDue, path }
}

/** All items of the unit introduced (and the grammar lesson read). */
export function isLearned(u: UnitInfo) {
  return u.introduced >= u.total && (u.unit.kind !== 'grammar' || u.read)
}

export type Step =
  | { kind: 'placement' }
  | { kind: 'review'; count: number; returnMode: boolean }
  | { kind: 'precheck'; unit: UnitInfo }
  | { kind: 'learn'; unit: UnitInfo; count: number }
  | { kind: 'grammar'; unit: UnitInfo }
  | { kind: 'read'; textId: string; title: string }
  | { kind: 'speak' }
  | { kind: 'sentences' }
  | { kind: 'write'; unitId: string; title: string }
  | { kind: 'check'; unit: UnitInfo }
  | { kind: 'wait'; unit?: UnitInfo; level?: LevelInfo; at: number; reason: string }
  | { kind: 'exam'; level: LevelInfo }
  | { kind: 'done'; unit?: UnitInfo; extraLeft: number }
  | { kind: 'finished' }

export function checkOpensAt(u: UnitInfo) {
  const t = u.lastIntro + CHECK_DELAY
  const d = new Date(u.lastIntro)
  // a new calendar day also opens it
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
  return Math.max(u.retryAt ?? 0, Math.min(t, midnight))
}

/** The single "what should I do now?" decision. */
export async function nextStep(opts: { extra?: boolean } = {}): Promise<Step> {
  const [session, ov, settings, placements, todayLog, anyReview] = await Promise.all([
    buildSession(),
    pathOverview(),
    getSettings(),
    getPlacements(),
    db.days.get(today()),
    db.reviews.count(),
  ])
  if (!placements.length && !ov.path.placementSkipped && anyReview === 0) return { kind: 'placement' }
  if (session.queue.length) return { kind: 'review', count: session.queue.length, returnMode: session.returnMode }
  const now = Date.now()
  if (ov.examDue) {
    const at = ov.examDue.retryAt ?? 0
    return at > now ? { kind: 'wait', level: ov.examDue, at, reason: 'Level exam retry' } : { kind: 'exam', level: ov.examDue }
  }
  const cur = ov.current
  const notebookStep = async (allowRepeat: boolean): Promise<Step | undefined> => {
    const { writingRecommendation } = await import('./writingProgress')
    const { first, wroteToday } = await writingRecommendation(ov.levels)
    if (first && !wroteToday && (allowRepeat || first.pending || !first.completedAt)) {
      return { kind: 'write', unitId: first.unit.id, title: first.unit.title }
    }
  }
  if (!cur) return (await notebookStep(false)) ?? { kind: 'finished' }

  const learnStep = (u: UnitInfo): Step => {
    const left = u.total - u.introduced
    if (u.unit.kind === 'grammar' && !u.read) {
      // one new grammar lesson per day keeps it digestible
      if (ov.path.lastGrammarDay === today() && !opts.extra) return { kind: 'done', unit: u, extraLeft: 1 }
      return { kind: 'grammar', unit: u }
    }
    if (u.introduced === 0 && !u.pre) return { kind: 'precheck', unit: u }
    if (session.returnMode) return { kind: 'done', unit: u, extraLeft: left }
    const budget = settings.newPerDay - (todayLog?.newCards ?? 0)
    if (budget > 0 || opts.extra) return { kind: 'learn', unit: u, count: Math.min(5, left, opts.extra ? 5 : budget) }
    return { kind: 'done', unit: u, extraLeft: left }
  }

  const core = (): Step => {
    if (!isLearned(cur)) return learnStep(cur)
    // current unit fully learned: its test first, if open
    const at = checkOpensAt(cur)
    if (at <= now) return { kind: 'check', unit: cur }
    // test not open yet: you may work on ONE unit ahead
    if (ov.ahead && !isLearned(ov.ahead)) return learnStep(ov.ahead)
    return { kind: 'wait', unit: cur, at, reason: `Test of "${cur.unit.title}"` }
  }
  const s = core()
  // Keep due tests and reviews first. A learner with diagnosed gaps can use the forms before adding more words.
  if (s.kind !== 'check' && placements.at(-1)?.weakGrammar?.length && !session.returnMode) {
    const practice = await loadSentences()
    if (practice.tasks.some(practice.needsFromPlacement) && practice.todayCount < roundSize) return { kind: 'sentences' }
  }
  if (s.kind === 'done' || s.kind === 'wait') {
    // nothing new to learn right now: read an unlocked text instead
    const reads = await getReads()
    const t = readingData.texts.find((x) => !reads[x.id] && isTextUnlocked(x.after, ov))
    if (t) return { kind: 'read', textId: t.id, title: t.title }
    // and speak a little every day once there are sentences to say
    const spoke = (await db.kv.get('speakDay'))?.value === today()
    const learned = await db.cards.filter((c) => !!c.srs && c.dir === 'recog' && !c.noteId.startsWith('h')).count()
    if (!spoke && learned >= 5) return { kind: 'speak' }
    // and one notebook task a day for a unit you finished
    const writing = await notebookStep(true)
    if (writing) return writing
  }
  return s
}

export interface PlanItem {
  label: string
  detail?: string
  href?: string
  done: boolean
  bonus?: boolean
}

/** Everything for today, in order: the checklist on the Home page. */
export async function todayPlan(): Promise<PlanItem[]> {
  const [session, ov, settings, day, path, reads, speakDay] = await Promise.all([
    buildSession(),
    pathOverview(),
    getSettings(),
    db.days.get(today()),
    getPath(),
    getReads(),
    db.kv.get('speakDay'),
  ])
  const items: PlanItem[] = []
  const due = session.queue.length
  items.push({ label: due ? `Reviews · ${due} cards` : 'Reviews', detail: due ? 'First: protect what you already know' : 'All caught up', href: due ? '#/review' : undefined, done: due === 0 })
  const cur = ov.current
  const unitForToday = cur && !isLearned(cur) ? cur : ov.ahead && !isLearned(ov.ahead) ? ov.ahead : undefined
  if (unitForToday) {
    if (unitForToday.unit.kind === 'grammar' && !unitForToday.read) {
      const doneToday = path.lastGrammarDay === today()
      items.push({ label: `Grammar lesson · ${unitForToday.unit.title}`, detail: doneToday ? 'One per day: next one tomorrow' : '~8 min', href: doneToday ? undefined : `#/grammar/${unitForToday.unit.id}`, done: doneToday })
    } else {
      const learned = day?.newCards ?? 0
      const done = learned >= settings.newPerDay
      items.push({ label: `New words · ${unitForToday.unit.title}`, detail: `${learned}/${settings.newPerDay} today`, href: done ? undefined : '#/next', done })
    }
  } else if (path.lastGrammarDay === today() || (day?.newCards ?? 0) > 0) {
    items.push({ label: 'Lesson', detail: 'Done for today', done: true })
  }
  if (cur && isLearned(cur)) {
    const at = checkOpensAt(cur)
    const open = at <= Date.now()
    items.push({ label: `Unit test · ${cur.unit.title}`, detail: open ? `${PASS * 100}% to pass` : `Opens ${new Date(at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`, href: open ? `#/check/unit/${cur.unit.id}` : undefined, done: false })
  }
  if (ov.examDue) items.push({ label: `Level exam · ${ov.examDue.level.title}`, href: `#/check/level/${ov.examDue.level.n}`, done: false })
  const text = readingData.texts.find((x) => !reads[x.id] && isTextUnlocked(x.after, ov))
  if (text) items.push({ label: `Read · ${text.title}`, detail: '~5 min', href: `#/read/${text.id}`, done: false, bonus: true })
  const sentences = await loadSentences()
  if (sentences.tasks.length || sentences.todayCount) items.push({
    label: 'Write sentences from memory', detail: sentences.todayCount >= roundSize
      ? 'Daily round complete · continue for extra practice' : `${sentences.todayCount}/${roundSize} situations today`,
    href: sentences.tasks.length ? '#/sentences' : '#/skill/writing', done: sentences.todayCount >= roundSize || !sentences.tasks.length,
  })
  const spoke = speakDay?.value === today()
  const learnedWords = await db.cards.filter((c) => !!c.srs && c.dir === 'recog' && !c.noteId.startsWith('h')).count()
  if (learnedWords >= 5) items.push({ label: 'Speak · 5 sentences', detail: '~4 min', href: spoke ? undefined : '#/speak', done: spoke, bonus: true })
  const { writingRecommendation } = await import('./writingProgress')
  const { first: w, wroteToday: wrote } = await writingRecommendation(ov.levels)
  if (w || wrote) items.push({ label: w && !wrote ? `Notebook · ${w.unit.title}` : 'Notebook', detail: 'Short writing round', href: w && !wrote ? `#/write/${w.unit.id}` : undefined, done: wrote, bonus: true })
  return items
}

export async function getReads(): Promise<Record<string, { at: number; score: number }>> {
  return ((await db.kv.get('reads'))?.value as Record<string, { at: number; score: number }>) ?? {}
}
export async function saveRead(id: string, score: number, skill: 'reading' | 'listening' | null = 'reading') {
  await db.transaction('rw', db.kv, async () => {
    const r = await getReads()
    r[id] = { at: Date.now(), score }
    await db.kv.put({ key: 'reads', value: r })
    if (skill) await markPractice(skill)
  })
}
export function isTextUnlocked(afterUnit: string, ov: { levels: LevelInfo[] }) {
  const u = ov.levels.flatMap((l) => l.units).find((x) => x.unit.id === afterUnit)
  return !!u && (u.status === 'passed' || isLearned(u))
}

export function stepRoute(s: Step): string {
  switch (s.kind) {
    case 'finished': return '#/year'
    case 'placement': return '#/test'
    case 'review': return '#/review'
    case 'precheck': return `#/check/pre/${s.unit.unit.id}`
    case 'learn': return `#/learn/${s.unit.unit.id}`
    case 'grammar': return `#/grammar/${s.unit.unit.id}`
    case 'read': return `#/read/${s.textId}`
    case 'sentences': return '#/sentences'
    case 'speak': return '#/speak'
    case 'write': return `#/write/${s.unitId}`
    case 'check': return `#/check/unit/${s.unit.unit.id}`
    case 'exam': return `#/check/level/${s.level.level.n}`
    default: return '#/'
  }
}

export function stepLabel(s: Step): { title: string; sub: string } {
  switch (s.kind) {
    case 'sentences': return { title: 'Write sentences from memory', sub: 'Use a grammar point from your placement test in a new situation. You can ask for a word hint.' }
    case 'placement': return { title: 'Take the placement test', sub: '~10 min · samples your starting skills' }
    case 'review': return { title: `Review · ${s.count} cards`, sub: s.returnMode ? 'Welcome back! A light session, easiest first.' : 'Reviews first: they protect what you already learned.' }
    case 'precheck': return { title: `Unit ${s.unit.unit.title}: quick check`, sub: 'Already know some of these? Words you get right are skipped. 2–3 min.' }
    case 'learn': return { title: `Learn ${s.count} new · ${s.unit.unit.title}`, sub: `${s.unit.introduced}/${s.unit.total} learned in this unit` }
    case 'grammar': return { title: `Grammar: ${s.unit.unit.title}`, sub: 'Short lesson + practice (~8 min). It prepares the sentences of the next unit.' }
    case 'write': return { title: `Notebook: ${s.title}`, sub: 'Recall a word or sentence, then check your own writing against a model.' }
    case 'speak': return { title: 'Speak: shadow 5 sentences', sub: 'Listen, repeat, record yourself and check your pronunciation (~4 min).' }
    case 'read': return { title: `Read: ${s.title}`, sub: 'A short text with only what you already know. Tap words, listen, answer 3 questions (~5 min).' }
    case 'check': return { title: `Unit test · ${s.unit.unit.title}`, sub: `Pass with ${PASS * 100}% to unlock the next unit.` }
    case 'exam': return { title: `Level exam · ${s.level.level.title}`, sub: `Pass with ${PASS * 100}% to unlock the next level.` }
    case 'wait': {
      const t = new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const d = new Date(s.at).toDateString() === new Date().toDateString() ? `at ${t}` : `tomorrow ${t}`
      return { title: `${s.reason} opens ${d}`, sub: 'Waiting a few hours makes the test measure real memory. Meanwhile: drills or the Hangul lesson.' }
    }
    case 'done': return { title: "You're done for today ✓", sub: s.unit?.unit.kind === 'grammar' ? `Next grammar lesson tomorrow: ${s.unit.unit.title}. Good day? You can do it now.` : s.extraLeft ? `Good day? You can learn 5 more from ${s.unit?.unit.title}.` : 'Come back tomorrow.' }
    case 'finished': return { title: 'Practise independently', sub: 'You finished the guided units. Open your four-skill plan for a new situation and a monthly check-in.' }
  }
}

// ---------- Questions for checks ----------
export type QType = 'recog' | 'listen' | 'prod' | 'cloze'
export interface Question {
  typed?: boolean // answer by typing in Korean instead of choosing
  note: Note
  type: QType
  prompt: string
  play?: string
  options: string[]
  answer: string
}


function stemOf(word: string) {
  const w = word.split(' / ')[0].split(' ')[0]
  return w.endsWith('다') && w.length > 1 ? w.slice(0, -1) : w
}

export function clozeOf(n: Note): string | null {
  if (!n.ex || n.kind !== 'word') return null
  const stem = stemOf(n.ko)
  const key = stem.length > 1 ? stem.slice(0, stem.length - 1) : stem
  const i = n.ex.ko.indexOf(key)
  if (i < 0) return null
  let end = i
  while (end < n.ex.ko.length && /[가-힣]/.test(n.ex.ko[end])) end++
  return n.ex.ko.slice(0, i) + '_____' + n.ex.ko.slice(end)
}

export function makeQuestions(items: Note[], pool: Note[], max = 20, wordRound?: 'recognize' | 'write'): Question[] {
  const picked = shuffle(items).slice(0, max)
  const types: QType[] = ['recog', 'listen', 'prod', 'cloze']
  return picked.map((n, i) => {
    const same = pool.filter((p) => p.id !== n.id && p.kind === n.kind)
    const distract = (f: (x: Note) => string, ans: string) =>
      shuffle([...new Set(same.map(f).filter((x) => x && x !== ans))]).slice(0, 3)
    if (n.kind === 'letter') {
      const t = i % 3 === 2 ? 'recog' : 'listen' // mostly by ear: hear it, pick the letter
      if (t === 'recog') return { note: n, type: t, prompt: n.ko, options: shuffle([n.en, ...distract((x) => x.en, n.en)]), answer: n.en }
      return { note: n, type: t, prompt: '', play: n.ex?.ko, options: shuffle([n.ko, ...distract((x) => x.ko, n.ko)]), answer: n.ko }
    }
    if (n.kind === 'grammar') {
      return { note: n, type: 'cloze', prompt: n.ko, options: shuffle([n.rom!, ...(n.opts ?? [])]), answer: n.rom! }
    }
    if (n.kind === 'reading') {
      // not "pick the spelling" (all options look alike): understand WHY it sounds that way
      return { note: n, type: 'recog', prompt: `${n.ko} → ${n.rom}`, play: n.ko, options: shuffle([n.info!, ...distract((x) => x.info ?? '', n.info!)]), answer: n.info! }
    }
    if (wordRound === 'write') return { note: n, type: 'prod', typed: true, prompt: n.en, options: [], answer: n.ko }
    let t = wordRound === 'recognize' ? 'recog' : types[i % types.length]
    const cloze = clozeOf(n)
    if (t === 'cloze' && !cloze) t = 'prod'
    switch (t) {
      case 'recog':
        return { note: n, type: t, prompt: n.ko, options: shuffle([n.en, ...distract((x) => x.en, n.en)]), answer: n.en }
      case 'listen':
        return { note: n, type: t, prompt: '', play: n.ko, options: shuffle([n.en, ...distract((x) => x.en, n.en)]), answer: n.en }
      case 'prod':
        return { note: n, type: t, prompt: n.en, options: shuffle([n.ko, ...distract((x) => x.ko, n.ko)]), answer: n.ko }
      default:
        return { note: n, type: 'cloze', prompt: cloze!, options: shuffle([n.ko, ...distract((x) => x.ko, n.ko)]), answer: n.ko }
    }
  })
}

export async function notesOf(unitIds: string[]) {
  const ids = unitIds.flatMap((u) => UNIT_BY_ID.get(u)?.noteIds ?? [])
  return (await db.notes.bulkGet(ids)).filter(Boolean) as Note[]
}

export async function cardsOfUnit(unitId: string) {
  const cs = await db.cards.where('deck').equals(unitId).toArray()
  cs.forEach((c) => (c.srs = revive(c.srs)))
  return cs
}

export { UNITS, LEVELS, UNIT_BY_ID }
