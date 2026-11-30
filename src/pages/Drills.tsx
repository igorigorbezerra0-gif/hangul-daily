import { shuffle } from '../shuffle'
import { useEffect, useMemo, useState } from 'react'
import lesson from '../../content/hangul.json'
import syllables from '../../content/syllables.json'
import hangulDeck from '../../content/decks/hangul.json'
import { speak } from '../audio'
import { markPractice } from '../journey'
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

const ROUND = 10

export function Drills() {
  const [mode, setMode] = useState<Mode>('pairs')
  // a round is a fixed list of questions: it always ends
  const [queue, setQueue] = useState<Q[]>(() => Array.from({ length: ROUND }, () => makeQ('pairs')))
  const [idx, setIdx] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [results, setResults] = useState<{ q: Q; ok: boolean }[]>([])
  const [retry, setRetry] = useState(false)

  const [saveError, setSaveError] = useState(false)
  const q = queue[idx]
  const finished = idx >= queue.length

  const play = (x?: Q) => x?.play && mode !== 'see' && setTimeout(() => speak(x.play!, { voice: 'random' }), 150)

  const startRound = (m = mode, list?: Q[]) => {
    const qs = list ?? Array.from({ length: ROUND }, () => makeQ(m))
    setSaveError(false)
    setQueue(qs)
    setIdx(0)
    setResults([])
    setChosen(null)
    setRetry(!!list)
    play(qs[0])
  }

  useEffect(() => {
    startRound(mode)
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const next = async () => {
    if (!retry && results.length === queue.length && (mode === 'hear' || mode === 'pairs')) {
      try { await markPractice('listening'); setSaveError(false) }
      catch { setSaveError(true) }
    }
    setChosen(null)
    setIdx(idx + 1)
    play(queue[idx + 1])
  }

  const choose = (o: string) => {
    if (chosen || !q) return
    setChosen(o)
    setResults((r) => [...r, { q, ok: o === q.answer }])
    if (q.play && mode === 'see') speak(q.play)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!q) return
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

  const right = results.filter((r) => r.ok).length
  const missed = results.filter((r) => !r.ok).map((r) => r.q)
  const pct = useMemo(() => (results.length ? Math.round((right / results.length) * 100) : 0), [results, right])

  if (finished)
    return (
      <div className="page">
        <HangulTabs on="drills" />
        <div className="card center">
          {saveError && <p role="alert">This practice day could not be saved on this device.</p>}
          <div className="muted small">{retry ? 'Missed ones, round done' : `${TITLES[mode]} · round done`}</div>
          <div className="level">
            {right}/{results.length}
          </div>
          <p className="muted small">{pct >= 80 ? 'Great ear!' : 'Normal at the start: these contrasts take a few days of short practice. Little and often beats one long session.'}</p>
        </div>
        {missed.length > 0 && (
          <div className="card">
            <h3>Missed ({missed.length})</h3>
            <p className="small muted">Listen to each one and its look-alikes, then practice only these once.</p>
            {missed.map((m, k) => (
              <div key={k} className="row gap wrap result-row">
                <strong lang="ko">{m.answer}</strong>
                {m.play && (
                  <button className="btn small" onClick={() => speak(m.play!, { voice: 'random' })}>
                    🔊
                  </button>
                )}
                {m.explain && <span className="muted small">{m.explain}</span>}
              </div>
            ))}
          </div>
        )}
        <div className="row gap wrap">
          {missed.length > 0 && (
            <button className="btn primary" onClick={() => startRound(mode, missed.map((m) => ({ ...m, options: shuffle(m.options) })))}>
              Practice the missed ones ({missed.length})
            </button>
          )}
          <button className="btn" onClick={() => startRound(mode)}>
            New round of {ROUND}
          </button>
          <a className="btn ghost" href="#/next">
            Done
          </a>
        </div>
      </div>
    )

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
        {mode === 'pairs' && 'Rounds of 10. Tip: tense sounds (ㄲ ㄸ ㅃ ㅆ ㅉ) make the vowel a bit higher; aspirated ones (ㅋ ㅌ ㅍ ㅊ) have a puff of air. (Settings: add a second voice for ear training.)'}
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
              {idx + 1 >= queue.length ? 'See results' : 'Next'} <span className="kbd">Enter</span>
            </button>
          </div>
        )}
      </div>
      <p className="muted small center">
        {retry ? 'Missed ones' : 'Round'} · {idx + 1}/{queue.length} · {right} right
      </p>
    </div>
  )
}
