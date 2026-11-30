import { useEffect, useRef, useState } from 'react'
import { KoreanInput } from '../components/KoreanInput'
import { PlayBtn } from '../components/Ko'
import { UNIT_BY_ID } from '../progress'
import type { loadWorkshop } from '../writingProgress'
import { compareWriting, sessionSize } from '../writingWorkshop'
import './Notebook.css'

type Go = (route: string) => void
type Workshop = Awaited<ReturnType<typeof loadWorkshop>>
type UnitRow = Workshop['rows'][number]
type RoundItem = Workshop['items'][number]

function useWorkshop(unitId?: string) {
  const [data, setData] = useState<Workshop | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    setFailed(false)
    async function load() {
      const { loadWorkshop } = await import('../writingProgress')
      const workshop = await loadWorkshop(unitId)
      if (active) setData(workshop)
    }
    load().catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [unitId, attempt])
  return { data, failed, retry: () => retry(n => n + 1) }
}

function Loading({ failed, retry }: { failed: boolean; retry: () => void }) {
  return <div className="page">{failed ? <><p role="alert">Your notebook could not be opened.</p><button className="btn" onClick={retry}>Try again</button></> : 'Opening notebook…'}</div>
}

function unitStatus(row: UnitRow) {
  if (row.pending) return `${row.pending} ${row.pending === 1 ? 'item' : 'items'} to revisit`
  return row.completedAt ? `Last practiced ${new Date(row.completedAt).toLocaleDateString()}` : 'Ready for your first writing session'
}

export function NotebookList({ go }: { go: Go }) {
  const { data, failed, retry } = useWorkshop()
  if (!data) return <Loading failed={failed} retry={retry} />
  const [first, ...others] = data.rows
  return <div className="page workshop">
    <h1>Writing workshop</h1>
    <p className="muted">Write from memory on your phone or on paper. Each session has up to {sessionSize} prompts from one unit.</p>
    {first ? <>
      <section className="card">
        <h2>{first.unit.title}</h2>
        <p>{unitStatus(first)}</p>
        <button className="btn primary" onClick={() => go(`#/write/${first.unit.id}`)}>Start writing</button>
      </section>
      {others.length > 0 && <details>
        <summary>Choose another unit ({others.length})</summary>
        <ul className="workshop-units">{others.map(row => <li key={row.unit.id}>
          <a href={`#/write/${row.unit.id}`}>{row.unit.title}</a>
          <span className="small muted">{unitStatus(row)}</span>
        </li>)}</ul>
      </details>}
    </> : <section className="card">
      <h2>Your first writing session</h2>
      <p>Finish learning a unit on the study path to open its workshop.</p>
      <a className="btn" href="#/path">Go to study path</a>
    </section>}
  </div>
}

type Mode = 'type' | 'paper'

function WritingRound({ unitId, mode, setMode, restart, go }: {
  unitId: string; mode: Mode; setMode: (m: Mode) => void; restart: () => void; go: Go
}) {
  const { data, failed, retry } = useWorkshop(unitId)
  const [answers, setAnswers] = useState<{ item: RoundItem; again: boolean }[]>([])
  const [draft, setDraft] = useState('')
  const [revealed, setRevealed] = useState<'attempt' | 'help' | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const busy = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (answers.length) heading.current?.focus() }, [answers.length])

  if (!data) return <Loading failed={failed} retry={retry} />
  const row = data.rows.find(r => r.unit.id === unitId)
  if (!row || !data.items.length) return <div className="page workshop">
    <h1>Writing workshop</h1>
    <p>{!UNIT_BY_ID.has(unitId) ? 'This unit could not be found.' : row ? 'This unit has no writing prompts yet.' : 'Finish learning this unit on the study path to open its workshop.'}</p>
    <a className="btn" href="#/write">Back to notebook</a>
  </div>

  const item = data.items[answers.length]
  if (!item) {
    const missed = answers.filter(a => a.again)
    return <div className="page workshop">
      <h1 ref={heading} tabIndex={-1}>Session complete</h1>
      <p>{row.unit.title} · {answers.length} prompts practiced</p>
      <section className="card">
        <h2>{missed.length ? 'For your next practice' : 'Your self-check'}</h2>
        <p>{missed.length ? 'Cover each model and write it once more from memory. These items get priority in your next session.' : 'You marked every response as recalled.'}</p>
        {missed.length > 0 && <ul className="workshop-recap">{missed.map(({ item: p }) => <li key={p.noteId}>
          <span>{p.cue}</span><strong lang="ko">{p.model}</strong>
        </li>)}</ul>}
      </section>
      <div className="row gap wrap">
        <button className="btn primary" onClick={() => go('#/next')}>Continue on my path</button>
        <button className="btn" onClick={restart}>Start another session</button>
        <a href="#/write">Choose a unit</a>
      </div>
    </div>
  }

  const canReveal = mode === 'paper' || !!draft.trim()
  const last = answers.length + 1 === data.items.length
  async function rate(again: boolean) {
    if (busy.current || !revealed) return
    busy.current = true
    setSaving(true)
    setSaveError(false)
    try {
      const { saveWritingStep } = await import('../writingProgress')
      await saveWritingStep(unitId, item, again, last)
      setAnswers([...answers, { item, again }])
      setDraft('')
      setRevealed(null)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
      busy.current = false
    }
  }

  return <div className="page workshop">
    <a className="small" href="#/write">‹ Notebook</a>
    <h1>{row.unit.title}</h1>
    <div className="workshop-progress">
      <span>Prompt {answers.length + 1} of {data.items.length}</span>
      <progress aria-label="Prompts completed" max={data.items.length} value={answers.length} />
    </div>
    <section className="card workshop-prompt" key={item.noteId}>
      {item.retry && <span className="small muted">From earlier practice</span>}
      <h2 ref={heading} tabIndex={-1}>{item.title}</h2>
      <p className="workshop-cue">{item.cue}</p>
      {item.context && <p>{item.context}</p>}
      {item.audio && <PlayBtn text={item.audio} label="Listen" slow />}
      {!revealed ? <>
        <fieldset className="workshop-modes">
          <legend>Where are you writing?</legend>
          {(['type', 'paper'] as const).map(m => <label key={m}>
            <input type="radio" name="writing-mode" checked={mode === m} onChange={() => setMode(m)} />
            {m === 'type' ? 'Type here' : 'On paper'}
          </label>)}
        </fieldset>
        {mode === 'type'
          ? <KoreanInput value={draft} onChange={setDraft} placeholder="Your answer in Korean" showKeyboard={false}
              onEnter={() => { if (canReveal) setRevealed('attempt') }} />
          : <p>Write your response in your notebook before you compare.</p>}
        <div className="row gap wrap">
          <button className="btn primary" disabled={!canReveal} onClick={() => setRevealed('attempt')}>{mode === 'type' ? 'Compare my answer' : 'I wrote it · compare'}</button>
          <button className="btn ghost" onClick={() => setRevealed('help')}>I need the model</button>
        </div>
      </> : <div className="workshop-feedback" aria-live="polite">
        {mode === 'type' && draft.trim() && <div><span className="small muted">Your writing</span><p lang="ko">{draft}</p></div>}
        <div><strong>{item.personal || item.format === 'translate' ? 'One possible model' : 'Model answer'}</strong>
          <p className="workshop-model" lang="ko">{item.model}</p>{item.meaning && <span className="small muted">{item.meaning}</span>}
        </div>
        {revealed === 'attempt' && mode === 'type' && <p>{compareWriting(draft, item)}</p>}
        {revealed === 'attempt' && mode === 'paper' && <p>Compare your handwritten response with the model and choose your own rating.</p>}
        <p>{item.check}</p>
        {revealed === 'help' && <p>Cover the model and try writing it once. You can revisit it in your next session.</p>}
        <div className="row gap wrap">
          {revealed === 'attempt' && <button className="btn primary" disabled={saving} onClick={() => rate(false)}>I recalled it</button>}
          <button className="btn" disabled={saving} onClick={() => rate(true)}>Keep for practice</button>
        </div>
        {saveError && <p role="alert">Your rating could not be saved. Select it again to retry.</p>}
      </div>}
    </section>
  </div>
}

export function Notebook({ unitId, go }: { unitId: string; go: Go }) {
  const [round, setRound] = useState(0)
  const [mode, setMode] = useState<Mode>('type')
  return <WritingRound key={unitId + '/' + round} unitId={unitId} go={go} mode={mode} setMode={setMode} restart={() => setRound(r => r + 1)} />
}
