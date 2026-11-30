import { useEffect, useState } from 'react'
import { checkOpensAt, getPath, pathOverview, PASS, type LevelInfo } from '../progress'
import { db, getSettings, today, type DayLog, type Settings } from '../db'

const STUDY_DAYS_PER_WEEK = 5 // honest planning: not every day

/** Study days still needed for a level: new words at your daily pace + one grammar lesson per day + the exam. */
function daysLeft(l: LevelInfo, perDay: number) {
  let d = 0
  for (const u of l.units) {
    if (u.status === 'passed') continue
    d += u.unit.kind === 'grammar' ? (u.read ? 0.3 : 1) : Math.max(0.3, (u.total - u.introduced) / perDay)
  }
  return Math.ceil(d + (l.examPassed ? 0 : 1))
}

export function Path({ go }: { go: (r: string) => void }) {
  const [levels, setLevels] = useState<LevelInfo[] | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [day, setDay] = useState<DayLog | undefined>()
  const [grammarToday, setGrammarToday] = useState(false)
  useEffect(() => {
    pathOverview().then((o) => setLevels(o.levels))
    getSettings().then(setSettings)
    db.days.get(today()).then(setDay)
    getPath().then((p) => setGrammarToday(p.lastGrammarDay === today()))
  }, [])
  if (!levels || !settings) return <div className="page">Loading…</div>

  const perDay = settings.newPerDay
  let cum = 0
  const eta = new Map<number, { days: number; date: Date }>()
  for (const l of levels) {
    const d = daysLeft(l, perDay)
    cum += d
    eta.set(l.level.n, { days: d, date: new Date(Date.now() + (cum / STUDY_DAYS_PER_WEEK) * 7 * 86400e3) })
  }
  const fmt = (d: Date) => d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="page">
      <h1>Your path</h1>
      <section className="card plan">
        <h3>How much per day</h3>
        <div className="plan-grid">
          <div>
            <strong>Minimum day · 10–15 min</strong>
            <p className="small">Start with reviews, then continue the current lesson. Finish with one sentence of your own, spoken or written. Stop at your time limit and pick up here next time.</p>
          </div>
          <div>
            <strong>Good day · 30–60 min</strong>
            <p className="small">Use one text twice. Listen with the transcript hidden, read to check, then retell it aloud and write a different ending. Add new words if you have time.</p>
          </div>
        </div>
        <div className="today-row small">
          <span>Today: </span>
          <span className={(day?.newCards ?? 0) >= perDay ? 'ok' : ''}>
            {day?.newCards ?? 0}/{perDay} new words
          </span>
          <span> · </span>
          <span className={grammarToday ? 'ok' : ''}>grammar lesson {grammarToday ? '✓' : 'not yet'}</span>
          <span> · </span>
          <span className={day?.completed ? 'ok' : ''}>reviews {day?.completed ? '✓' : 'pending'}</span>
        </div>
        <p className="muted small">
          Each unit: quick check (skip what you know) → lessons of 5 words → unit test ({PASS * 100}% to pass; it opens a few hours after the last new word). Each level ends with an exam. Dates assume {STUDY_DAYS_PER_WEEK} study days a week at {perDay} new words a day; they move when you speed up or pause.
        </p>
      </section>
      <a className="btn" href="#/year">Four-skill practice and monthly check-in →</a>
      <a className="btn" href="#/rules">My studied rules →</a>
      {levels.map((l) => {
        const done = l.units.filter((u) => u.status === 'passed').length
        return (
          <section key={l.level.n} className={`card level-card ${l.locked ? 'locked' : ''}`}>
            <div className="row between">
              <h2>
                {l.locked ? '🔒 ' : l.examPassed ? '✅ ' : ''}Level {l.level.n} · {l.level.title}
              </h2>
              <span className="muted small">
                {done}/{l.units.length} units
              </span>
            </div>
            {!l.examPassed && (
              <div className="muted small level-eta">
                ≈ {eta.get(l.level.n)!.days} study days left · done around {fmt(eta.get(l.level.n)!.date)}
              </div>
            )}
            <div className="units">
              {l.units.filter(u => u.status !== 'locked' || u.read || u.introduced > 0).map((u) => {
                const pct = Math.round((u.introduced / Math.max(1, u.total)) * 100)
                const cls = u.status
                return (
                  <div key={u.unit.id} className={`unit ${cls}`}>
                    <span className="unit-icon">{u.status === 'passed' ? '✓' : u.status === 'current' ? '▶' : u.unit.kind === 'grammar' ? '📘' : '🔒'}</span>
                    <div className="unit-body">
                      <div className="row between">
                        <strong>
                          {u.unit.kind === 'grammar' ? (
                            <a href={`#/grammar/${u.unit.id}`}>📘 {u.unit.title}</a>
                          ) : (
                            u.unit.title
                          )}
                        </strong>
                        <span className="muted small">
                          {u.introduced}/{u.total}
                        </span>
                      </div>
                      {u.status === 'current' && (
                        <>
                          <div className="progress">
                            <div className="progress-bar" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="muted small">
                            {u.unit.kind === 'grammar' && !u.read
                              ? 'Next: grammar lesson'
                              : u.introduced === 0 && !u.pre
                              ? 'Next: quick check'
                              : u.introduced < u.total
                                ? 'Next: learn new words'
                                : checkOpensAt(u) > Date.now()
                                  ? `Unit test opens ${new Date(checkOpensAt(u)).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`
                                  : 'Next: unit test'}
                          </div>
                        </>
                      )}
                    </div>
                    {u.status === 'current' && (
                      <button className="btn primary small" onClick={() => go('#/next')}>
                        Continue
                      </button>
                    )}
                  </div>
                )
              })}
              {l.units.some(u => u.status === 'locked' && !u.read && !u.introduced) && <p className="muted small">Upcoming units appear as you reach them.</p>}
              <div className={`unit exam ${l.examPassed ? 'passed' : l.allUnitsPassed ? 'current' : 'locked'}`}>
                <span className="unit-icon">{l.examPassed ? '✓' : '📝'}</span>
                <div className="unit-body">
                  <strong>Level exam</strong>
                  <div className="muted small">{l.examPassed ? 'Passed' : `Unlocks after all units · ${PASS * 100}% to pass`}</div>
                </div>
                {l.allUnitsPassed && !l.examPassed && (
                  <button className="btn primary small" onClick={() => go('#/next')}>
                    Start
                  </button>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
