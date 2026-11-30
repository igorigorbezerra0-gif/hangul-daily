import { shuffle } from '../shuffle'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { db } from '../db'
import { markKnown } from '../srs'
import { updateUnit } from '../progress'
import { speak } from '../audio'
import { COURSE_BANDS, NOTE, SECTIONS, getPlacements, nextTestDate, savePlacement, score, type Outcome, type PlacementResult } from '../placement'

const IDK = "I don't know"

interface Flat {
  s: number
  i: number
}

export function Placement({ go }: { go: (r: string) => void }) {
  const [phase, setPhase] = useState<'intro' | 'test' | 'result'>('intro')
  const [answers, setAnswers] = useState<Record<string, Outcome[]>>({})
  const [pos, setPos] = useState<Flat>({ s: 0, i: 0 })
  const [miss, setMiss] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [result, setResult] = useState<PlacementResult | null>(null)
  const [history, setHistory] = useState<PlacementResult[]>([])

  useEffect(() => {
    getPlacements().then(setHistory)
  }, [])

  const sec = SECTIONS[pos.s]
  const item = sec?.items[pos.i]
  const options = useMemo(() => (item ? [...shuffle([item.a, ...item.d]), IDK] : []), [item])
  const totalItems = SECTIONS.reduce((a, s) => a + s.items.length, 0)
  const doneItems = SECTIONS.slice(0, pos.s).reduce((a, s) => a + s.items.length, 0) + pos.i

  useEffect(() => {
    if (phase === 'test' && item && (sec?.id === 'listening' || item.audio)) setTimeout(() => speak(item.audio ?? item.q, { voice: 'random' }), 200)
  }, [phase, sec?.id, item])

  const finish = useCallback(async (ans: Record<string, Outcome[]>) => {
    const r = score(ans)
    await savePlacement(r)
    setResult(r)
    setHistory(await getPlacements())
    setPhase('result')
  }, [])

  const advance = useCallback(
    (ans: Record<string, Outcome[]>, missCount: number) => {
      setChosen(null)
      const endSection = missCount >= 3 || pos.i + 1 >= sec.items.length
      if (!endSection) return setPos({ s: pos.s, i: pos.i + 1 })
      setMiss(0)
      if (pos.s + 1 >= SECTIONS.length) return finish(ans)
      setPos({ s: pos.s + 1, i: 0 })
    },
    [pos, sec, finish],
  )

  const choose = useCallback(
    (o: string) => {
      if (chosen || !item) return
      const outcome: Outcome = o === item.a ? 'right' : o === IDK ? 'idk' : 'wrong'
      const list = [...(answers[sec.id] ?? [])]
      list[pos.i] = outcome
      const ans = { ...answers, [sec.id]: list }
      setAnswers(ans)
      const m = outcome === 'right' ? 0 : miss + 1
      setMiss(m)
      // highlight the pick briefly; no right/wrong feedback during the test
      setChosen(o)
      setTimeout(() => advance(ans, m), 350)
    },
    [chosen, item, answers, sec, pos, miss, advance],
  )

  useEffect(() => {
    if (phase !== 'test') return
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (n >= 1 && n <= options.length) choose(options[n - 1])
      else if (e.key === 'r' && item && (sec.id === 'listening' || item.audio)) speak(item.audio ?? item.q, { voice: 'random' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, options, choose, item, sec])

  if (phase === 'intro') {
    const last = history[history.length - 1]
    return (
      <div className="page">
        <h1>Placement test</h1>
        <div className="card">
          <p>About 10–12 minutes. Five parts: Hangul reading, vocabulary, listening, grammar, reading. It goes from easy to hard.</p>
          <p className="muted">{NOTE}</p>
          <p className="muted small">Repeat in 30 days to compare results. Use the monthly four-skill check-in for speaking and writing.</p>
          <ul className="small">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <strong>{s.title}</strong> · {s.items.length} questions
              </li>
            ))}
          </ul>
          <button className="btn primary big" onClick={() => setPhase('test')}>
            Start the test
          </button>
        </div>
        {last && <History history={history} />}
      </div>
    )
  }

  if (phase === 'result' && result) return <Result r={result} history={history} go={go} />

  if (!item) return null
  return (
    <div className="page review">
      <div className="progress">
        <div className="progress-bar" style={{ width: `${(doneItems / totalItems) * 100}%` }} />
      </div>
      <div className="muted small row between">
        <span>
          Part {pos.s + 1}/{SECTIONS.length}: {sec.title}
        </span>
        <span>
          {pos.i + 1}/{sec.items.length}
        </span>
      </div>
      <div className="flashcard">
        <p className="muted">{sec.desc}</p>
        {item.audio ? (
          <>
            <p>
              <strong>{item.q}</strong>
            </p>
            <button className="btn big" onClick={() => speak(item.audio!, { voice: 'random' })}>
              🔊 Play <span className="kbd">R</span>
            </button>
          </>
        ) : sec.id === 'listening' ? (
          <button className="btn big" onClick={() => speak(item.q, { voice: 'random' })}>
            🔊 Play <span className="kbd">R</span>
          </button>
        ) : sec.id === 'reading' ? (
          <>
            <div className="sentence-ko passage" lang="ko">
              {item.text}
            </div>
            <p>
              <strong>{item.q}</strong>
            </p>
          </>
        ) : sec.id === 'grammar' ? (
          <div className="sentence-ko big-sentence" lang="ko">
            {item.q}
          </div>
        ) : (
          <div className="big-ko">{item.q}</div>
        )}
        <div className={`options ${options.some((o) => o.length > 22) ? 'one-col' : ''}`}>
          {options.map((o, i) => (
            <button
              key={o}
              className={`btn option ${o === IDK ? 'idk' : ''} ${chosen === o ? 'picked' : ''}`}
              onClick={() => choose(o)}
              lang={/[가-힣]/.test(o) ? 'ko' : undefined}
            >
              <span className="kbd">{i + 1}</span> {o}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small center">No feedback during the test. Results at the end.</p>
    </div>
  )
}

function pct(n: number, d: number) {
  return d ? Math.round((n / d) * 100) : 0
}

function Result({ r, history, go }: { r: PlacementResult; history: PlacementResult[]; go: (r: string) => void }) {
  const [msg, setMsg] = useState('')
  const h = r.sections.hangul
  const canFastLetters = (h.byLevel[1]?.right ?? 0) === (h.byLevel[1]?.total ?? 0) && pct(h.right, h.total) >= 75
  const canFastRules = (h.byLevel[2]?.right ?? 0) === (h.byLevel[2]?.total ?? 0)

  const fastTrack = async () => {
    const cards = await db.cards.toArray()
    const pick = cards.filter((c) => (canFastLetters && c.noteId.startsWith('hl:')) || (canFastRules && c.noteId.startsWith('hr:')))
    const n = await markKnown(pick)
    if (canFastLetters) for (const id of ['h1', 'h2']) await updateUnit(id, { passed: Date.now(), pre: true })
    if (canFastRules) await updateUnit('h3', { passed: Date.now(), pre: true })
    setMsg(`${n} cards marked as known. Hangul units are marked as passed; the cards come back in a few weeks to confirm.`)
  }

  const rows: { label: string; value: string; p: number }[] = [
    { label: 'Hangul reading', value: `${pct(h.right, h.total)}%`, p: pct(h.right, h.total) },
    { label: 'Vocabulary sample', value: `${r.sections.vocab.right}/${r.sections.vocab.total}`, p: pct(r.sections.vocab.right, r.sections.vocab.total) },
    ...(['listening', 'grammar', 'reading'] as const).map((id) => {
      const s = r.sections[id]
      return { label: id[0].toUpperCase() + id.slice(1), value: `${s.right}/${s.total}`, p: pct(s.right, s.total) }
    }),
  ]

  const recs: { t: string; href?: string; label?: string }[] = []
  if (pct(h.right, h.total) < 85)
    recs.push({ t: 'Some Hangul items still need practice. Your path starts there: read the Hangul lesson once (letters, batchim, the 8 sound rules), then the Hangul units drill it with audio.', href: '#/hangul', label: 'Open the Hangul lesson' })
  else recs.push({ t: 'Hangul is solid. Use the fast-track below so you don’t waste reviews on letters.' })
  recs.push({
    t: 'Try the quick check at the start of each unit. Recall the word aloud before looking at the options, then use it in a sentence of your own.',
  })
  if (r.weakGrammar.length) recs.push({ t: `Grammar to fix first: ${r.weakGrammar.slice(0, 4).join(', ')}. These lessons are in your path, in order.` })
  const l = r.sections.listening
  if (pct(l.right, l.total) < pct(r.sections.reading.right, r.sections.reading.total))
    recs.push({ t: 'Your listening is behind your reading: use the Speak page and shadow each sentence (listen → repeat at the same speed).', href: '#/speak', label: 'Speaking practice' })

  return (
    <div className="page">
      <h1>Your result</h1>
      <div className="card center">
        <div className="muted small">Suggested course band · vocabulary and grammar sample</div>
        <div className="level">{COURSE_BANDS[r.levelCode]}</div>
        <div className="muted small">Next test: {nextTestDate(r).toLocaleDateString('en', { day: 'numeric', month: 'short' })}</div>
      </div>
      <div className="card">
        {rows.map((x) => (
          <div key={x.label} className="goal">
            <div className="row between">
              <strong>{x.label}</strong>
              <span className="muted small">{x.value}</span>
            </div>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${x.p}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <h3>What this means for your plan</h3>
        <ul>
          {recs.map((x) => (
            <li key={x.t}>
              {x.t}{' '}
              {x.href && (
                <a className="chip" href={x.href}>
                  {x.label} →
                </a>
              )}
            </li>
          ))}
        </ul>
        {(canFastLetters || canFastRules) && (
          <button className="btn primary" onClick={fastTrack} disabled={!!msg}>
            Fast-track what I already know ({canFastLetters ? 'letters' : ''}
            {canFastLetters && canFastRules ? ' + ' : ''}
            {canFastRules ? 'sound rules' : ''})
          </button>
        )}
        {msg && <p className="ok">{msg}</p>}
      </div>
      {history.length > 1 && <History history={history} />}
      <div className="row gap wrap">
        <button className="btn primary" onClick={() => go('#/')}>
          Go to dashboard
        </button>
        <button className="btn" onClick={() => go('#/review')}>
          Start today’s session
        </button>
      </div>
    </div>
  )
}

function History({ history }: { history: PlacementResult[] }) {
  return (
    <div className="card">
      <h3>History</h3>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Course band</th>
            <th>Vocabulary</th>
            <th>Grammar</th>
          </tr>
        </thead>
        <tbody>
          {[...history].reverse().map((h) => (
            <tr key={h.at}>
              <td>{new Date(h.at).toLocaleDateString()}</td>
              <td>{COURSE_BANDS[h.levelCode]}</td>
              <td>{h.sections.vocab.right}/{h.sections.vocab.total}</td>
              <td>
                {h.sections.grammar.right}/{h.sections.grammar.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
