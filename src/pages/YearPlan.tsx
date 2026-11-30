import { useEffect, useState } from 'react'
import { db, today } from '../db'
import { checkPrefix, checkKey, isCheckIn, ratings, skills, stages, type CheckIn } from '../year'
import { usePassageAudio } from '../usePassageAudio'
import data from '../../content/reading.json'

const practice = [
  ['Listen to a short passage twice, then check the transcript.', '#/read'],
  ['Read a short passage and retell it before checking unfamiliar words.', '#/read'],
  ['Shadow a familiar line, then change one detail and say it again.', '#/speak'],
  ['Write three sentences from memory and compare their endings with a model.', '#/write'],
] as const

function monthNumber(month: string) {
  const [year, m] = month.split('-').map(Number)
  return year * 12 + m - 1
}

export function YearPlan() {
  const [month] = useState(() => today().slice(0, 7))
  const [history, setHistory] = useState<Record<string, CheckIn> | null>(null)
  const [stage, setStage] = useState(0)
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
      const first = Object.keys(past).filter(m => m <= month).sort()[0] ?? month
      setStage(current?.stage ?? Math.min(3, Math.floor((monthNumber(month) - monthNumber(first)) / 3)))
      if (current) { setScores(current.scores); setNote(current.note) }
      setHistory(past)
    }).catch(() => setLoadError(true))
  }, [month])

  if (!history) return <div className="page">{loadError ? 'The check-in history could not be opened. Reopen the app to retry.' : 'Loading…'}</div>
  const task = stages[stage]
  const first = Object.keys(history).filter(m => m <= month).sort()[0] ?? month
  const sample = task.texts[(monthNumber(month) - monthNumber(first)) % 3]
  const passage = data.texts.find(t => t.id === sample)!
  const latestMonth = Object.keys(history).filter(m => m <= month).sort().at(-1)
  const latest = latestMonth && history[latestMonth]
  const weakest = latest ? latest.scores.indexOf(Math.min(...latest.scores)) : -1

  async function save() {
    setSaving(true)
    const value = { stage, scores: [...scores], note: note.trim(), updatedAt: Date.now() }
    try {
      await db.kv.put({ key: checkPrefix + month, value })
      setHistory(prev => ({ ...prev, [month]: value }))
      setMessage('Saved on this device. Your progress backup includes this check-in.')
    } catch {
      setMessage('Could not save this check-in. Your answers are still on this screen.')
    } finally { setSaving(false) }
  }

  const exercises = [
    <><p>Listen once without the script. Give the main idea and one detail. Replay once if needed.</p>
      <button className="btn" onClick={() => audio.line >= 0 ? audio.stop() : void audio.play(passage.lines.map(l => l[0]))}>{audio.line >= 0 ? 'Stop audio' : 'Play passage'}</button>
      <details><summary>Check what you heard</summary>{passage.lines.map(([ko, en], i) => <p key={i}><span lang="ko">{ko}</span><br/><span className="muted">{en}</span></p>)}</details>
      {stage >= 2 && <p className="muted small">On a longer day, repeat with an unfamiliar conversation from the Online King Sejong Institute. Note which speaker and detail you understood.</p>}</>,
    <><p lang="ko" className="year-passage">{task.read}</p><p>{task.question}</p><details><summary>Check the meaning</summary><p>{task.key}</p></details></>,
    <p>{task.speak}</p>,
    <><p>{task.write}</p><details><summary>Writing help and example</summary><p>{task.model.rule}</p><p lang="ko">{task.model.ko}</p><p>{task.model.en}</p>
      {task.model.source && <a href={task.model.source} target="_blank" rel="noreferrer">Korean Basic Dictionary ↗</a>}</details></>,
  ]

  return <div className="page year-plan">
    <a href="#/path">← Study path</a><h1>My year in Korean</h1>
    <p>Work towards holding a conversation, following a short passage and writing connected messages about familiar topics.</p>
    <section className="card">
      <h2>This week</h2>
      <p><strong>10–15 minutes.</strong> Review for five minutes. Use the rest for one short passage or lesson. Finish by saying one new sentence or writing it from memory. Alternate speaking and writing across study days.</p>
      <p><strong>30–60 minutes.</strong> Add a first listen without captions, read to check the details, then tell the story in your own words. Once a week, take a familiar topic into a conversation and ask a follow-up question.</p>
      {weakest >= 0 && <p><strong>From your {latestMonth} check-in · {skills[weakest]}</strong><br/><a href={practice[weakest][1]}>{practice[weakest][0]}</a></p>}
    </section>
    <section className="card">
      <h2>Monthly check-in · {month}</h2>
      <label>Practice target<select className="input" value={stage} disabled={saving} onChange={e => {
        audio.stop(); setStage(Number(e.target.value)); setScores([-1,-1,-1,-1]); setNote(''); setMessage('')
      }}>{stages.map((s, i) => <option key={s.name} value={i}>Months {s.months} · {s.name}</option>)}</select></label>
      <p className="muted small">Choose a target you are ready to try. Try each task in Korean before opening the model. Using a script, translation or someone’s prompt counts as help. You can revisit a target after a break.</p>
      <form onSubmit={e => { e.preventDefault(); void save() }}>
        {skills.map((skill, i) => <fieldset key={skill + stage} className="year-skill" disabled={saving}>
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
    </section>
    {Object.keys(history).length > 0 && <section className="card"><h2>My check-ins</h2>{Object.entries(history).sort(([a],[b]) => b.localeCompare(a)).map(([m,v]) =>
      <details key={m}><summary>{m} · {stages[v.stage].name}</summary><ul>{skills.map((s,i) => <li key={s}>{s} · {ratings[v.scores[i]]}</li>)}</ul>{v.note && <p className="year-note">{v.note}</p>}</details>
    )}</section>}
    <section className="card"><h2>Beyond the course</h2>
      <p>These are personal practice targets. The built-in lessons go through pre-intermediate topics. For a harder test, use a new speaker or text and see how much you can understand and explain on the first try.</p>
      <a href="https://www.iksi.or.kr/lms/main/main.do" target="_blank" rel="noreferrer">Online King Sejong Institute · Korean courses ↗</a>
    </section>
  </div>
}
