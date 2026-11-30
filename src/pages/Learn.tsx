import { shuffle } from '../shuffle'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { db, getSettings, today, type Card, type Note } from '../db'
import { grade, type Grade } from '../srs'
import { speak } from '../audio'
import { GrammarChips, PlayBtn } from '../components/Ko'
import { KoreanInput } from '../components/KoreanInput'
import { UNIT_BY_ID, cardsOfUnit, makeQuestions, notesOf, type Question } from '../progress'

/** Which sections of the Hangul lesson explain each Hangul unit. */
const HANGUL_READ: Record<string, [string, string][]> = {
  h1: [['a1', 'How a block is built'], ['a2', 'Basic consonants'], ['a4', 'Basic vowels']],
  h2: [['a3', 'Plain / aspirated / tense'], ['a5', 'Y-vowels'], ['a6', 'ㅐ and ㅔ'], ['a7', 'Compound vowels']],
  h3: [['a9', 'Final consonants'], ['a10', 'Sound-change rules']],
}

export function NoteFace({ note, revealed = true }: { note: Note; revealed?: boolean }) {
  return (
    <div className="noteface">
      {note.emoji && <div className="emoji">{note.emoji}</div>}
      <div className="big-ko">
        {note.ko} <PlayBtn text={note.kind === 'letter' ? note.ex?.ko ?? note.ko : note.ko} />
      </div>
      {note.rom && <div className="pron">{note.rom}</div>}
      {revealed ? <div className="big-en">{note.en}</div> : <div className="big-en guess">{note.emoji ? 'Guess from the picture…' : 'What could it mean?'}</div>}
      {note.ex && note.ex.en && (
        <div className="example-box">
          <div className="sentence-ko" lang="ko">
            {note.ex.ko} <PlayBtn text={note.ex.ko} slow />
          </div>
          {revealed && <div className="sentence-en">{note.ex.en}</div>}
          {revealed && <GrammarChips text={note.ex.ko} />}
        </div>
      )}
      {revealed && note.info && <p className="info">{note.info}</p>}
    </div>
  )
}

export function Learn({ unitId, go }: { unitId: string; go: (r: string) => void }) {
  const unit = UNIT_BY_ID.get(unitId)
  const [items, setItems] = useState<{ note: Note; card: Card }[] | null>(null)
  const [phase, setPhase] = useState<'intro' | 'quiz' | 'done'>('intro')
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [qs, setQs] = useState<Question[]>([])
  const [qi, setQi] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [score, setScore] = useState<Record<string, number>>({})

  useEffect(() => {
    ;(async () => {
      const [cards, notes, s, day] = await Promise.all([cardsOfUnit(unitId), notesOf([unitId]), getSettings(), db.days.get(today())])
      const byNote = new Map(notes.map((n) => [n.id, n]))
      const budget = Math.max(5, s.newPerDay - (day?.newCards ?? 0))
      const fresh = cards
        .filter((c) => c.dir === 'recog' && !c.srs)
        .sort((a, b) => a.order - b.order)
        .slice(0, Math.min(5, budget))
        .map((card) => ({ card, note: byNote.get(card.noteId)! }))
        .filter((x) => x.note)
      setItems(fresh)
    })()
  }, [unitId])

  const cur = items?.[i]
  useEffect(() => {
    if (phase === 'intro' && cur) speak(cur.note.kind === 'letter' ? cur.note.ex?.ko ?? cur.note.ko : cur.note.ko)
  }, [phase, cur])

  const startQuiz = useCallback(async () => {
    if (!items) return
    const pool = await notesOf(UNIT_BY_ID.get(unitId) ? [unitId] : [])
    const notes = items.map((x) => x.note)
    // two questions per word: meaning, then production (letters: sound + listening)
    // round 2: production questions are typed (real writing in Korean, not just choosing)
    const round2 = makeQuestions(notes, pool, 99).map((q) => (q.type === 'prod' ? { ...q, typed: true } : q))
    const mix = shuffle([...makeQuestions(notes, pool, 99), ...round2])
    setQs(mix)
    setQi(0)
    setPhase('quiz')
  }, [items, unitId])

  const nextIntro = () => {
    if (!revealed && items?.[i]?.note.kind === 'word') return setRevealed(true)
    setRevealed(false)
    if (items && i + 1 < items.length) setI(i + 1)
    else startQuiz()
  }

  const q = qs[qi]
  useEffect(() => {
    if (phase === 'quiz' && q?.play && (q.type === 'listen' || q.type === 'cloze')) setTimeout(() => speak(q.play!), 150)
  }, [phase, q])

  const finish = useCallback(
    async (sc: Record<string, number>) => {
      for (const { note, card } of items ?? []) {
        const s = sc[note.id] ?? 0
        const g: Grade = s >= 2 ? 3 : s === 1 ? 2 : 1
        await grade(card, g, 20000)
      }
      setPhase('done')
    },
    [items],
  )

  const choose = (o: string) => {
    if (chosen || !q) return
    setChosen(o)
    const ok = o === q.answer
    const sc = { ...score, [q.note.id]: (score[q.note.id] ?? 0) + (ok ? 1 : 0) }
    setScore(sc)
    speak(q.note.kind === 'letter' ? q.note.ex?.ko ?? q.note.ko : q.note.ko)
    setTimeout(() => {
      setChosen(null)
      if (qi + 1 >= qs.length) finish(sc)
      else setQi(qi + 1)
    }, ok ? 700 : 1600)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'intro' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        nextIntro()
      } else if (phase === 'quiz' && q && (e.target as HTMLElement).tagName !== 'INPUT') {
        const n = Number(e.key)
        if (n >= 1 && n <= q.options.length) choose(q.options[n - 1])
        if (e.key === 'r' && q.play) speak(q.play)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const results = useMemo(() => (items ?? []).map((x) => ({ ...x, s: score[x.note.id] ?? 0 })), [items, score])

  if (!unit) return <div className="page">Unknown unit.</div>
  if (!items) return <div className="page">Loading…</div>
  if (!items.length)
    return (
      <div className="page center">
        <h2>Nothing new to learn in this unit.</h2>
        <button className="btn primary" onClick={() => go('#/next')}>
          Continue →
        </button>
      </div>
    )

  if (phase === 'done')
    return (
      <div className="page">
        <h1>Learned {items.length} new {items[0].note.kind === 'letter' ? 'letters' : 'words'} ✓</h1>
        <div className="card">
          {results.map(({ note, s }) => (
            <div key={note.id} className="row between result-row">
              <span>
                {note.emoji} <strong lang="ko">{note.ko}</strong> · {note.en}
              </span>
              <span className={s >= 2 ? 'ok' : 'bad'}>{s >= 2 ? 'got it' : s === 1 ? 'shaky: comes back soon' : 'comes back in a minute'}</span>
            </div>
          ))}
        </div>
        <button className="btn primary big block" onClick={() => go('#/next')} autoFocus>
          Continue →
        </button>
      </div>
    )

  return (
    <div className="page review">
      <div className="muted small row between">
        <span>
          {unit.title} · {phase === 'intro' ? `new ${i + 1}/${items.length}` : `practice ${qi + 1}/${qs.length}`}
        </span>
        <span className="tag new">LEARN</span>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${phase === 'intro' ? ((i + 1) / items.length) * 50 : 50 + (qi / Math.max(1, qs.length)) * 50}%` }} />
      </div>
      {phase === 'intro' && i === 0 && !revealed && HANGUL_READ[unitId] && (
        <div className="banner">
          📖 First, read the explanation for these {unitId === 'h3' ? 'rules' : 'letters'} (2–3 min):{' '}
          {HANGUL_READ[unitId].map(([id, label]) => (
            <a key={id} className="chip" href={`#/hangul/${id}`}>
              {label}
            </a>
          ))}
        </div>
      )}
      {phase === 'intro' && cur && (
        <>
          <div className="flashcard">
            <NoteFace note={cur.note} revealed={revealed || cur.note.kind !== 'word'} />
          </div>
          <p className="muted small center">{revealed ? 'Say the word and the sentence out loud once (use 🐢 to hear it slowly).' : 'Listen, read the sentence, and guess the meaning before revealing.'}</p>
          <button className="btn primary block" onClick={nextIntro}>
            {!revealed && cur.note.kind === 'word' ? 'Show meaning' : i + 1 < items.length ? 'Next' : 'Practice these'} <span className="kbd">Space</span>
          </button>
        </>
      )}
      {phase === 'quiz' && q && <QuestionView q={q} chosen={chosen} onChoose={choose} feedback />}
    </div>
  )
}

/** Same answer when spacing / punctuation differ; any variant of "아빠 / 아버지" counts. */
export function sameKorean(typed: string, answer: string) {
  const norm = (x: string) => x.replace(/[^가-힣a-zA-Z0-9]/g, '')
  const t = norm(typed)
  return !!t && [answer, ...answer.split(' / ')].some((v) => norm(v) === t)
}

function TypedAnswer({ q, chosen, onChoose }: { q: Question; chosen: string | null; onChoose: (o: string) => void }) {
  const [val, setVal] = useState('')
  const submit = () => {
    if (chosen) return
    onChoose(sameKorean(val, q.answer) ? q.answer : val.trim() || '—')
  }
  return (
    <div className="typed">
      <KoreanInput value={val} onChange={setVal} onEnter={submit} placeholder="Type in Korean" showKeyboard={false} autoFocus />
      {!chosen ? (
        <button className="btn primary" onClick={submit}>
          Check <span className="kbd">Enter</span>
        </button>
      ) : chosen === q.answer ? (
        <p className="ok">Correct! {q.answer}</p>
      ) : (
        <p className="bad">
          Answer: <span lang="ko">{q.answer}</span>
        </p>
      )}
    </div>
  )
}

export function QuestionView({ q, chosen, onChoose, feedback, idk }: { q: Question; chosen: string | null; onChoose: (o: string) => void; feedback?: boolean; idk?: string }) {
  const label =
    q.note.kind === 'letter'
      ? q.type === 'listen'
        ? 'Which letter makes this sound?'
        : 'What sound does it make?'
      : q.note.kind === 'reading'
        ? 'Why does it sound like this? (listen first)'
        : q.typed
          ? q.note.kind === 'grammar'
            ? 'Type the missing part in Korean'
            : 'Type it in Korean'
          : { recog: 'What does it mean?', listen: 'Listen. What does it mean?', prod: 'How do you say it in Korean?', cloze: 'Which word completes the sentence?' }[q.type]
  const opts = idk ? [...q.options, idk] : q.options
  return (
    <div className="flashcard">
      <p className="muted">{label}</p>
      {q.type === 'listen' ? (
        <button className="btn big" onClick={() => q.play && speak(q.play)}>
          🔊 Play <span className="kbd">R</span>
        </button>
      ) : q.type === 'cloze' ? (
        <>
          <div className="sentence-ko big-sentence" lang="ko">
            {q.prompt}
          </div>
          {q.note.ex && <div className="sentence-en">{q.note.ex.en}</div>}
        </>
      ) : q.type === 'prod' ? (
        <div className="big-en">
          {q.note.emoji} {q.prompt}
        </div>
      ) : (
        <div className="big-ko">{q.prompt}</div>
      )}
      {q.typed ? (
        <TypedAnswer q={q} chosen={chosen} onChoose={onChoose} />
      ) : (
      <div className={`options ${opts.some((o) => o.length > 22) ? 'one-col' : ''}`}>
        {opts.map((o, k) => (
          <button
            key={o + k}
            className={`btn option ${o === idk ? 'idk' : ''} ${chosen && feedback ? (o === q.answer ? 'right' : o === chosen ? 'wrong' : '') : chosen === o ? 'picked' : ''}`}
            onClick={() => onChoose(o)}
            lang={/[가-힣]/.test(o) ? 'ko' : undefined}
          >
            <span className="kbd">{k + 1}</span> {o}
          </button>
        ))}
      </div>
      )}
      {chosen && feedback && chosen !== q.answer && (
        <p className="muted">
          <span lang="ko">{q.note.ko}</span> = {q.note.en}
        </p>
      )}
    </div>
  )
}
