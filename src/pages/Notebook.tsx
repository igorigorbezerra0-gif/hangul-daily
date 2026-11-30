import { useEffect, useState } from 'react'
import { db, today, type Note } from '../db'
import { GRAMMAR_BY_ID, type Unit } from '../content'
import { PlayBtn } from '../components/Ko'
import { notesOf, pathOverview, UNIT_BY_ID, isLearned, type LevelInfo } from '../progress'

interface Item {
  prompt: string
  play?: string
  answer?: string
}
interface Task {
  title: string
  how: string
  items: Item[]
}

/** Builds notebook tasks from what the unit taught (stable for each unit). */
export function makeTasks(unit: Unit, notes: Note[]): Task[] {
  const letters = notes.filter((n) => n.kind === 'letter')
  const readings = notes.filter((n) => n.kind === 'reading')
  const words = notes.filter((n) => n.kind === 'word' && n.ex?.ko)
  const grammar = notes.filter((n) => n.kind === 'grammar' && n.ex)
  if (letters.length)
    return [
      { title: 'Write each letter 5 times', how: 'Say its sound out loud every time you write it. Follow the stroke order: top to bottom, left to right.', items: letters.map((n) => ({ prompt: `${n.ko}  (${n.en})`, play: n.ex?.ko })) },
      { title: 'Syllable dictation', how: 'Play, write the syllable you hear, then check.', items: letters.filter((_, i) => i % 2 === 0).slice(0, 8).map((n, i) => ({ prompt: `#${i + 1}`, play: n.ex?.ko, answer: n.ex?.ko })) },
    ]
  if (readings.length)
    return [
      { title: 'Word dictation', how: 'Play, write the word as it is SPELLED, then check.', items: readings.slice(0, 8).map((n, i) => ({ prompt: `#${i + 1}`, play: n.ko, answer: n.ko })) },
      { title: 'Write the real pronunciation', how: 'Next to each word, write how it sounds in Hangul brackets, like 입니다 → [임니다]. Then check.', items: readings.slice(0, 8).map((n) => ({ prompt: n.ko, play: n.ko, answer: `${n.rom} · ${n.info}` })) },
    ]
  if (grammar.length) {
    const g = GRAMMAR_BY_ID.get(unit.id)
    return [
      { title: 'Write it in Korean', how: `Use ${g?.pattern ?? 'the pattern'}. Write the whole sentence, then check and correct in another color.`, items: grammar.slice(0, 5).map((n) => ({ prompt: n.en, play: n.ex!.ko, answer: n.ex!.ko })) },
      { title: 'About your life', how: `Write 3 TRUE sentences about yourself using ${g?.pattern ?? 'this pattern'}. Short and simple is perfect.`, items: [{ prompt: 'Example: ' + (g?.ex[0]?.[0] ?? '') + ' — ' + (g?.ex[0]?.[1] ?? '') }] },
    ]
  }
  return [
    { title: 'Dictation', how: 'Play each sentence (🐢 if needed), write it, then check and correct in another color.', items: words.slice(0, 4).map((n, i) => ({ prompt: `#${i + 1}`, play: n.ex!.ko, answer: n.ex!.ko })) },
    { title: 'Write it in Korean', how: 'Translate into Korean. Then check: small differences (word order, particles) are normal; note them.', items: words.slice(4, 7).map((n) => ({ prompt: n.ex!.en, play: n.ex!.ko, answer: n.ex!.ko })) },
    { title: 'Your own sentences', how: 'Write 3 sentences about your life using at least one of these words each.', items: [{ prompt: words.slice(7, 12).map((n) => `${n.ko.split(' / ')[0]} (${n.en})`).join(' · ') || words.slice(0, 5).map((n) => n.ko).join(' · ') }] },
  ]
}

export async function getWrites(): Promise<Record<string, number>> {
  return ((await db.kv.get('writes'))?.value as Record<string, number>) ?? {}
}

/** First unit you finished learning that still has no notebook task done. */
export function nextWriteUnit(levels: LevelInfo[], writes: Record<string, number>) {
  return levels.flatMap((l) => l.units).find((u) => (u.status === 'passed' || isLearned(u)) && !writes[u.unit.id])
}

export function NotebookList({ go }: { go: (r: string) => void }) {
  const [rows, setRows] = useState<{ id: string; title: string; done: boolean; open: boolean }[] | null>(null)
  useEffect(() => {
    ;(async () => {
      const [ov, w] = await Promise.all([pathOverview(), getWrites()])
      setRows(ov.levels.flatMap((l) => l.units).map((u) => ({ id: u.unit.id, title: u.unit.title, done: !!w[u.unit.id], open: u.status === 'passed' || isLearned(u) })))
    })()
  }, [])
  if (!rows) return <div className="page">Loading…</div>
  const open = rows.filter((r) => r.open)
  return (
    <div className="page">
      <h1>✍️ Notebook</h1>
      <p className="muted small">Handwriting makes words stick: you have to recall every letter. Each unit you finish gets a short notebook task (~10 min). Write by hand, then check here and correct in another color.</p>
      {open.length === 0 && <p className="muted">Finish your first unit to get your first notebook task.</p>}
      <div className="units">
        {open.map((r) => (
          <div key={r.id} className={`unit ${r.done ? 'passed' : 'current'}`}>
            <span className="unit-icon">{r.done ? '✓' : '✍️'}</span>
            <div className="unit-body">
              <strong>{r.title}</strong>
            </div>
            <button className="btn small primary" onClick={() => go(`#/write/${r.id}`)}>
              {r.done ? 'Again' : 'Open'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Notebook({ unitId, go }: { unitId: string; go: (r: string) => void }) {
  const unit = UNIT_BY_ID.get(unitId)
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [shown, setShown] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (unit) notesOf([unitId]).then((n) => setTasks(makeTasks(unit, n)))
  }, [unitId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!unit) return <div className="page">Unit not found.</div>
  if (!tasks) return <div className="page">Loading…</div>

  const done = async () => {
    const w = await getWrites()
    w[unitId] = Date.now()
    await db.kv.put({ key: 'writes', value: w })
    await db.kv.put({ key: 'writeDay', value: today() })
    go('#/next')
  }

  const copyPrompt = () => {
    const lines = tasks.map((t, i) => `${i + 1}. ${t.title}: ${t.how}\n` + t.items.map((it, k) => `   ${k + 1}) ${it.prompt}${it.answer ? `  → model: ${it.answer}` : ''}`).join('\n')).join('\n')
    const p = `I'm learning Korean (beginner, around TOPIK 1). I'll send a photo of my handwritten notebook for these tasks:\n${lines}\n\nPlease: (1) read my handwriting and tell me if any letter is badly formed, (2) correct spelling, particles and grammar, (3) for my own sentences, give a natural version. Explain each mistake in one line in English. Be encouraging but precise.`
    navigator.clipboard.writeText(p).then(() => setMsg('Copied. In the Claude app: paste it, attach a photo of your notebook, send.'))
  }

  return (
    <div className="page lesson">
      <div className="muted small">Notebook task</div>
      <h1>✍️ {unit.title}</h1>
      <p className="muted small">Grab your notebook. Write the date and the unit name at the top. Do the tasks by hand, then reveal the answers and correct in another color.</p>
      {tasks.map((t, ti) => (
        <section key={ti} className="card">
          <h3>
            {ti + 1}. {t.title}
          </h3>
          <p className="small">{t.how}</p>
          <div className="nb-items">
            {t.items.map((it, k) => {
              const key = `${ti}-${k}`
              return (
                <div key={key} className="nb-item">
                  <div className="row gap wrap">
                    <span lang="ko" className="nb-prompt">
                      {it.prompt}
                    </span>
                    {it.play && <PlayBtn text={it.play} slow />}
                    {it.answer && !shown.has(key) && (
                      <button className="btn small ghost" onClick={() => setShown(new Set([...shown, key]))}>
                        Check
                      </button>
                    )}
                  </div>
                  {it.answer && shown.has(key) && (
                    <div className="nb-answer" lang="ko">
                      {it.answer}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
      <section className="card">
        <h3>Want a correction?</h3>
        <p className="small muted">Free with your Claude plan: copy this prompt, then send it with a photo of your notebook in the Claude app.</p>
        <button className="btn small" onClick={copyPrompt}>
          Copy correction prompt
        </button>
        {msg && <p className="ok small">{msg}</p>}
      </section>
      <button className="btn primary big block" onClick={done}>
        I wrote it ✓
      </button>
    </div>
  )
}
