import { useEffect } from 'react'
import lesson from '../../content/hangul.json'
import { Ko, KoText, PlayBtn } from '../components/Ko'
import { HangulTabs } from '../components/HangulTabs'

interface Section {
  id: string
  title: string
  text?: string[]
  table?: { head: string[]; rows: string[][] }
  examples?: { ko: string; rom: string; en: string }[]
  tips?: string[]
  rules?: { name: string; how: string; why: string; examples: { ko: string; pron: string; en: string }[] }[]
}

export function HangulLesson({ go, anchor }: { go: (r: string) => void; anchor?: string }) {
  const sections = lesson.sections as Section[]
  useEffect(() => {
    if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' }), 100)
  }, [anchor])
  return (
    <div className="page lesson">
      <HangulTabs on="lesson" />
      <h1>{lesson.title}</h1>
      <p className="muted">{lesson.note}</p>
      <nav className="toc">
        {sections.map((s) => (
          <a key={s.id} href={`#/hangul`} onClick={(e) => (e.preventDefault(), document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }))}>
            {s.title}
          </a>
        ))}
      </nav>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="card">
          <h2>{s.title}</h2>
          {s.text?.map((t, i) => (
            <p key={i}>
              <KoText text={t} />
            </p>
          ))}
          {s.table && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {s.table.head.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j}>
                          <KoText text={c} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.examples && (
            <div className="examples">
              {s.examples.map((e) => (
                <div key={e.ko} className="example">
                  <Ko text={e.ko} className="ko-lg" voice="random" />
                  <span className="muted">{e.rom}</span>
                  <span>{e.en}</span>
                </div>
              ))}
            </div>
          )}
          {s.rules?.map((r) => (
            <div key={r.name} className="rule">
              <h3>{r.name}</h3>
              <p>
                <strong>How:</strong> <KoText text={r.how} />
              </p>
              <p className="muted">
                <strong>Why:</strong> {r.why}
              </p>
              <div className="examples">
                {r.examples.map((e) => (
                  <div key={e.ko} className="example">
                    <Ko text={e.ko} className="ko-lg" />
                    <span className="pron">[{e.pron}]</span>
                    <span>{e.en}</span>
                    <PlayBtn text={e.ko} />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {s.tips?.map((t, i) => (
            <div key={i} className="tip">
              💡 <KoText text={t} />
            </div>
          ))}
        </section>
      ))}
      <div className="row gap wrap">
        <button className="btn primary" onClick={() => go('#/drills')}>
          Practice: listening drills →
        </button>
        <button className="btn" onClick={() => go('#/review')}>
          Review letter cards
        </button>
      </div>
    </div>
  )
}
