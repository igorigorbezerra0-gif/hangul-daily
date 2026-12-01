import { useEffect, useRef, useState } from 'react'
import { KoreanInput } from '../components/KoreanInput'
import { PlayBtn } from '../components/Ko'
import { loadSentences, saveSentence } from '../journey'
import { matchesSentence, particleFeedback } from '../sentencePractice'
import './Notebook.css'

export function SentencePractice() {
  const [round, setRound] = useState(0)
  return <SentenceRound key={round} restart={() => setRound(n => n + 1)} />
}

function SentenceRound({ restart }: { restart: () => void }) {
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof loadSentences>>>()
  const [index, setIndex] = useState(0)
  const [draft, setDraft] = useState('')
  const [hint, setHint] = useState(false)
  const [result, setResult] = useState<'independent' | 'supported' | 'compare' | null>(null)
  const [independent, setIndependent] = useState(0)
  const [repair, setRepair] = useState<string | null>(null)
  const [rechecked, setRechecked] = useState(false)
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    let active = true
    loadSentences().then(p => { if (active) setPlan(p) }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [])
  useEffect(() => { if (index) heading.current?.focus() }, [index])

  if (!plan) return <div className="page">{error ? <><p>Could not open your practice history.</p><button className="btn" onClick={restart}>Try again</button></> : 'Opening sentence practice…'}</div>
  const task = plan.tasks[index]
  if (!task) return <div className="page workshop">
    <h1 ref={heading} tabIndex={-1}>{index ? 'Sentence round complete' : 'All caught up on these sentences'}</h1>
    {index > 0 && <p>{independent} of {index} matched a target sentence without help on your first try.</p>}
    <p>Supported answers return on a later day. For a longer session, use the writing challenge to respond to a new situation in your own words.</p>
    <div className="row gap wrap"><a className="btn primary" href="#/skill/writing">Try an independent writing challenge</a>
      {index > 0 && <button className="btn" onClick={restart}>Another sentence round</button>}
      <a className="btn" href="#/next">Continue on my path</a></div>
  </div>
  async function check(show: boolean) {
    if (busy.current || result || (!show && !draft.trim())) return
    busy.current = true
    setSaving(true); setError(false)
    const match = !show && matchesSentence(draft, task)
    const recalled = match && !hint
    try {
      const first = await saveSentence(task.id, recalled)
      setResult(recalled && first === 1 ? 'independent' : match ? 'supported' : 'compare')
      if (recalled && first === 1) setIndependent(n => n + 1)
    } catch { setError(true) } finally { setSaving(false); busy.current = false }
  }
  function next() {
    setIndex(i => i + 1); setDraft(''); setHint(false); setResult(null); setError(false); setRepair(null); setRechecked(false)
  }
  return <main className="page workshop"><a href="#/">‹ Home</a><h1>Sentence practice</h1>
    <div className="workshop-progress"><span>Situation {index + 1} of {plan.tasks.length}</span><progress value={index} max={plan.tasks.length} aria-label="Situations completed" /></div>
    <section className="card workshop-prompt">
      {plan.needsFromPlacement(task) && <small className="muted">Focus from your latest placement test</small>}
      <h2 ref={heading} tabIndex={-1}>{task.situation}</h2><p>{task.instruction}</p>
      {!result ? <>
        <KoreanInput value={draft} onChange={setDraft} onEnter={() => void check(false)} placeholder="Write the whole sentence in Korean" showKeyboard={false} />
        {hint ? <p>{task.words}</p> : <button className="btn ghost" disabled={saving} onClick={() => setHint(true)}>Help with the words</button>}
        <div className="row gap wrap"><button className="btn primary" disabled={!draft.trim() || saving} onClick={() => void check(false)}>Check my sentence</button>
          <button className="btn" disabled={saving} onClick={() => void check(true)}>Show a model</button></div>
        {error && <p role="alert">Could not save this attempt. Your answer is still here. Try again.</p>}
      </> : <div className="workshop-feedback" aria-live="polite">
        {repair !== null && !rechecked ? <>
          <strong>Write the sentence again from memory.</strong>
          <KoreanInput value={repair} onChange={setRepair} onEnter={() => { if (repair.trim()) setRechecked(true) }} showKeyboard={false} placeholder="Try the same message again" />
          <button className="btn" disabled={!repair.trim()} onClick={() => setRechecked(true)}>Compare rewrite</button>
        </> : <>
        <strong>{rechecked ? matchesSentence(repair ?? '', task) ? 'Your rewrite matches a target sentence' : 'Compare your rewrite below' : result === 'independent' ? 'Target pattern recalled' : result === 'supported' ? 'Target pattern matched with support' : 'Compare with the target pattern'}</strong>
        {draft.trim() && <p>Your answer · <span lang="ko">{draft}</span></p>}
        <p className="workshop-model"><span lang="ko">{task.models[0]}</span> <PlayBtn text={task.models[0]} /></p>
        {rechecked && <p>Your rewrite · <span lang="ko">{repair}</span></p>}
        {particleFeedback(task, rechecked ? repair ?? '' : draft) && <p>{particleFeedback(task, rechecked ? repair ?? '' : draft)}</p>}
        <p>{task.why}</p>
        {result === 'compare' && draft.trim() && <p className="small muted">Other wording can also be valid. The automatic check covers the requested pattern and a limited set of answers.</p>}
        {result !== 'independent' && !rechecked && <button className="btn" onClick={() => setRepair('')}>Cover the model and rewrite</button>}
        </>}
        <button className="btn primary" onClick={next}>{index + 1 === plan.tasks.length ? 'Finish round' : 'Next situation'}</button>
      </div>}
    </section>
  </main>
}
