import { db, today } from './db'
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
