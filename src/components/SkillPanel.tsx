import { useEffect, useState } from 'react'
import { journeyHistory } from '../journey'
import { goals, rewards, skillIds, skillName, skillStatus, situations, type PracticeStats } from '../skillGoals'
import { ratings } from '../year'
import './SkillPanel.css'

export function SkillPanel({ stats }: { stats: Pick<PracticeStats, 'cards' | 'days' | 'units'> }) {
  const [history, setHistory] = useState<Awaited<ReturnType<typeof journeyHistory>>>()
  const [error, setError] = useState(false)
  useEffect(() => { let active = true; journeyHistory().then(h => { if (active) setHistory(h) }).catch(() => { if (active) setError(true) }); return () => { active = false } }, [])
  if (!history) return <section className="card">{error ? 'Your skill history could not be opened. Reopen Home to retry.' : 'Opening your skill goals…'}</section>
  const { xp, level, awards } = rewards({ ...stats, texts: history.texts, notebooks: history.notebooks }, history.earned)
  const collected = awards.filter(a => a.earned).length
  return <section className="journey" aria-labelledby="journey-title">
    <header className="journey-head"><div><p className="journey-kicker">Study level {level}</p><h2 id="journey-title">My skill goals</h2></div>
      <span className="xp-chip">{xp.toLocaleString('en')} XP</span></header>
    <div className="journey-xp"><progress value={xp % 100} max={100} aria-label="Experience towards next study level" /><span>{100 - xp % 100} XP to level {level + 1}</span></div>
    <div className="ability-grid">{skillIds.map((s,i) => {
      const state = skillStatus(s, history.earned)
      const complete = state.stage === situations.length
      const practiceDays = [...history.earned].filter(k => k.startsWith('skill:day:' + s + ':')).length
      return <article className={'ability ability-' + s} key={s}>
        <header><span className="skill-symbol" aria-hidden="true">{['귀','책','말','글'][i]}</span><h3>{skillName[s]}</h3></header>
        <p className="ability-goal">{complete ? 'All goals in this set completed' : goals[s][state.stage]}</p>
        <div className="ability-track" aria-hidden="true">{situations.map((_,n) => <i key={n} className={n < state.stage ? 'reached' : n === state.stage && state.passed ? 'half' : ''}/>)}</div>
        <p className="ability-count">{state.stage} of {situations.length} goals met{!complete && ' · ' + (2 - state.passed) + ((2 - state.passed) === 1 ? ' situation left' : ' situations left')}</p>
        <small>{practiceDays} logged practice {practiceDays === 1 ? 'day' : 'days'}{s === 'reading' && history.texts > 0 ? ' · ' + history.texts + ' readings finished' : s === 'writing' && history.notebooks > 0 ? ' · ' + history.notebooks + ' units written' : ''}</small>
        {history.check && <small>{history.month} check-in · {ratings[history.check.scores[i]]}</small>}
        <a className="skill-action" href={complete ? '#/year' : '#/skill/' + s}>{complete ? 'Open practice plan' : 'Try a skill check'} <span aria-hidden="true">→</span></a>
      </article>
    })}</div>
    <details className="award-case"><summary>Achievements <span>{collected} / {awards.length}</span></summary>
      <ul>{awards.map(a => <li key={a.name} className={a.earned ? 'earned' : ''}><span aria-hidden="true">{a.earned ? '◆' : '◇'}</span><div><strong>{a.name}</strong><small>{a.earned ? 'Earned · ' : ''}{a.clue}</small></div></li>)}</ul>
    </details>
    <details className="journey-info"><summary>How progress is measured</summary>
      <p>Each skill goal takes two different situations you complete independently. Reading and listening use comprehension questions. For speaking and writing, compare your first attempt with a reference and rate it yourself. Practice days count activity from this update onward. Earlier cards, unit tests, readings and writing units still count towards the study record.</p>
      <p>Earn 1 XP per introduced recognition card, 5 per study day, 10 per passed unit, 5 per skill practised each day and 20 per distinct independent situation. Repeating the same check earns its completion points once. Your study level tracks participation. For a wider sample of your abilities, use your monthly check-in.</p>
    </details>
  </section>
}
