import { addDayStats, db, today } from './db'
import { getPlacements } from './placement'
import { planSentences, sentenceKey, sentencePrefix } from './sentencePractice'

export async function loadSentences() {
  const [rows, placements] = await Promise.all([db.kv.where('key').startsWith(sentencePrefix).toArray(), getPlacements()])
  return planSentences(rows, today(), placements.at(-1)?.weakGrammar)
}

export function saveSentence(id: string, independent: boolean) {
  return db.transaction('rw', [db.kv, db.days], async () => {
    const key = sentenceKey(id, today())
    const previous = await db.kv.get(key)
    if (previous) return previous.value
    const value = independent ? 1 : 0
    await db.kv.put({ key, value })
    await markPractice('writing')
    await addDayStats({ completed: true })
    return value
  })
}
import { dayKey, passKey, validSkillKey, type Skill } from './skillGoals'
import { checkKey, checkPrefix, isCheckIn, type CheckIn } from './year'

export function markPractice(skill: Skill) {
  return db.kv.put({ key: dayKey(skill, today()), value: 1 })
}

export function saveChallenge(skill: Skill, stage: number, variant: number, independent: boolean) {
  return db.transaction('rw', db.kv, async () => {
    await markPractice(skill)
    if (independent) await db.kv.put({ key: passKey(skill, stage, variant), value: 1 })
  })
}

export async function journeyHistory() {
  const [rows, months, reads, writes] = await Promise.all([
    db.kv.where('key').startsWith('skill:').toArray(), db.kv.where('key').startsWith(checkPrefix).toArray(),
    db.kv.get('reads'), db.kv.get('writes'),
  ])
  const earned = new Set(rows.filter(r => r.value === 1 && validSkillKey(r.key)).map(r => r.key))
  const latest = months.filter(r => checkKey(r.key) && isCheckIn(r.value)).sort((a,b) => b.key.localeCompare(a.key))[0]
  return { earned, check: latest?.value as CheckIn | undefined, month: latest?.key.slice(checkPrefix.length),
    texts: Object.keys(reads?.value ?? {}).length, notebooks: Object.keys(writes?.value ?? {}).length }
}
