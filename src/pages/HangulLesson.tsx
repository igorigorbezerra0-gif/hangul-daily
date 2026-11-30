import { useEffect, useState } from 'react'
import { db } from '../db'
import { Ko, KoText, PlayBtn } from '../components/Ko'
import { HangulTabs } from '../components/HangulTabs'
import { hangulGuides, hangulSections, hangulSoundRule } from '../hangulGuides'
import { pathOverview } from '../progress'
import { hangulReadPrefix, useStudiedRules } from '../studiedRules'
import { RuleUnavailable } from './RuleLibrary'

export function HangulLesson({ go, anchor }: { go: (r: string) => void; anchor?: string }) {
  const history = useStudiedRules()
  const [openUnits, setOpenUnits] = useState<string[] | 'error' | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const reference = !!anchor?.startsWith('ref-')
  useEffect(() => {
    if (reference) return
    let active = true
    pathOverview().then(({ current, ahead }) => {
      if (active) setOpenUnits([current, ahead].flatMap(u => u?.unit.level === 0 ? [u.unit.id] : []))
    }).catch(() => { if (active) setOpenUnits('error') })
    return () => { active = false }
  }, [reference])

  if (history === 'error' || openUnits === 'error') return <div className="page">Your study history could not be loaded. Reopen this lesson to try again.</div>
  if (!history || (!reference && !openUnits)) return <div className="page">Loading…</div>
  const available = hangulGuides.filter(g => openUnits?.includes(g.unit))
  const requested = hangulGuides.find(g => g.id === (reference ? anchor!.slice(4) : anchor))
  const next = available.find(g => !history.hangul.has(g.id))
  // Preserve the original section links. The old a10 page now opens one sound change at a time.
  const group = anchor === 'a10' ? hangulGuides.filter(g => g.soundRule) : hangulGuides.filter(g => g.unit === anchor)
  const guide = requested ?? (anchor ? group.find(g => available.includes(g) && !history.hangul.has(g.id)) ?? group.find(g => history.hangul.has(g.id)) : next)
  if (anchor && (!guide || (!history.hangul.has(guide.id) && (reference || !available.includes(guide))))) return <RuleUnavailable />
  if (!guide) return <div className="page lesson"><HangulTabs on="lesson" /><h1>Hangul</h1>
    <p>You have finished the explanations available on your path. Your library keeps them for review.</p>
    <div className="row gap wrap"><a className="btn primary" href="#/next">Continue studying</a><a className="btn" href="#/rules">Your rule library</a></div></div>

  const studied = history.hangul.has(guide.id)
  const section = hangulSections.find(s => s.id === guide.id)
  const sound = hangulSoundRule(guide)
  const finish = async () => {
    setSaving(true)
    setSaveError(false)
    try {
      await db.kv.put({ key: hangulReadPrefix + guide.id, value: Date.now() })
      const following = available.find(g => g.id !== guide.id && !history.hangul.has(g.id))
      go(following ? '#/hangul/' + following.id : '#/next')
    } catch {
      setSaveError(true)
      setSaving(false)
    }
  }
  return <div className="page lesson">
    <HangulTabs on="lesson" />
    <div className="muted small">{studied ? 'Hangul reference' : 'Hangul lesson'}</div>
    <h1>{guide.title}</h1>
    <section className="card"><p>{guide.idea}</p><p><KoText text={guide.steps} /></p></section>
    {section?.table && <section className="card"><h2>Read and listen</h2><div className="table-wrap"><table>
      <thead><tr>{section.table.head.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{section.table.rows.map(row => <tr key={row[0]}>{row.map((cell, j) => <td key={j}><KoText text={cell} /></td>)}</tr>)}</tbody>
    </table></div></section>}
    {section?.examples && <section className="card"><h2>Listen to the words</h2>{section.examples.map(e => <div className="example" key={e.ko}>
      <Ko text={e.ko} /> {history.showRom && <span className="muted">{e.rom}</span>} <span>{e.en}</span>
    </div>)}</section>}
    {guide.id === 'a7' && <section className="card"><h2>Reading ㅢ in a word</h2>
      <p>In <Ko text="의사" /> (doctor), start with the full ㅡ-to-ㅣ glide. In a later block, as in <Ko text="회의" /> (meeting), 의 can also sound like 이. After a written consonant, as in <Ko text="무늬" /> (pattern), ㅢ sounds like 이. When 의 marks possession, as in <Ko text="나의" /> (my), you may hear 에.</p>
    </section>}
    {sound && <section className="card"><h2>{sound.name}</h2>
      <p><KoText text={sound.how} /></p>
      <p>The word on the left is what you write. The brackets show how the syllables sound together.</p>
      {sound.examples.map(e => <div key={e.ko} className="example">
        <span lang="ko">{e.ko} → [{e.pron}]</span><span>{e.en}</span><PlayBtn text={e.ko} slow />
      </div>)}</section>}
    <section className="card"><h2>Try it aloud</h2>
      <p><KoText text={guide.check} /></p><details><summary>Check your answer</summary><p><KoText text={guide.answer} /></p></details>
    </section>
    {saveError && <p role="alert">This lesson could not be saved. Please try again.</p>}
    <div className="row gap wrap">
      {!studied && <button className="btn primary" disabled={saving} onClick={finish}>Mark as studied and continue</button>}
      {studied && !reference && <a className="btn primary" href={next ? '#/hangul/' + next.id : '#/next'}>Continue studying</a>}
      <a className="btn" href="#/rules">Your rule library</a>
    </div>
  </div>
}
