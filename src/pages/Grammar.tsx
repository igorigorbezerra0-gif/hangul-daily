import { useEffect, useState } from 'react'
import { today, type Card, type Note } from '../db'
import { grade } from '../srs'
import { speak } from '../audio'
import { GRAMMAR_BY_ID } from '../content'
import { PlayBtn } from '../components/Ko'
import { QuestionView } from './Learn'
import { shuffle } from '../shuffle'
import { cardsOfUnit, getPath, makeQuestions, notesOf, pathOverview, savePath, type Question } from '../progress'

export function Grammar({ id, go }: { id: string; go: (r: string) => void }) {
  const g = GRAMMAR_BY_ID.get(id)
  const [mode, setMode] = useState<'learn' | 'view' | null>(null)
  const [phase, setPhase] = useState<'read' | 'practice' | 'done'>('read')
  const [qs, setQs] = useState<Question[]>([])
  const [qi, setQi] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({})
  const [cards, setCards] = useState<Card[]>([])

  useEffect(() => {
    ;(async () => {
      const ov = await pathOverview()
      const u = [ov.current, ov.ahead].find((x) => x?.unit.id === id)
      const learn = !!u && !u.read
      setMode(learn ? 'learn' : 'view')
      setCards(await cardsOfUnit(id))
    })()
  }, [id])

  const startPractice = async () => {
    const notes = (await notesOf([id])) as Note[]
    // every other sentence: type the missing part yourself
    setQs(shuffle(makeQuestions(notes, notes, 99)).map((q, i) => (i % 2 === 1 ? { ...q, typed: true } : q)))
    setQi(0)
    setPhase('practice')
    window.scrollTo(0, 0)
  }

  const q = qs[qi]
  useEffect(() => {
    if (!q) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      const n = Number(e.key)
      if (n >= 1 && n <= q.options.length) choose(q.options[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const finish = async (ft: Record<string, boolean>) => {
    if (mode === 'learn') {
      for (const c of cards.filter((c) => !c.srs)) await grade(c, ft[c.noteId] ? 3 : 1, 15000)
      const p = await getPath()
      p.units[id] = { ...p.units[id], read: Date.now() }
      p.lastGrammarDay = today()
      await savePath(p)
    }
    setPhase('done')
  }

  const choose = (o: string) => {
    if (chosen || !q) return
    setChosen(o)
    const ok = o === q.answer
    const ft = q.note.id in firstTry ? firstTry : { ...firstTry, [q.note.id]: ok }
    setFirstTry(ft)
    if (q.note.ex) speak(q.note.ex.ko)
    setTimeout(() => {
      setChosen(null)
      // missed: ask it once more at the end
      const again = !ok && qs.filter((x) => x.note.id === q.note.id).length < 2
      if (again) setQs((list) => [...list, { ...q, options: shuffle(q.options) }])
      if (qi + 1 >= qs.length + (again ? 1 : 0)) finish(ft)
      else setQi(qi + 1)
    }, ok ? 900 : 2200)
  }

  if (!g) return <div className="page">Lesson not found.</div>
  if (!mode) return <div className="page">Loading…</div>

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
        <button className="btn primary big" onClick={() => go(mode === 'learn' ? '#/next' : '#/path')} autoFocus>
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
      <div className="pattern" lang="ko">
        {g.pattern}
      </div>

      <section className="card">
        <h3>Why it exists</h3>
        {g.why.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </section>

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
        <h3>When NOT to use it</h3>
        <ul>
          {g.no.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h3>Common mistakes</h3>
        <ul>
          {g.err.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h3>Compare</h3>
        <ul>
          {g.vs.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <button className="btn primary big block" onClick={startPractice}>
        Practice ({g.q.length} sentences) →
      </button>
      {mode === 'view' && (
        <button className="btn ghost block" onClick={() => history.back()}>
          ← Back
        </button>
      )}
    </div>
  )
}
