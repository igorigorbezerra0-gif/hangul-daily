import { useEffect, useState } from 'react'
import { db, today, type Note } from '../db'
import { grade } from '../srs'
import { GRAMMAR_BY_ID, UNITS, type Unit } from '../content'
import { PlayBtn } from '../components/Ko'
import { notesOf, pathOverview, UNIT_BY_ID, isLearned, type LevelInfo } from '../progress'

interface Item {
  prompt: string
  play?: string
  answer?: string
  noteId?: string // missed items go back into review
}
interface Task {
  title: string
  how: string
  items: Item[]
}

/** The grammar lesson right before a unit in the path (the pattern to practice with its words). */
function recentGrammar(unit: Unit) {
  const i = UNITS.findIndex((u) => u.id === unit.id)
  for (let k = i - 1; k >= 0; k--) if (UNITS[k].kind === 'grammar') return GRAMMAR_BY_ID.get(UNITS[k].id)
  return undefined
}
/** The vocabulary unit right before a grammar lesson (words to build sentences with). */
function previousVocab(unit: Unit) {
  const i = UNITS.findIndex((u) => u.id === unit.id)
  for (let k = i - 1; k >= 0; k--) if (UNITS[k].kind === 'vocab' && UNITS[k].level > 0) return UNITS[k]
  return UNITS.find((u) => u.id === 'b01')
}

/**
 * Notebook tasks you can check yourself (no AI needed), built from what the unit taught:
 * copying aloud, dictation, writing full sentences with an answer key, and building your own sentence with a model to compare.
 */
export async function makeTasks(unit: Unit, allNotes: Note[], round = 0): Promise<Task[]> {
  // each extra round rotates the notes, so "More writing" gives different sentences
  const k = allNotes.length ? (round * 5) % allNotes.length : 0
  const notes = [...allNotes.slice(k), ...allNotes.slice(0, k)]
  const letters = notes.filter((n) => n.kind === 'letter')
  const readings = notes.filter((n) => n.kind === 'reading')
  const words = notes.filter((n) => n.kind === 'word' && n.ex?.ko)
  const grammar = notes.filter((n) => n.kind === 'grammar' && n.ex)
  if (letters.length)
    return [
      { title: 'Write each letter 5 times', how: 'Say its sound out loud every time. Stroke order: top to bottom, left to right.', items: letters.map((n) => ({ prompt: n.ko, play: n.ex?.ko })) },
      { title: 'Syllable dictation', how: 'Play, write the syllable you hear, then check.', items: letters.filter((_, i) => i % 2 === 0).slice(0, 8).map((n, i) => ({ prompt: `#${i + 1}`, play: n.ex?.ko, answer: n.ex?.ko, noteId: n.id })) },
    ]
  if (readings.length)
    return [
      { title: 'Word dictation', how: 'Play, write the word as it is SPELLED, then check.', items: readings.slice(0, 8).map((n, i) => ({ prompt: `#${i + 1}`, play: n.ko, answer: n.ko, noteId: n.id })) },
      { title: 'Write the real pronunciation', how: 'Next to each word, write how it sounds in Hangul brackets, like 입니다 → [임니다]. Then check.', items: readings.slice(0, 8).map((n) => ({ prompt: n.ko, play: n.ko, answer: `${n.rom} · ${n.info}`, noteId: n.id })) },
    ]
  if (grammar.length) {
    const g = GRAMMAR_BY_ID.get(unit.id)
    const pv = previousVocab(unit)
    const vocab = pv ? ((await notesOf([pv.id])) as Note[]).filter((n) => n.kind === 'word') : []
    return [
      { title: 'Copy 3 times, out loud', how: 'Write each sentence 3 times while saying it. Underline the grammar part.', items: (g?.ex ?? []).slice(0, 2).map(([ko, en]) => ({ prompt: `${ko}  (${en})`, play: ko })) },
      { title: 'Write the full sentence', how: 'Write the WHOLE sentence with the right form, then check. Correct mistakes in another color.', items: grammar.slice(0, 5).map((n) => ({ prompt: `${n.ko}  (${n.en})`, play: n.ex!.ko, answer: n.ex!.ko, noteId: n.id })) },
      {
        title: 'Build your own sentence',
        how: `For each word, write one sentence using ${g?.pattern ?? 'this pattern'}. Then compare with the model: did you use the word, the pattern, and the right particles?`,
        items: vocab.slice(0, 3).map((n, k) => ({ prompt: `${n.ko.split(' / ')[0]} (${n.en})`, answer: `Model with the pattern: ${g?.ex[(k + 2) % (g?.ex.length || 1)]?.[0] ?? ''}  ·  Model with the word: ${n.ex?.ko ?? ''}` })),
      },
    ]
  }
  const g = recentGrammar(unit)
  return [
    { title: 'Copy 3 times, out loud', how: 'Write each sentence 3 times while saying it. Underline the new word.', items: words.slice(0, 3).map((n) => ({ prompt: `${n.ex!.ko}  (${n.ex!.en})`, play: n.ex!.ko })) },
    { title: 'Dictation', how: 'Play each sentence (🐢 if needed), write it, then check and correct in another color.', items: words.slice(3, 7).map((n, i) => ({ prompt: `#${i + 1}`, play: n.ex!.ko, answer: n.ex!.ko, noteId: n.id })) },
    {
      title: 'Build your own sentence',
      how: g ? `Write one sentence with each word, using ${g.pattern} (your latest grammar). Then compare with the model sentence.` : 'Write one sentence with each word. Then compare with the model sentence.',
      items: words.slice(7, 11).map((n) => ({ prompt: `${n.ko.split(' / ')[0]} (${n.en})`, answer: `Model: ${n.ex!.ko} (${n.ex!.en})`, noteId: n.id })),
    },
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
      <p className="muted small">Handwriting makes words stick: you have to recall every letter. Each unit you finish gets a short notebook task (~10 min): copy out loud, dictation, full sentences and your own sentences. Everything has an answer or a model to check yourself, so no one needs to correct it.</p>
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
  const [marks, setMarks] = useState<Record<string, boolean>>({})
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (unit) notesOf([unitId]).then((n) => makeTasks(unit, n, round)).then(setTasks)
    setShown(new Set())
    setMarks({})
  }, [unitId, round]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!unit) return <div className="page">Unit not found.</div>
  if (!tasks) return <div className="page">Loading…</div>

  const all = tasks.flatMap((t, ti) => t.items.map((it, k) => ({ it, key: `${ti}-${k}` }))).filter((x) => x.it.answer)
  const missed = all.filter((x) => marks[x.key] === false)
  const marked = all.filter((x) => x.key in marks).length

  const done = async () => {
    // what you got wrong comes back in your reviews soon
    const ids = [...new Set(missed.map((x) => x.it.noteId).filter(Boolean))] as string[]
    for (const id of ids) {
      const c = await db.cards.get(`${id}:recog`)
      if (c?.srs) await grade(c, 1, 0)
    }
    const w = await getWrites()
    w[unitId] = Date.now()
    await db.kv.put({ key: 'writes', value: w })
    await db.kv.put({ key: 'writeDay', value: today() })
    go('#/next')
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
                      <button className="btn small ghost" onClick={() => setShown((sh) => new Set([...sh, key]))}>
                        Check
                      </button>
                    )}
                  </div>
                  {it.answer && shown.has(key) && (
                    <div className="row gap nb-mark">
                      <button className={`btn small ${marks[key] === true ? 'primary' : ''}`} onClick={() => setMarks((m) => ({ ...m, [key]: true }))}>
                        ✓ I got it
                      </button>
                      <button className={`btn small ${marks[key] === false ? 'danger' : ''}`} onClick={() => setMarks((m) => ({ ...m, [key]: false }))}>
                        ✗ I missed it
                      </button>
                    </div>
                  )}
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
      {marked > 0 && (
        <section className="card">
          <h3>
            Result: {marked - missed.length}/{marked} right
          </h3>
          {missed.length > 0 ? (
            <>
              <p className="small">Write each of these 3 more times, saying it out loud. They'll also come back in your reviews.</p>
              {missed.map((x) => (
                <div key={x.key} className="nb-answer" lang="ko">
                  {x.it.answer}
                </div>
              ))}
            </>
          ) : (
            <p className="ok small">Everything right. 👏</p>
          )}
        </section>
      )}
      <button className="btn block" onClick={() => (setRound(round + 1), window.scrollTo(0, 0))}>
        ✍️ More writing (new sentences)
      </button>
      <button className="btn primary big block" onClick={done}>
        I wrote it ✓
      </button>
    </div>
  )
}
