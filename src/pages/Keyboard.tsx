import { useEffect, useState } from 'react'
import core from '../../content/decks/core.json'
import hangulDeck from '../../content/decks/hangul.json'
import { KoreanInput } from '../components/KoreanInput'
import { speak } from '../audio'
import { HangulTabs } from '../components/HangulTabs'

const words = [...hangulDeck.letters.map((l) => l[2]), ...core.notes.map((n) => n[0])]
const levels = [
  { name: 'Syllables', list: hangulDeck.letters.map((l) => l[2]) },
  { name: 'Words', list: core.notes.map((n) => n[0]) },
  { name: 'Sentences', list: core.notes.map((n) => n[2]) },
]

export function Keyboard() {
  const [level, setLevel] = useState(0)
  const [target, setTarget] = useState(words[0])
  const [typed, setTyped] = useState('')
  const [count, setCount] = useState(0)
  const [t0, setT0] = useState(Date.now())

  const next = (l = level) => {
    const list = levels[l].list
    setTarget(list[Math.floor(Math.random() * list.length)])
    setTyped('')
  }
  useEffect(() => {
    next(level)
    setCount(0)
    setT0(Date.now())
  }, [level]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (typed.trim() === target) {
      speak(target)
      setCount((c) => c + 1)
      const id = setTimeout(() => next(), 600)
      return () => clearTimeout(id)
    }
  }, [typed]) // eslint-disable-line react-hooks/exhaustive-deps

  const cpm = count ? Math.round(count / ((Date.now() - t0) / 60000)) : 0

  return (
    <div className="page">
      <HangulTabs on="typing" />
      <h1>Korean typing</h1>
      <div className="card">
        <p>
          This box types Hangul from your normal keyboard using the <strong>standard Korean layout (두벌식)</strong>. No setup needed. Consonants are on the left hand, vowels on the right.
          Shift gives the tense consonants (ㄲ ㄸ ㅃ ㅆ ㅉ) and ㅒ ㅖ.
        </p>
        <p className="muted small">
          To type Korean in any app (Claude chat, Google, etc.), add the free Windows Korean keyboard: Settings → Time & language → Language & region → Add a language → Korean. Switch with Win+Space, toggle 한/A with Right Alt. The key positions are the same as here.
        </p>
      </div>
      <div className="tabs">
        {levels.map((l, i) => (
          <button key={l.name} className={`tab ${i === level ? 'on' : ''}`} onClick={() => setLevel(i)}>
            {l.name}
          </button>
        ))}
      </div>
      <div className="flashcard">
        <div className="big-ko typing-target" lang="ko">
          {[...target].map((ch, i) => (
            <span key={i} className={typed[i] === undefined ? '' : typed[i] === ch ? 'ok' : i === typed.length - 1 ? 'pending' : 'bad'}>
              {ch}
            </span>
          ))}
        </div>
        <KoreanInput value={typed} onChange={setTyped} autoFocus placeholder="type here" />
        <div className="row between muted small">
          <span>{count} done</span>
          <span>{cpm} per minute</span>
          <button className="btn small ghost" onClick={() => next()}>
            Skip
          </button>
        </div>
      </div>
    </div>
  )
}
