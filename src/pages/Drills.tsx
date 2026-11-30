import { shuffle } from '../shuffle'
import { useEffect, useMemo, useState } from 'react'
import lesson from '../../content/hangul.json'
import syllables from '../../content/syllables.json'
import hangulDeck from '../../content/decks/hangul.json'
import { speak } from '../audio'
import { HangulTabs } from '../components/HangulTabs'

type Mode = 'see' | 'hear' | 'pairs' | 'rules'

const JAMO_I = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('')
const JAMO_V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('')
const JAMO_F = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

interface Q {
  prompt: string // Korean shown (or played)
  play?: string // text to play
  options: string[]
  answer: string
  explain?: string
}

function makeQ(mode: Mode): Q {
  if (mode === 'see' || mode === 'hear') {
    const s = pick(syllables)
    // distractors: similar syllables (same romanization length or sharing letters)
    const pool = syllables.filter((x) => x.ko !== s.ko && x.rom !== s.rom)
    const similar = shuffle(pool.filter((x) => x.rom[0] === s.rom[0] || x.rom.slice(-1) === s.rom.slice(-1))).slice(0, 3)
    const opts = shuffle([s, ...similar.length === 3 ? similar : shuffle(pool).slice(0, 3)])
    if (mode === 'see') {
      const parts = (k: string) => {
        const c = k.charCodeAt(0) - 0xac00
        const f = c % 28
        return [JAMO_I[Math.floor(c / 588)], JAMO_V[Math.floor((c % 588) / 28)], ...(f ? [JAMO_F[f]] : [])]
      }
      return { prompt: parts(s.ko).join(' + '), play: s.ko, options: opts.map((o) => o.ko), answer: s.ko, explain: `${parts(s.ko).join(' + ')} = ${s.ko}` }
    }
    return { prompt: '', play: s.ko, options: opts.map((o) => o.ko), answer: s.ko }
  }
  if (mode === 'pairs') {
    const p = pick(lesson.minimalPairs)
    const it = pick(p.items)
    return { prompt: '', play: it.ko, options: p.items.map((x) => x.ko), answer: it.ko, explain: p.items.map((x) => `${x.ko} = ${x.en}`).join(' · ') }
  }
  const r = pick(hangulDeck.readings.filter(([ko, pron]) => `[${ko}]` !== pron))
  const [ko, pron, en, rule] = r
  const others = shuffle([...new Set(hangulDeck.readings.map((x) => x[3]).filter((x) => x !== rule))]).slice(0, 3)
  return { prompt: `${ko} → ${pron}`, play: ko, options: shuffle([rule, ...others]), answer: rule, explain: `${ko} ${pron} = ${en} · ${rule}` }
}

const TITLES: Record<Mode, string> = {
  see: 'Build the syllable',
  hear: 'Hear the syllable',
  pairs: 'Minimal pairs (ㄱ/ㅋ/ㄲ…)',
  rules: 'Sound rules',
}

export function Drills() {
  const [mode, setMode] = useState<Mode>('pairs')
  const [q, setQ] = useState<Q>(() => makeQ('pairs'))
  const [chosen, setChosen] = useState<string | null>(null)
  const [score, setScore] = useState({ ok: 0, total: 0 })

  const next = (m = mode) => {
    const nq = makeQ(m)
    setQ(nq)
    setChosen(null)
    if (m !== 'see' && nq.play) setTimeout(() => speak(nq.play!, { voice: 'random' }), 150)
  }

  useEffect(() => {
    setScore({ ok: 0, total: 0 })
    next(mode)
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (o: string) => {
    if (chosen) return
    setChosen(o)
    setScore((s) => ({ ok: s.ok + (o === q.answer ? 1 : 0), total: s.total + 1 }))
    if (q.play && mode === 'see') speak(q.play)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (!chosen && n >= 1 && n <= q.options.length) choose(q.options[n - 1])
      else if (chosen && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        next()
      } else if (e.key === 'r' && q.play) speak(q.play, { voice: 'random' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const pct = useMemo(() => (score.total ? Math.round((score.ok / score.total) * 100) : 0), [score])

  return (
    <div className="page">
      <HangulTabs on="drills" />
      <h1>Listening & reading drills</h1>
      <div className="tabs">
        {(Object.keys(TITLES) as Mode[]).map((m) => (
          <button key={m} className={`tab ${m === mode ? 'on' : ''}`} onClick={() => setMode(m)}>
            {TITLES[m]}
          </button>
        ))}
      </div>
      <p className="muted small">
        {mode === 'pairs' && 'Each play uses a random voice (3 different speakers), so your ear learns the sound, not one person. Tip: tense sounds raise the pitch of the vowel.'}
        {mode === 'hear' && 'Listen and pick the syllable you heard.'}
        {mode === 'see' && 'Put the letters together: which block do they make? You hear it after answering.'}
        {mode === 'rules' && 'Listen. Why does the word sound like this? Pick the rule (the Hangul lesson, section 10, explains each one).'}
      </p>
      <div className="flashcard">
        {q.prompt && <div className="big-ko">{q.prompt}</div>}
        {q.play && mode !== 'see' && mode !== 'rules' && (
          <button className="btn big" onClick={() => speak(q.play!, { voice: 'random' })}>
            🔊 Play again <span className="kbd">R</span>
          </button>
        )}
        <div className="options">
          {q.options.map((o, i) => (
            <button
              key={o + i}
              className={`btn option ${chosen ? (o === q.answer ? 'right' : o === chosen ? 'wrong' : '') : ''}`}
              onClick={() => choose(o)}
              lang={/[가-힣]/.test(o) ? 'ko' : undefined}
            >
              <span className="kbd">{i + 1}</span> {o}
            </button>
          ))}
        </div>
        {chosen && (
          <div className="answer">
            <p className={chosen === q.answer ? 'ok' : 'bad'}>{chosen === q.answer ? 'Correct!' : `It was ${q.answer}`}</p>
            {q.explain && <p className="muted">{q.explain}</p>}
            {mode === 'pairs' && (
              <div className="row gap wrap center-x">
                {q.options.map((o) => (
                  <button key={o} className="btn small" onClick={() => speak(o, { voice: 'random' })}>
                    🔊 {o}
                  </button>
                ))}
              </div>
            )}
            <button className="btn primary" onClick={() => next()}>
              Next <span className="kbd">Enter</span>
            </button>
          </div>
        )}
      </div>
      <p className="muted small center">
        Score: {score.ok}/{score.total} ({pct}%)
      </p>
    </div>
  )
}
