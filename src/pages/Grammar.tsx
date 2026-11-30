import { useEffect, useState } from 'react'
import { db, today } from '../db'
import { grade } from '../srs'
import { speak } from '../audio'
import { GRAMMAR_BY_ID } from '../content'
import { grammarGuides } from '../grammarGuides'
import { loadStudiedRules } from '../studiedRules'
import { RuleUnavailable } from './RuleLibrary'
import { PlayBtn } from '../components/Ko'
import { QuestionView } from './Learn'
import { shuffle } from '../shuffle'
import { cardsOfUnit, getPath, makeQuestions, notesOf, pathOverview, savePath, type Question } from '../progress'

export function Grammar({ id, go }: { id: string; go: (r: string) => void }) {
  const reference = id.startsWith('ref-')
  return <GrammarLesson key={id} id={reference ? id.slice(4) : id} reference={reference} go={go} />
}

function GrammarLesson({ id, reference, go }: { id: string; reference: boolean; go: (r: string) => void }) {
  const g = GRAMMAR_BY_ID.get(id)
  const [mode, setMode] = useState<'learn' | 'view' | 'locked' | 'error' | null>(null)
  const [showRom, setShowRom] = useState(false)
  const [phase, setPhase] = useState<'read' | 'practice' | 'done'>('read')
  const [qs, setQs] = useState<Question[]>([])
  const [qi, setQi] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({})
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([loadStudiedRules(), reference ? undefined : pathOverview()]).then(([studied, ov]) => {
      if (!active) return
      setShowRom(studied.showRom)
      const learn = [ov?.current, ov?.ahead].some(u => u?.unit.id === id && !u.read)
      setMode(learn ? 'learn' : studied.grammar.has(id) ? 'view' : 'locked')
    }).catch(() => { if (active) setMode('error') })
    return () => { active = false }
  }, [id, reference])

  const startPractice = async () => {
    const notes = await notesOf([id])
    // every other sentence: type the missing part yourself
    setQs(shuffle(makeQuestions(notes, notes, 99)).map((q, i) => (i % 2 === 1 ? { ...q, typed: true } : q)))
    setQi(0)
    setPhase('practice')
    window.scrollTo(0, 0)
  }

  const q = qs[qi]
  useEffect(() => {
    if (!q || phase !== 'practice' || q.typed || saveError) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      const n = Number(e.key)
      if (n >= 1 && n <= q.options.length) choose(q.options[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const finish = async (ft: Record<string, boolean>) => {
    setSaveError(false)
    try {
      if (mode === 'learn') await db.transaction('rw', [db.cards, db.kv, db.reviews, db.days], async () => {
        const p = await getPath()
        if (p.units[id]?.read) return
        const cards = await cardsOfUnit(id)
        for (const c of cards.filter(c => !c.srs)) await grade(c, ft[c.noteId] ? 3 : 1, 15000)
        p.units[id] = { ...p.units[id], read: Date.now() }
        p.lastGrammarDay = today()
        await savePath(p)
      })
      setPhase('done')
    } catch {
      setSaveError(true)
    }
  }

  const choose = (o: string) => {
    if (chosen || !q) return
    setChosen(o)
    const ok = o === q.answer
    const ft = q.note.id in firstTry ? firstTry : { ...firstTry, [q.note.id]: ok }
    setFirstTry(ft)
    if (q.note.ex) speak(q.note.ex.ko)
    setTimeout(() => {
      // missed: ask it once more at the end
      const again = !ok && qs.filter((x) => x.note.id === q.note.id).length < 2
      if (again) setQs((list) => [...list, { ...q, options: shuffle(q.options) }])
      if (qi + 1 >= qs.length + (again ? 1 : 0)) finish(ft)
      else { setChosen(null); setQi(qi + 1) }
    }, ok ? 900 : 2200)
  }

  if (!g || mode === 'locked') return <RuleUnavailable />
  if (!mode) return <div className="page">Loading…</div>
  if (mode === 'error') return <div className="page">Your study history could not be loaded. Reopen this lesson to try again.</div>
  if (saveError) return <div className="page"><p>Your practice could not be saved.</p><button className="btn" onClick={() => finish(firstTry)}>Try saving again</button></div>
  const guide = grammarGuides[id]
  const example = g.ex[guide?.example ?? 0]

  if (phase === 'done') {
    const right = Object.values(firstTry).filter(Boolean).length
    const total = Object.keys(firstTry).length
    return (
      <div className="page center">
        <div className="done-big">📘</div>
        <h2>{g.title}: done</h2>
        <p className="muted">
          {right}/{total} right on the first try.{' '}
          {mode === 'learn' ? 'These sentences now go into your reviews. The unit test opens in a few hours.' : 'Practice only (no progress changed).'}
        </p>
        <a className="btn" href="#/rules">Your rule library</a>{' '}
        <button className="btn primary big" onClick={() => go(mode === 'learn' ? '#/next' : '#/rules')} autoFocus>
          Continue →
        </button>
      </div>
    )
  }

  if (phase === 'practice' && q)
    return (
      <div className="page review">
        <div className="muted small row between">
          <span>
            {g.title} · practice {qi + 1}/{qs.length}
          </span>
          <span className="tag new">GRAMMAR</span>
        </div>
        <div className="progress">
          <div className="progress-bar" style={{ width: `${(qi / qs.length) * 100}%` }} />
        </div>
        <QuestionView q={q} chosen={chosen} onChoose={choose} feedback />
        {chosen && q.note.ex && (
          <p className="center sentence-ko" lang="ko">
            {q.note.ex.ko}
          </p>
        )}
      </div>
    )

  return (
    <div className="page lesson">
      <div className="muted small">{mode === 'learn' ? 'Grammar lesson' : 'Grammar reference'}</div>
      <h1>{g.title}</h1>
      <section className="card">
        <h2>Build one sentence</h2>
        <p>{guide?.idea ?? g.why[0]}</p>
        <p><strong className="sentence-ko" lang="ko">{example[0]}</strong> <PlayBtn text={example[0]} slow /></p>
        {showRom && guide && <p className="muted small">Reading cue · {guide.reading}</p>}
        <p>{example[1]}</p>{guide && <p>{guide.build}</p>}
      </section>
      <div className="pattern" lang="ko">
        {g.pattern}
      </div>

      <details className="card"><summary>How to read the pattern</summary>
        <p>N means a noun, a word for a person, place, or thing. V means an action verb such as “eat.” A means a describing word such as “big.” In Korean, both action words and describing words can take endings.</p>
        <p>A dictionary form ends in 다. Remove that last block to find the stem, the part an ending attaches to. A dash shows the join. Parentheses show a piece that appears only in some forms. Check the last sound of the stem or noun in the table below.</p>
      </details>
      {(guide || g.why.length > 1) && <section className="card">
        <h3>Why it exists</h3>
        {(guide ? g.why : g.why.slice(1)).map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </section>}

      <section className="card">
        <h3>How to form it</h3>
        <div className="table-wrap">
          <table>
            <tbody>
              {g.form.map(([a, b], i) => (
                <tr key={i}>
                  <td>{a}</td>
                  <td lang="ko">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3>Examples</h3>
        <div className="examples">
          {g.ex.map(([ko, en]) => (
            <div key={ko} className="gex">
              <div className="row gap wrap">
                <button className="ko gex-ko" lang="ko" onClick={() => speak(ko)}>
                  {ko}
                </button>
                <PlayBtn text={ko} slow />
              </div>
              <div className="muted">{en}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="card warn">
        {mode === 'learn' && <><h3>When NOT to use it</h3>
        <ul>
          {g.no.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul></>}
        <h3>Common mistakes</h3>
        <ul>
          {g.err.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {mode === 'learn' && <><h3>Compare</h3>
        <ul>
          {g.vs.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul></>}
      </section>

      <button className="btn primary big block" onClick={startPractice}>
        Practice ({g.q.length} sentences) →
      </button>
      <a className="btn ghost block" href="#/rules">Your rule library</a>
    </div>
  )
}
