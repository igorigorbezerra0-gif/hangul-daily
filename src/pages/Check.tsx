import { useCallback, useEffect, useState } from 'react'
import type { Note } from '../db'
import { grade, markKnown } from '../srs'
import { speak } from '../audio'
import { PlayBtn } from '../components/Ko'
import { QuestionView } from './Learn'
import {
  LEVELS, PASS, TEST_OUT, UNIT_BY_ID, cardsOfUnit, getPath, makeQuestions, notesOf, updateLevel, updateUnit, type Question,
} from '../progress'

const IDK = "I don't know"
type Mode = 'pre' | 'unit' | 'level'

export function Check({ mode, target, go }: { mode: Mode; target: string; go: (r: string) => void }) {
  const [qs, setQs] = useState<Question[] | null>(null)
  const [qi, setQi] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [result, setResult] = useState<{ pct: number; passed: boolean; missed: Note[]; msg: string } | null>(null)

  const unit = mode !== 'level' ? UNIT_BY_ID.get(target) : undefined
  const level = mode === 'level' ? LEVELS.find((l) => String(l.n) === target) : LEVELS.find((l) => l.n === unit?.level)
  const title = mode === 'pre' ? `Quick check · ${unit?.title}` : mode === 'unit' ? `Unit test · ${unit?.title}` : `Level exam · ${level?.title}`

  useEffect(() => {
    ;(async () => {
      if (!level) return
      const pool = await notesOf(level.units.map((u) => u.id))
      const items = mode === 'level' ? pool : await notesOf([target])
      const questions = makeQuestions(items, pool, mode === 'level' ? 25 : 20)
      setQs(questions.map(q => mode !== 'pre' && q.type === 'prod'
        ? { ...q, typed: true, options: [] } : q))
    })()
  }, [mode, target]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = qs?.[qi]
  useEffect(() => {
    if (q?.play && (q.type === 'listen' || q.type === 'cloze')) setTimeout(() => speak(q.play!), 150)
  }, [q])

  const finish = useCallback(
    async (ans: boolean[]) => {
      if (!qs) return
      const right = new Set(qs.filter((_, k) => ans[k]).map((x) => x.note.id))
      const missed = qs.filter((_, k) => !ans[k]).map((x) => x.note)
      const pct = right.size / qs.length
      let passed = false
      let msg = ''
      if (mode === 'pre') {
        const cards = (await cardsOfUnit(target)).filter((c) => c.dir === 'recog')
        const known = cards.filter((c) => right.has(c.noteId))
        await markKnown(known, 3)
        passed = pct >= TEST_OUT
        await updateUnit(target, { pre: true, ...(passed ? { passed: Date.now(), best: pct, read: Date.now() } : {}) })
        msg = passed
          ? 'You already know this unit. It is marked as passed and the words go to spaced review.'
          : `${known.length} words you know are skipped (they go to review). You'll learn the other ${cards.length - known.length}.`
      } else if (mode === 'unit') {
        passed = pct >= PASS
        const st = (await getPath()).units[target] ?? {}
        if (passed) {
          await updateUnit(target, { passed: Date.now(), best: Math.max(pct, st.best ?? 0), attempts: (st.attempts ?? 0) + 1 })
          msg = 'Unit passed! The next unit is unlocked.'
        } else {
          await relearn(target, missed)
          await updateUnit(target, { attempts: (st.attempts ?? 0) + 1, best: Math.max(pct, st.best ?? 0), retryAt: Date.now() + 2 * 3600e3 })
          msg = 'Not yet. The words you missed go back into review; the test reopens in 2 hours.'
        }
      } else if (level) {
        passed = pct >= PASS
        const st = (await getPath()).levels[level.n] ?? {}
        if (passed) {
          await updateLevel(level.n, { passed: Date.now(), attempts: (st.attempts ?? 0) + 1 })
          msg = `Level "${level.title}" complete! The next level is unlocked.`
        } else {
          for (const u of level.units) await relearn(u.id, missed)
          await updateLevel(level.n, { attempts: (st.attempts ?? 0) + 1, retryAt: Date.now() + 12 * 3600e3 })
          msg = 'Not yet. Missed words go back into review; you can retake the exam in 12 hours.'
        }
      }
      setResult({ pct, passed, missed, msg })
    },
    [qs, mode, target, level],
  )

  const choose = (o: string) => {
    if (chosen || !q || !qs) return
    setChosen(o)
    const ans = [...answers, o === q.answer]
    setAnswers(ans)
    setTimeout(() => {
      setChosen(null)
      if (qi + 1 >= qs.length) finish(ans)
      else setQi(qi + 1)
    }, 450)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!q || result || q.typed || (e.target as HTMLElement).tagName === 'INPUT') return
      const n = Number(e.key)
      if (n >= 1 && n <= q.options.length + 1) choose([...q.options, IDK][n - 1])
      if (e.key === 'r' && q.play) speak(q.play)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!level) return <div className="page">Not found.</div>
  if (!qs) return <div className="page">Loading…</div>

  if (result)
    return (
      <div className="page">
        <h1>{title}</h1>
        <div className="card center">
          <div className="level">{Math.round(result.pct * 100)}%</div>
          <p className={result.passed ? 'ok' : mode === 'pre' ? '' : 'bad'}>{result.msg}</p>
        </div>
        {result.missed.length > 0 && (
          <div className="card">
            <h3>{mode === 'pre' ? 'To learn' : 'Review these'}</h3>
            {result.missed.map((n) => (
              <div key={n.id} className="row between result-row">
                <span>
                  {n.emoji} <strong lang="ko">{n.ko}</strong> · {n.en}
                </span>
                <PlayBtn text={n.ko} />
              </div>
            ))}
          </div>
        )}
        <button className="btn primary big block" onClick={() => go('#/next')} autoFocus>
          Continue →
        </button>
      </div>
    )

  return (
    <div className="page review">
      <div className="muted small row between">
        <span>{title}</span>
        <span>
          {qi + 1}/{qs.length}
        </span>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${(qi / qs.length) * 100}%` }} />
      </div>
      {q && <QuestionView q={q} chosen={chosen} onChoose={choose} idk={IDK} />}
      {q?.typed && <button className="btn ghost" disabled={!!chosen} onClick={() => choose(IDK)}>{IDK}</button>}
      <p className="muted small center">
        {mode === 'pre' ? `Don't guess: "I don't know" means you'll learn it properly.` : `Pass mark: ${PASS * 100}%. Results at the end.`}
      </p>
    </div>
  )
}

/** Put missed words back into short-term review. */
async function relearn(unitId: string, missed: Note[]) {
  const ids = new Set(missed.map((n) => n.id))
  const cards = (await cardsOfUnit(unitId)).filter((c) => c.dir === 'recog' && c.srs && ids.has(c.noteId))
  for (const c of cards) await grade(c, 1, 0)
}
