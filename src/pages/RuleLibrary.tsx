import { useState } from 'react'
import { findStudiedEntries, useStudiedRules } from '../studiedRules'
import { PlayBtn } from '../components/Ko'

export function RuleUnavailable() {
  return <div className="page"><h1>Rule unavailable</h1>
    <p>Your path introduces each lesson when you reach it.</p>
    <div className="row gap wrap"><a className="btn" href="#/rules">Your rule library</a><a className="btn" href="#/next">Continue studying</a></div>
  </div>
}

export function RuleLibrary() {
  const [query, setQuery] = useState('')
  const history = useStudiedRules()
  if (!history) return <div className="page">Loading your library…</div>
  if (history === 'error') return <div className="page">Your study history could not be loaded. Reopen the library to try again.</div>
  const { grammar, hangul, letters, readings } = findStudiedEntries(history, query)
  const empty = !grammar.length && !hangul.length && !letters.length && !readings.length
  const searching = query.trim().length > 0
  return <div className="page lesson">
    <h1>Your rule library</h1>
    {(!empty || searching) && <div className="card">
      <label htmlFor="library-search">Search your studied rules</label>
      <div className="row gap"><input className="input" id="library-search" type="search" value={query} placeholder="Name, Korean pattern, or letter" onChange={e => setQuery(e.target.value)} />
        {searching && <button type="button" className="btn small" onClick={() => setQuery('')}>Clear</button>}</div>
      {searching && <p role="status" className="muted small">{empty ? 'No matching entries in your library.' : `${grammar.length + hangul.length + letters.length + readings.length} matching entries`}</p>}
    </div>}
    {empty && !searching && <section className="card">
      <h2>Your first entry</h2><p>Finish a lesson or practise a letter on your path. You can come back here to hear it again and look up how it works.</p>
      <a className="btn primary" href="#/next">Continue studying</a>
    </section>}
    {hangul.length > 0 && <section className="card"><h2>Hangul</h2><ul>{hangul.map(g =>
      <li key={g.id}><a href={'#/hangul/ref-' + g.id}>{g.title}</a></li>)}</ul></section>}
    {letters.length > 0 && <details key={'letters-' + searching} open={searching} className="card"><summary>Letters you have practised ({letters.length})</summary>
      <ul>{letters.map(([ko, sound, syllable]) => <li key={ko}><strong lang="ko">{ko}</strong> · {sound} · <span lang="ko">{syllable}</span> <PlayBtn text={syllable} /></li>)}</ul></details>}
    {readings.length > 0 && <details key={'readings-' + searching} open={searching} className="card"><summary>Reading examples you have studied ({readings.length})</summary>
      <ul>{readings.map(([ko, pron, en, rule]) => <li key={ko}><strong lang="ko">{ko}</strong> · {en} · {pron} · {rule} <PlayBtn text={ko} /></li>)}</ul></details>}
    {grammar.length > 0 && <section className="card"><h2>Grammar</h2><ul>{grammar.map(g =>
      <li key={g.id}><a href={'#/grammar/ref-' + g.id}>{g.title}</a> <span lang="ko" className="muted small">{g.pattern}</span></li>)}</ul></section>}
  </div>
}
