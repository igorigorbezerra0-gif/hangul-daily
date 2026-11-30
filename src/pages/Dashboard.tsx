import { useEffect, useState } from 'react'
import { db, getSettings, isStudied, today, type DayLog, type Settings } from '../db'
import { buildSession, revive, type Session } from '../srs'
import { getPlacements, nextTestDate, type PlacementResult } from '../placement'
import { exportBackup } from '../backup'
import { todayPlan, type PlanItem } from '../progress'
import { nextStep, pathOverview, skipPlacement, stepLabel, stepRoute, updateUnit, type Step, type UnitInfo } from '../progress'

import { SkillPanel } from '../components/SkillPanel'

interface Stats {
  cards: number
  days: number
  units: number
  words: number
  mastered: number
  letters: number
  lettersTotal: number
  wordTotal: number
  monthDays: Map<string, DayLog>
  monthMinutes: number
}

export function Dashboard({ go }: { go: (r: string) => void }) {
  const [session, setSession] = useState<Session | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [last, setLast] = useState<PlacementResult | undefined>()
  const [step, setStep] = useState<Step | null>(null)
  const [unit, setUnit] = useState<UnitInfo | undefined>()
  const [backupDue, setBackupDue] = useState(false)
  const [plan, setPlan] = useState<PlanItem[]>([])

  useEffect(() => {
    ;(async () => {
      const [s, cards, days, st, pl, overview] = await Promise.all([buildSession(), db.cards.toArray(), db.days.toArray(), getSettings(), getPlacements(), pathOverview()])
      const lastTest = pl[pl.length - 1]
      const recog = cards.filter((c) => c.dir === 'recog')
      recog.forEach((c) => (c.srs = revive(c.srs)))
      const wordCards = recog.filter((c) => c.noteId.startsWith('v:') || c.noteId.startsWith('core:'))
      const letterCards = recog.filter((c) => c.noteId.startsWith('hl:'))
      const ym = today().slice(0, 7)
      const monthDays = new Map(days.filter((d) => d.date.startsWith(ym)).map((d) => [d.date, d]))
      const learning = wordCards.filter((c) => c.srs).length
      setStats({
        words: learning,
        cards: recog.filter(c => c.srs).length,
        days: days.filter(isStudied).length,
        units: Object.values(overview.path.units).filter(u => u.passed).length,
        mastered: wordCards.filter((c) => c.srs && c.srs.stability >= 21).length,
        letters: letterCards.filter((c) => c.srs && c.srs.stability >= 4).length,
        lettersTotal: letterCards.length,
        wordTotal: wordCards.length,
        monthDays,
        monthMinutes: Math.round([...monthDays.values()].reduce((a, d) => a + d.seconds, 0) / 60),
      })
      setSession(s)
      setSettings(st)
      setLast(lastTest)
      setStep(await nextStep())
      setUnit(overview.current)
      setPlan(await todayPlan())
      const lb = (await db.kv.get('lastBackup'))?.value as string | undefined
      const nRev = await db.reviews.count()
      setBackupDue(nRev > 20 && (!lb || Date.now() - new Date(lb).getTime() > 7 * 86400e3))
    })()
  }, [])

  if (!session || !stats || !settings || !step) return <div className="page">Loading…</div>

  const label = stepLabel(step)

  // Calendar
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const offset = (first.getDay() + 6) % 7 // Monday first
  const studiedCount = [...stats.monthDays.values()].filter(isStudied).length

  return (
    <div className="page">
      <section className="hero home-hero">
        <div>
          <h1>{now.getHours() < 12 ? '좋은 아침! Good morning' : '안녕하세요!'}</h1>
          <p className="muted">
            Study time · {settings.reminderTime}. A ten-minute session counts.
          </p>
        </div>
        {session.returnMode && (
          <div className="banner">
            Welcome back after {session.gapDays} days. No backlog avalanche: today is a light {session.queue.length}-card session and no new words.
          </div>
        )}
        <div className="continue card">
          <div className="muted small">Next step</div>
          <div className="continue-title">{label.title}</div>
          <div className="muted small">{label.sub}</div>
          <div className="row gap wrap">
            {['done', 'wait'].includes(step.kind) ? (
              <>
                {step.kind === 'done' && step.extraLeft > 0 && step.unit && (
                  <button className="btn primary" onClick={() => go(step.unit!.unit.kind === 'grammar' ? `#/grammar/${step.unit!.unit.id}` : `#/learn/${step.unit!.unit.id}`)}>
                    {step.unit.unit.kind === 'grammar' ? 'Do the lesson now' : 'Learn 5 more'}
                  </button>
                )}
                <button className="btn" onClick={() => go('#/drills')}>
                  Listening drills
                </button>
                <button className="btn ghost" onClick={() => go('#/hangul')}>
                  Hangul lesson
                </button>
              </>
            ) : (
              <button className="btn primary big" onClick={() => go(stepRoute(step))} autoFocus>
                Continue →
              </button>
            )}
            {step.kind === 'precheck' && (
              <button className="btn ghost" onClick={() => updateUnit(step.unit.unit.id, { pre: true }).then(() => go('#/next'))}>
                Skip the check, just learn
              </button>
            )}
            {step.kind === 'grammar' && (
              <button className="btn ghost" onClick={() => go(`#/check/pre/${step.unit.unit.id}`)}>
                I know this: test out
              </button>
            )}
            {step.kind === 'placement' && (
              <button className="btn ghost" onClick={() => skipPlacement().then(() => go('#/next'))}>
                Skip for now
              </button>
            )}
          </div>
        </div>
        {plan.length > 0 && (
          <div className="card today">
            <div className="row between">
              <strong>Today</strong>
              <span className="muted small">
                {plan.filter((p) => !p.bonus && p.done).length}/{plan.filter((p) => !p.bonus).length} essentials done
              </span>
            </div>
            {plan.map((p, k) => (
              <a key={k} className={`todo ${p.done ? 'done' : ''} ${p.href ? '' : 'nolink'}`} href={p.href ?? undefined}>
                <span className="todo-box">{p.done ? '✓' : p.bonus ? '+' : '○'}</span>
                <span className="todo-text">
                  {p.label}
                  {p.detail && <span className="muted small"> · {p.detail}</span>}
                </span>
                {p.bonus && !p.done && <span className="tag">good day</span>}
              </a>
            ))}
          </div>
        )}
        <SkillPanel stats={stats} />
        <a className="card link" href="#/rules"><strong>My studied rules →</strong><span className="muted small">Find an explanation from a lesson you have studied.</span></a>
        <a className="card link" href="#/year"><strong>My Korean practice plan →</strong><span className="muted small">Practise daily situations and track your listening, reading, speaking and writing.</span></a>
        {unit && (
          <button className="card link unit-now" onClick={() => go('#/path')}>
            <div className="row between">
              <strong>Current unit: {unit.unit.title}</strong>
              <span className="muted small">
                {unit.introduced}/{unit.total} learned · see path →
              </span>
            </div>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${(unit.introduced / Math.max(1, unit.total)) * 100}%` }} />
            </div>
          </button>
        )}
      </section>

      {last && nextTestDate(last).getTime() <= Date.now() && step.kind !== 'placement' && (
        <section className="card cta">
          <div>
            <strong>Monthly level test is due</strong>
            <div className="muted small">About 10 minutes. Compare the skills sampled with your previous result.</div>
          </div>
          <button className="btn primary" onClick={() => go('#/test')}>
            Start test
          </button>
        </section>
      )}

      {backupDue && (
        <section className="card cta">
          <div>
            <strong>Back up your progress</strong>
            <div className="muted small">Your progress lives only on this phone/PC. Export a backup to a private location.</div>
          </div>
          <button className="btn" onClick={() => exportBackup().then(() => setBackupDue(false))}>
            Back up now
          </button>
        </section>
      )}

      <details className="card home-group">
        <summary>Practice by skill</summary>
      <section className="grid links">
        <button className="card link" onClick={() => go('#/hangul')}>
          <strong>한글 Hangul lesson</strong>
          <span className="muted small">Letters, sounds, batchim, sound rules</span>
        </button>
        <button className="card link" onClick={() => go('#/drills')}>
          <strong>👂 Listening drills</strong>
          <span className="muted small">Syllables, ㄱ/ㅋ/ㄲ pairs, sound rules</span>
        </button>
        <button className="card link" onClick={() => go('#/write')}>
          <strong>✍️ Notebook</strong>
          <span className="muted small">Write on your phone or in your notebook</span>
        </button>
        <button className="card link" onClick={() => go('#/speak')}>
          <strong>🎤 Speaking</strong>
          <span className="muted small">Record, compare with a model, or practise a role-play</span>
        </button>
        <button className="card link" onClick={() => go('#/read')}>
          <strong>📖 Reading</strong>
          <span className="muted small">Short texts with what you know</span>
        </button>
        <button className="card link" onClick={() => go('#/test')}>
          <strong>📝 Level test</strong>
          <span className="muted small">{last ? `Next: ${nextTestDate(last).toLocaleDateString('en', { day: 'numeric', month: 'short' })}` : 'Not taken yet'}</span>
        </button>
        <button className="card link" onClick={() => go('#/keyboard')}>
          <strong>⌨ Korean typing</strong>
          <span className="muted small">Learn the keyboard layout</span>
        </button>
      </section>
      </details>
      <details className="card home-group">
        <summary>Progress and goals</summary>
      <section className="grid stats">
        <div className="stat">
          <div className="stat-n">{stats.words}/{stats.wordTotal}</div>
          <div className="stat-l">vocabulary entries reviewed</div>
        </div>
        <div className="stat">
          <div className="stat-n">{stats.mastered}</div>
          <div className="stat-l">entries with estimated memory stability of 21+ days</div>
        </div>
        <div className="stat">
          <div className="stat-n">
            {stats.letters}/{stats.lettersTotal}
          </div>
          <div className="stat-l">letters solid</div>
        </div>
        <div className="stat">
          <div className="stat-n">{studiedCount}</div>
          <div className="stat-l">days studied this month · {stats.monthMinutes} min</div>
        </div>
      </section>

      <section className="card">
        <h3>{now.toLocaleString('en', { month: 'long', year: 'numeric' })}</h3>
        <div className="cal">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <div key={i} className="cal-h">
              {d}
            </div>
          ))}
          {Array.from({ length: offset }).map((_, i) => (
            <div key={'e' + i} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const date = today(new Date(now.getFullYear(), now.getMonth(), i + 1))
            const d = stats.monthDays.get(date)
            const cls = isStudied(d) ? 'full' : d && d.reviews > 0 ? 'part' : ''
            return (
              <div key={date} className={`cal-d ${cls} ${date === today() ? 'today' : ''}`} title={d ? `${Math.round(d.seconds / 60)} min · ${d.reviews} reviews` : ''}>
                {i + 1}
              </div>
            )
          })}
        </div>
        <p className="muted small">Missed days don't reset anything. The goal is many study days per month, not a perfect streak.</p>
      </section>

      </details>
    </div>
  )
}
