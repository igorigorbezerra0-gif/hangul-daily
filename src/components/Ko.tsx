import { speak } from '../audio'
import { grammarTags } from '../grammarTags'
import { useStudiedRules } from '../studiedRules'

/** Korean text you can click to hear. */
export function Ko({ text, className = '', voice }: { text: string; className?: string; voice?: number | 'random' }) {
  return (
    <button type="button" className={`ko ${className}`} lang="ko" onClick={() => speak(text, { voice })} title="Click to listen">
      {text}
    </button>
  )
}

/** Renders a string, making each Korean word clickable. */
export function KoText({ text }: { text: string }) {
  const parts = text.split(/([가-힣]+)/)
  return (
    <>
      {parts.map((p, i) => (/[가-힣]/.test(p) ? <Ko key={i} text={p} /> : <span key={i}>{p}</span>))}
    </>
  )
}

/** ▶ play, plus an optional 🐢 slow version (same voice, 70% speed, pitch preserved). */
export function PlayBtn({ text, voice, label = '▶', slow }: { text: string; voice?: number | 'random'; label?: string; slow?: boolean }) {
  return (
    <span className="play-group">
      <button type="button" className="btn small ghost play" onClick={() => speak(text, { voice })} aria-label="Play audio">
        {label}
      </button>
      {slow && (
        <button type="button" className="btn small ghost play" onClick={() => speak(text, { voice, rate: 0.7 })} aria-label="Play slowly" title="Slow">
          🐢
        </button>
      )}
    </span>
  )
}

/** Links from a sentence to the grammar lessons it uses. */
export function GrammarChips({ text, lessonId }: { text: string; lessonId?: string }) {
  const history = useStudiedRules()
  if (!history || history === 'error') return null
  const tags = lessonId ? (history.grammar.has(lessonId) ? [{ id: lessonId, title: text }] : []) : grammarTags(text, history.grammar)
  if (!tags.length) return null
  return (
    <div className="chips">
      {tags.map((t) => (
        <a key={t.id} className="chip" href={`#/grammar/ref-${t.id}`} onClick={(e) => e.stopPropagation()}>
          📘 {t.title}
        </a>
      ))}
    </div>
  )
}
