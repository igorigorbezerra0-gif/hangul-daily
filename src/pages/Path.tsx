import { useEffect, useState } from 'react'
import { checkOpensAt, pathOverview, PASS, type LevelInfo } from '../progress'

export function Path({ go }: { go: (r: string) => void }) {
  const [levels, setLevels] = useState<LevelInfo[] | null>(null)
  useEffect(() => {
    pathOverview().then((o) => setLevels(o.levels))
  }, [])
  if (!levels) return <div className="page">Loading…</div>

  return (
    <div className="page">
      <h1>Your path</h1>
      <p className="muted small">
        Units open one at a time. Each unit: quick check (skip what you know) → learn ~5 words per lesson → unit test ({PASS * 100}% to pass). Each level ends with an exam.
      </p>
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
            <div className="units">
              {l.units.map((u) => {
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
