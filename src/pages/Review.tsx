import { useCallback, useEffect, useRef, useState } from 'react'
import { db, getSettings, type Card, type Note, type Settings } from '../db'
import { buildSession, grade, markCompleted, previewIntervals, revive, type Grade, type Session } from '../srs'
import { speak } from '../audio'
import { GrammarChips, PlayBtn } from '../components/Ko'
import { KoreanInput } from '../components/KoreanInput'
import { sameKorean } from './Learn'

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: 1, label: 'Again', cls: 'again' },
  { g: 2, label: 'Hard', cls: 'hard' },
  { g: 3, label: 'Good', cls: 'good' },
  { g: 4, label: 'Easy', cls: 'easy' },
]

function highlight(sentence: string, word: string) {
  // highlight the word stem inside the sentence (verbs: drop 다)
  const stem = word.endsWith('다') && word.length > 1 ? word.slice(0, -1) : word
  const i = sentence.indexOf(stem.length > 1 ? stem.slice(0, Math.max(1, stem.length - 1)) : stem)
  if (i < 0) return <>{sentence}</>
  let end = i
  while (end < sentence.length && /[가-힣]/.test(sentence[end])) end++
  return (
    <>
      {sentence.slice(0, i)}
      <mark>{sentence.slice(i, end)}</mark>
      {sentence.slice(end)}
    </>
  )
}

export function Review({ go }: { go: (r: string) => void }) {
  const [session, setSession] = useState<Session | null>(null)
  const [queue, setQueue] = useState<Card[]>([])
  const [notes, setNotes] = useState<Map<string, Note>>(new Map())
  const [settings, setSettings] = useState<Settings | null>(null)
  const [shown, setShown] = useState(false)
  const [typed, setTyped] = useState('')
  const [intervals, setIntervals] = useState<Record<Grade, string> | null>(null)
  const [done, setDone] = useState(0)
  const repeated = useRef<Set<string>>(new Set())
  const [missed, setMissed] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const started = useRef(Date.now())

  useEffect(() => {
    ;(async () => {
      const [s, ns, st] = await Promise.all([buildSession(), db.notes.toArray(), getSettings()])
      setNotes(new Map(ns.map((n) => [n.id, n])))
      setSession(s)
      setQueue(s.queue)
      setSettings(st)
      if (s.queue.length === 0) await markCompleted()
    })()
  }, [])

  const card = queue[0]
  const note = card ? notes.get(card.noteId) : undefined

  useEffect(() => {
    if (!card) return
    started.current = Date.now()
    setShown(false)
    setTyped('')
    previewIntervals(card).then(setIntervals)
    if (note?.kind === 'letter') speak(note.ex?.ko ?? '')
  }, [card?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const reveal = useCallback(() => {
    if (!note || shown) return
    setShown(true)
    if (note.kind === 'word') speak(note.ex?.ko ?? note.ko)
    else if (note.kind === 'reading') speak(note.ko)
    else if (note.kind === 'grammar' && note.ex) speak(note.ex.ko)
  }, [note, shown])

  const answer = useCallback(
    async (g: Grade) => {
      if (!card || busy) return
      setBusy(true)
      const updated = await grade(card, g, Date.now() - started.current)
      const rest = queue.slice(1)
      const srs = revive(updated.srs)!
      // a miss comes back ONCE, at the end of the session (not over and over); after that it waits for tomorrow
      if (g === 1) {
        if (!repeated.current.has(card.id)) {
          repeated.current.add(card.id)
          rest.push(updated)
        } else setMissed((m) => (m.includes(card.noteId) ? m : [...m, card.noteId]))
      }
      void srs
      setQueue(rest)
      setDone((d) => d + 1)
      if (rest.length === 0) await markCompleted()
      setBusy(false)
    },
    [card, queue, busy],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inInput = (e.target as HTMLElement).tagName === 'INPUT'
      if (!shown && (e.key === ' ' || e.key === 'Enter') && !inInput) {
        e.preventDefault()
        reveal()
      } else if (shown && ['1', '2', '3', '4'].includes(e.key)) {
        answer(Number(e.key) as Grade)
      } else if (shown && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        answer(3)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, reveal, answer])

  if (!session || !settings) return <div className="page">Loading…</div>

  if (!card || !note)
    return (
      <div className="page center">
        <div className="done-big">🎉</div>
        <h2>{done > 0 ? 'Reviews done!' : 'No reviews due right now'}</h2>
        <p className="muted">{done > 0 ? `${done} reviews. Next: your unit.` : 'Next: your unit.'}</p>
        {missed.length > 0 && (
          <div className="card">
            <p className="small">
              Still tricky ({missed.length}): they'll come back tomorrow. Spacing works better than repeating them now.
            </p>
            <div className="chips">
              {missed.map((id) => (
                <span key={id} className="chip" lang="ko">
                  {notes.get(id)?.ko}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="row gap wrap center-x">
          <button className="btn primary big" onClick={() => go('#/next')} autoFocus>Continue →</button>
          <button className="btn ghost" onClick={() => go('#/')}>Dashboard</button>
        </div>
      </div>
    )

  const isNew = !card.srs
  const prod = card.dir === 'prod'
  const total = done + queue.length

  return (
    <div className="page review">
      {session.returnMode && done === 0 && (
        <div className="banner">
          Welcome back! {session.gapDays} days off, no problem. Today is a light session ({session.queue.length} cards, easiest first). The rest is spread over the next days.
        </div>
      )}
      <div className="progress">
        <div className="progress-bar" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
      </div>
      <div className="muted small row between">
        <span>
          {done}/{total}
        </span>
        <span>{isNew ? <span className="tag new">NEW</span> : prod ? <span className="tag">speak / type</span> : <span className="tag">review</span>}</span>
      </div>

      <div className="flashcard">
        {/* FRONT */}
        {note.kind === 'letter' && (
          <>
            <div className="big-ko">{note.ko}</div>
            <p className="muted">What sound does this letter make?</p>
            <PlayBtn text={note.ex?.ko ?? ''} label="▶ hear it in a syllable" />
          </>
        )}
        {note.kind === 'reading' && (
          <>
            <div className="big-ko">{note.ko}</div>
            <p className="muted">Read it aloud. How is it really pronounced?</p>
          </>
        )}
        {note.kind === 'word' && !prod && (
          <>
            <div className="big-ko">{note.ko}</div>
            {note.ex && (
              <div className="sentence-ko" lang="ko">
                {highlight(note.ex.ko, note.ko)} <PlayBtn text={note.ex.ko} />
              </div>
            )}
            {!shown && <p className="muted">What does it mean? Read the sentence too.</p>}
          </>
        )}
        {note.kind === 'grammar' && (
          <>
            <div className="sentence-ko big-sentence" lang="ko">
              {note.ko}
            </div>
            <div className="sentence-en">{note.en}</div>
            <p className="muted">Say the full sentence out loud with the missing part.</p>
          </>
        )}
        {note.kind === 'word' && prod && (
          <>
            <div className="big-en">{note.en}</div>
            {note.ex && <div className="sentence-en">“{note.ex.en}”</div>}
            <p className="muted">Type the Korean word (or say it out loud), then check.</p>
            {!shown && <KoreanInput value={typed} onChange={setTyped} onEnter={reveal} placeholder="type it in Korean, then Enter" showKeyboard={false} />}
          </>
        )}

        {/* BACK */}
        {shown && (
          <div className="answer">
            <hr />
            {note.kind === 'letter' && (
              <>
                <div className="big-en">{note.en}</div>
                <p>{note.info}</p>
              </>
            )}
            {note.kind === 'reading' && (
              <>
                <div className="big-ko">{note.rom}</div>
                <p>
                  {note.en} · <span className="tag">{note.info}</span>
                </p>
                <PlayBtn text={note.ko} label="▶ listen again" />
              </>
            )}
            {note.kind === 'word' && !prod && (
              <>
                <div className="big-en">{note.en}</div>
                {note.ex && <div className="sentence-en">“{note.ex.en}”</div>}
                {note.ex && <PlayBtn text={note.ex.ko} slow label="▶ sentence" />}
                {note.info && <p className="info">{note.info}</p>}
                {note.ex && <GrammarChips text={note.ex.ko} />}
              </>
            )}
            {note.kind === 'grammar' && note.ex && (
              <>
                <div className="big-ko">{note.rom}</div>
                <div className="sentence-ko" lang="ko">
                  {note.ex.ko} <PlayBtn text={note.ex.ko} slow />
                </div>
                <GrammarChips lessonId={note.deck} text={note.info ?? 'Review this rule'} />
              </>
            )}
            {note.kind === 'word' && prod && (
              <>
                <div className="big-ko">
                  {note.ko} <PlayBtn text={note.ko} />
                </div>
                {typed && <p className={sameKorean(typed, note.ko) ? 'ok' : 'bad'}>You typed: {typed} {sameKorean(typed, note.ko) ? '✓ correct' : '✗ compare with the answer'}</p>}
                {note.ex && (
                  <div className="sentence-ko" lang="ko">
                    {highlight(note.ex.ko, note.ko)} <PlayBtn text={note.ex.ko} />
                  </div>
                )}
                {note.info && <p className="info">{note.info}</p>}
              </>
            )}
          </div>
        )}
      </div>

      {!shown ? (
        <button className="btn primary block" onClick={reveal}>
          Show answer <span className="kbd">Space</span>
        </button>
      ) : (
        <div className="grades">
          {GRADES.map(({ g, label, cls }) => (
            <button key={g} className={`btn grade ${cls}`} onClick={() => answer(g)} disabled={busy}>
              <span>{label}</span>
              <span className="small">{intervals?.[g] ?? ''}</span>
              <span className="kbd">{g}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
