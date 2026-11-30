import { useEffect, useMemo, useState } from 'react'
import data from '../../content/reading.json'
import { db, type Card, type Note } from '../db'
import { grade } from '../srs'
import { usePassageAudio } from '../usePassageAudio'
import { speak } from '../audio'
import { GrammarChips, PlayBtn } from '../components/Ko'
import { lookup, type Hit } from '../lookup'
import { shuffle } from '../shuffle'
import { getReads, isTextUnlocked, saveRead, pathOverview } from '../progress'

export interface Text {
  id: string
  after: string
  title: string
  kind: string
  lines: string[][]
  output?: string
  gloss: Record<string, string>
  q: [string, string, string[]][]
}
export const TEXTS = data.texts as unknown as Text[]

export function ReaderList({ go }: { go: (r: string) => void }) {
  const [state, setState] = useState<{ unlocked: Set<string>; reads: Record<string, { at: number; score: number }> } | null>(null)
  useEffect(() => {
    ;(async () => {
      const [ov, reads] = await Promise.all([pathOverview(), getReads()])
      setState({ unlocked: new Set(TEXTS.filter((t) => isTextUnlocked(t.after, ov)).map((t) => t.id)), reads })
    })()
  }, [])
  if (!state) return <div className="page">Loading…</div>
  const available = TEXTS.filter(t => state.unlocked.has(t.id) || state.reads[t.id])
  return (
    <div className="page">
      <h1>Reading</h1>
      <p className="muted small">
        Short texts written with the words and grammar you've already learned. Each one opens when you finish its unit. Tap any word for its meaning; play lines and repeat them out loud (shadowing).
      </p>
      <div className="units">
        {available.length === 0 && <p>Your first reading opens after its vocabulary lesson. <a href="#/next">Continue studying →</a></p>}
        {available.map((t) => {
          const r = state.reads[t.id]
          return (
            <div key={t.id} className={`unit ${r ? 'passed' : 'current'}`}>
              <span className="unit-icon">{r ? '✓' : '📖'}</span>
              <div className="unit-body">
                <strong>{t.title}</strong>
                <div className="muted small">{r ? `Read · ${r.score}/${t.q.length} questions right` : t.kind === 'dialogue' ? 'Dialogue' : 'Story'}</div>
              </div>
              <button className="btn small primary" onClick={() => go(`#/read/${t.id}`)}>
                  {r ? 'Read again' : 'Read'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function Reader({ id, go }: { id: string; go: (r: string) => void }) {
  const t = TEXTS.find((x) => x.id === id)
  const [access, setAccess] = useState<'loading' | 'open' | 'locked' | 'error'>('loading')
  const [notes, setNotes] = useState<Note[]>([])
  const [cards, setCards] = useState<Map<string, Card>>(new Map())
  const [hit, setHit] = useState<Hit | null | undefined>(undefined)
  const [showEn, setShowEn] = useState<Set<number>>(new Set())
  const [allEn, setAllEn] = useState(false)
  const [slow, setSlow] = useState(false)
  const audio = usePassageAudio()
  const playing = audio.line
  const [listenFirst, setListenFirst] = useState(false)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [added, setAdded] = useState<Set<string>>(new Set())

  useEffect(() => {
    let active = true
    Promise.all([getReads(), pathOverview()]).then(([reads, path]) => {
      if (active) setAccess(t && (reads[t.id] || isTextUnlocked(t.after, path)) ? 'open' : 'locked')
    }).catch(() => { if (active) setAccess('error') })
    db.notes.toArray().then(setNotes)
    db.cards.where('dir').equals('recog').toArray().then((cs) => setCards(new Map(cs.map((c) => [c.noteId, c]))))
    return () => { active = false }
  }, [t])

  const options = useMemo(() => (t ? t.q.map(([, a, d]) => shuffle([a, ...d])) : []), [t])

  if (!t) return <div className="page">Text not found.</div>
  if (access === 'loading') return <div className="page">Opening reading…</div>
  if (access === 'error') return <div className="page">Your reading history could not be opened. <a href="#/read">Back to reading</a></div>
  if (access === 'locked') return <div className="page">This reading will open on your path. <a href="#/read">My readings</a></div>
  const rate = slow ? 0.7 : undefined

  const tap = (w: string) => {
    const h = lookup(w, notes, t.gloss)
    setHit(h)
    speak(w.replace(/[^가-힣]/g, ''))
  }

  const answered = Object.keys(answers).length
  const score = t.q.filter(([, a], i) => answers[i] === a).length
  const finished = answered === t.q.length

  const choose = async (i: number, o: string) => {
    if (answers[i]) return
    const next = { ...answers, [i]: o }
    setAnswers(next)
    if (Object.keys(next).length === t.q.length) await saveRead(t.id, t.q.filter(([, a], k) => next[k] === a).length)
  }

  const addToReview = async (n: Note) => {
    const c = cards.get(n.id)
    if (!c || c.srs) return
    await grade(c, 1, 0)
    setAdded(new Set([...added, n.id]))
  }

  return (
    <div className="page reader">
      <div className="muted small">{t.kind === 'dialogue' ? 'Dialogue' : 'Story'}</div>
      <h1>{t.title}</h1>
      <div className="row gap wrap reader-tools">
        <button className="btn primary small" onClick={() => playing >= 0 ? audio.stop() : void audio.play(t.lines.map(l => l[0]), rate)}>
          {playing >= 0 ? 'Stop playback' : '▶ Play all'}
        </button>
        <button className={`btn small ${slow ? 'primary' : ''}`} onClick={() => setSlow(!slow)}>
          🐢 Slow {slow ? 'on' : 'off'}
        </button>
        <button className="btn small" aria-pressed={listenFirst} onClick={() => { setListenFirst(!listenFirst); setHit(undefined) }}>{listenFirst ? 'Show transcript' : 'Hide transcript for listening'}</button>
        <button disabled={listenFirst} className={`btn small ${allEn ? 'primary' : ''}`} onClick={() => setAllEn(!allEn)}>
          EN translation {allEn ? 'on' : 'off'}
        </button>
      </div>
      <p className="muted small">Tip: read a line, tap the words you don't know, play it, then say it out loud at the same speed.</p>

      {listenFirst ? <p className="card">Listen for the main idea and one detail. Answer the questions below, then reveal the transcript to check.</p> : <div className="card text" onClickCapture={() => { if (playing >= 0) audio.stop() }}>
        {t.lines.map(([ko, en, who], i) => (
          <div key={i} className={`line ${playing === i ? 'playing' : ''}`}>
            {who && <span className="speaker">{who}</span>}
            <div className="line-ko" lang="ko">
              {ko.split(' ').map((w, k) => (
                <button key={k} className="word" onClick={() => tap(w)}>
                  {w}
                </button>
              ))}
              <span className="line-tools">
                <button className="btn small ghost" onClick={() => speak(ko, { rate })} aria-label="Play line">
                  ▶
                </button>
                <button className="btn small ghost" onClick={() => setShowEn(new Set(showEn.has(i) ? [...showEn].filter((x) => x !== i) : [...showEn, i]))}>
                  EN
                </button>
              </span>
            </div>
            {(allEn || showEn.has(i)) && <div className="line-en">{en}</div>}
            {(allEn || showEn.has(i)) && <GrammarChips text={ko} />}
          </div>
        ))}
      </div>}

      {hit !== undefined && (
        <div className="popup" onClick={() => setHit(undefined)}>
          <div className="popup-card" onClick={(e) => e.stopPropagation()}>
            {hit ? (
              <>
                <div className="row between">
                  <div>
                    {hit.note?.emoji && <span className="emoji-sm">{hit.note.emoji} </span>}
                    <strong lang="ko" className="popup-word">
                      {hit.word}
                    </strong>
                    {hit.form !== hit.word && (
                      <span className="muted" lang="ko">
                        {' '}
                        ← {hit.form} {hit.extra ?? ''}
                      </span>
                    )}
                  </div>
                  <PlayBtn text={hit.note ? hit.form.split(' / ')[0] : hit.word} slow />
                </div>
                <div className="popup-meaning">{hit.meaning}</div>
                {hit.note?.info && <div className="muted small">{hit.note.info}</div>}
                {hit.note && cards.get(hit.note.id) && !cards.get(hit.note.id)!.srs && !added.has(hit.note.id) && (
                  <button className="btn small primary" onClick={() => addToReview(hit.note!)}>
                    + Add to my reviews
                  </button>
                )}
                {hit.note && (cards.get(hit.note.id)?.srs || added.has(hit.note.id)) && <div className="ok small">In your reviews ✓</div>}
              </>
            ) : (
              <div className="muted">No entry for this word yet. Tap EN to see the line's translation.</div>
            )}
            <button className="btn small ghost" onClick={() => setHit(undefined)}>
              Close
            </button>
          </div>
        </div>
      )}

      <section className="card">
        <h3>Did you understand?</h3>
        {t.q.map(([q, a], i) => (
          <div key={i} className="rq">
            <p>
              <strong>{q}</strong>
            </p>
            <div className="options one-col">
              {options[i].map((o) => (
                <button key={o} className={`btn option ${answers[i] ? (o === a ? 'right' : o === answers[i] ? 'wrong' : '') : ''}`} onClick={() => choose(i, o)}>
                  {o}
                </button>
              ))}
            </div>
          </div>
        ))}
        {finished && (
          <p className={score === t.q.length ? 'ok' : ''}>
            {score}/{t.q.length} right. {score === t.q.length ? 'Great reading!' : 'Re-read the lines with EN on, then try reading it again tomorrow.'}
          </p>
        )}
      </section>
      {finished && t.output && <section className="card"><h3>Put it in your own words</h3><p>{t.output}</p><p className="muted small">Say your answer without the script. Then write it in your notebook and check the endings against the passage.</p></section>}
      <button className="btn primary big block" onClick={() => go('#/next')} disabled={!finished}>
        Continue →
      </button>
    </div>
  )
}
