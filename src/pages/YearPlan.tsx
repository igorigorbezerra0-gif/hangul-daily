import { useEffect, useState } from 'react'
import { db, today } from '../db'
import { checkPrefix, checkKey, isCheckIn, nextTarget, nextVariant, targets, variantCount, ratings, skills, stages, type CheckIn } from '../year'
import { usePassageAudio } from '../usePassageAudio'
import { workshops } from '../workshops'
import data from '../../content/reading.json'

const practice = [
  ['Listen to a short passage twice, then check the transcript.', '#/read'],
  ['Read a short passage and retell it before checking unfamiliar words.', '#/read'],
  ['Shadow a familiar line, then change one detail and say it again.', '#/speak'],
  ['Write three sentences from memory and compare their endings with a model.', '#/write'],
] as const

export function YearPlan() {
  const [month] = useState(() => today().slice(0, 7))
  const [history, setHistory] = useState<Record<string, CheckIn> | null>(null)
  const [stage, setStage] = useState(0)
  const [variant, setVariant] = useState(0)
  const [scores, setScores] = useState<number[]>([-1, -1, -1, -1])
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const audio = usePassageAudio()

  useEffect(() => {
    db.kv.where('key').startsWith(checkPrefix).toArray().then(rows => {
      const past: Record<string, CheckIn> = {}
      for (const { key, value } of rows) {
        if (checkKey(key) && isCheckIn(value)) past[key.slice(checkPrefix.length)] = value
      }
      const current = past[month]
      const target = nextTarget(past, month)
      setStage(target)
      setVariant(current?.variant ?? nextVariant(past, month, target))
      if (current) { setScores(current.scores); setNote(current.note) }
      setHistory(past)
    }).catch(() => setLoadError(true))
  }, [month])

  if (!history) return <div className="page">{loadError ? 'The check-in history could not be opened. Reopen the app to retry.' : 'Loading…'}</div>
  const task = stages[stage]
  const workshop = workshops[stage - stages.length]?.[variant]
  const sample = workshop?.audio ?? task.texts[variant]
  const passage = data.texts.find(t => t.id === sample)!
  const latestMonth = Object.keys(history).filter(m => m <= month).sort().at(-1)
  const latest = latestMonth && history[latestMonth]
  const weakest = latest ? latest.scores.indexOf(Math.min(...latest.scores)) : -1

  async function save() {
    setSaving(true)
    const value = { stage, variant, scores: [...scores], note: note.trim(), updatedAt: Date.now() }
    try {
      await db.kv.put({ key: checkPrefix + month, value })
      setHistory(prev => ({ ...prev, [month]: value }))
      setMessage('Saved on this device. Your progress backup includes this check-in.')
    } catch {
      setMessage('Could not save this check-in. Your answers are still on this screen.')
    } finally { setSaving(false) }
  }

  function chooseTarget(next: number, nextCase: number) {
    audio.stop()
    const saved = history?.[month]
    const restore = saved?.stage === next && (saved.variant ?? nextVariant(history!, month, next)) === nextCase
    setStage(next)
    setVariant(nextCase)
    setScores(restore ? [...saved.scores] : [-1, -1, -1, -1])
    setNote(restore ? saved.note : '')
    setMessage('')
  }

  const exercises = [
    <><p>{workshop?.listenFor ?? 'Listen before looking at the script. Retell the main idea and one detail in your own words.'}</p>
      <div className="row gap wrap">
        <button type="button" className="btn" onClick={() => void audio.play(passage.lines.map(l => l[0]))}>{workshop?.extraClip ? 'Play account 1' : 'Play passage'}</button>
        {workshop?.extraClip && <button type="button" className="btn" onClick={() => void audio.play(workshop.extraClip!.map(l => l[0]))}>Play account 2</button>}
        {audio.line >= 0 && <button type="button" className="btn" onClick={audio.stop}>Stop audio</button>}
      </div>
      <details><summary>Check what you heard</summary>{workshop && <p>{workshop.listenKey}</p>}
        {passage.lines.map(([ko, en], i) => <p key={i}><span lang="ko">{ko}</span><br/><span className="muted">{en}</span></p>)}
        {workshop?.extraClip && <><h3>Second account</h3>{workshop.extraClip.map(([ko, en]) => <p key={ko}><span lang="ko">{ko}</span><br/><span className="muted">{en}</span></p>)}</>}
      </details></>,
    <><p lang="ko" className="year-passage">{workshop?.brief ?? task.read}</p><p>{workshop?.question ?? task.question}</p><details><summary>Check your understanding</summary><p>{workshop?.key ?? task.key}</p></details></>,
    <><p>{workshop?.speak ?? task.speak}</p>{workshop && <details><summary>Take the next turn</summary><p lang="ko">{workshop.followUp}</p><p>Reply aloud before checking.</p><details><summary>What does this reply need?</summary><p>{workshop.repair}</p></details></details>}</>,
    <><p>{workshop?.write ?? task.write}</p><p className="small muted">Write in your notebook or use the evidence box below. Compare after your first attempt.</p><details><summary>Compare with a model</summary>
      {workshop ? <><p className="year-note" lang="ko">{workshop.model}</p><p>{workshop.feedback}</p></>
        : <><p>{task.model.rule}</p><p lang="ko">{task.model.ko}</p><p>{task.model.en}</p></>}</details></>,
  ]

  return <div className="page year-plan">
    <a href="#/path">← Study path</a><h1>My Korean practice plan</h1>
    <p>In year one, work towards handling everyday conversations and messages. Over years two to five, practise explaining decisions, following up and defending a point of view. Your check-ins guide the pace.</p>
    <section className="card">
      <h2>This week</h2>
      <p><strong>10–15 minutes.</strong> Review for five minutes. Use the rest for one short passage or lesson. Finish by saying one new sentence or writing it from memory. Alternate speaking and writing across study days.</p>
      <p><strong>30–60 minutes.</strong> Add a first listen without captions, read to check the details, then tell the story in your own words. Once a week, open a role-play in Speak and answer one turn again with a different detail.</p>
      {weakest >= 0 && <p><strong>From your {latestMonth} check-in · {skills[weakest]}</strong><br/><a href={practice[weakest][1]}>{practice[weakest][0]}</a></p>}
    </section>
    <details className="card home-group">
      <summary>Monthly check-in · {month}</summary>
      <label>Practice target<select className="input" value={stage} disabled={saving} onChange={e => {
        const target = Number(e.target.value)
        chooseTarget(target, nextVariant(history, month, target))
      }}>{targets.map((s, i) => <option key={s.name} value={i}>{s.period} · {s.name}</option>)}</select></label>
      <p className="muted small">These dates are planning goals. The next target is suggested after you do two different situations at the same target in two monthly check-ins, with all four skills rated independent. You can choose a target yourself.</p>
      <p><strong>{workshop?.title ?? passage.title}</strong> · Situation {variant + 1} of {variantCount(stage)}</p>
      <button type="button" className="btn small" disabled={saving} onClick={() => chooseTarget(stage, (variant + 1) % variantCount(stage))}>Try another situation</button>
      <p className="muted small">Try each task before opening the model. Count a script or translation as help. Save one situation per month. Changing the situation starts a fresh attempt.</p>
      <form onSubmit={e => { e.preventDefault(); void save() }}>
        {skills.map((skill, i) => <fieldset key={skill + stage + "/" + variant} className="year-skill" disabled={saving}>
          <legend>{skill}</legend>
          {exercises[i]}
          <label>How did it go?<select required className="input" value={scores[i] < 0 ? '' : scores[i]} onChange={e => {
            const next = [...scores]; next[i] = Number(e.target.value); setScores(next); setMessage('')
          }}><option disabled value="">Choose a result</option>{ratings.map((r, n) => <option value={n} key={r}>{r}</option>)}</select></label>
        </fieldset>)}
        <label>Evidence to compare next month<textarea className="input" rows={3} maxLength={3000} disabled={saving} placeholder="One sentence I wrote, a detail I heard, or a question I struggled to answer…" value={note} onChange={e => { setNote(e.target.value); setMessage('') }}/></label>
        <button className="btn primary" disabled={saving}>{history[month] ? 'Update this month' : 'Save this month'}</button>
        <p role="status">{message}</p>
      </form>
    </details>
    {Object.keys(history).length > 0 && <section className="card"><h2>My check-ins</h2>{Object.entries(history).sort(([a],[b]) => b.localeCompare(a)).map(([m,v]) =>
      <details key={m}><summary>{m} · {targets[v.stage].name}</summary><ul>{skills.map((s,i) => <li key={s}>{s} · {ratings[v.scores[i]]}</li>)}</ul>{v.note && <p className="year-note">{v.note}</p>}</details>
    )}</section>}
    <section className="card"><h2>Between check-ins</h2>
      <p>Pick the skill that needed the most help. Work on one example today, then try a different example tomorrow with the model closed. At the next check-in, record what you could do on your first try.</p>
      <div className="row gap wrap"><a className="btn" href="#/read">Read and listen</a><a className="btn" href="#/speak">Practise a conversation</a><a className="btn" href="#/write">Writing practice</a></div>
    </section>
  </div>
}
