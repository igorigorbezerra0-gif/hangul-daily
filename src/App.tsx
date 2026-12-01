import { useEffect, useState } from 'react'
import { seedContent } from './content'
import { protectStorage } from './backup'
import { Dashboard } from './pages/Dashboard'
import { Review } from './pages/Review'
import { HangulLesson } from './pages/HangulLesson'
import { Drills } from './pages/Drills'
import { Keyboard } from './pages/Keyboard'
import { SettingsPage } from './pages/SettingsPage'
import { Placement } from './pages/Placement'
import { Learn } from './pages/Learn'
import { Check } from './pages/Check'
import { YearPlan } from './pages/YearPlan'
import { Path } from './pages/Path'
import { Grammar } from './pages/Grammar'
import { SkillChallenge } from './pages/SkillChallenge'
import { SentencePractice } from './pages/SentencePractice'
import { RuleLibrary } from './pages/RuleLibrary'
import { Reader, ReaderList } from './pages/Reader'
import { Speak } from './pages/Speak'
import { Notebook, NotebookList } from './pages/Notebook'
import { nextStep, stepRoute } from './progress'

const NAV = [
  { r: '#/', icon: '🏠', label: 'Home' },
  { r: '#/path', icon: '🗺️', label: 'Path' },
  { r: '#/review', icon: '🃏', label: 'Review' },
  { r: '#/read', icon: '📖', label: 'Read' },
  { r: '#/speak', icon: '🎤', label: 'Speak' },
  { r: '#/hangul', icon: '한', label: 'Hangul' },
]

/** Computes the next study step and jumps to it. */
function Next() {
  useEffect(() => {
    nextStep().then((s) => location.replace(stepRoute(s)))
  }, [])
  return <div className="page">…</div>
}

export function App() {
  const [route, setRoute] = useState(location.hash || '#/')
  const [ready, setReady] = useState(false)
  const [visit, setVisit] = useState(0)
  const [toast, setToast] = useState('')

  useEffect(() => {
    seedContent().then(() => setReady(true))
    protectStorage()
    const on = () => {
      setRoute(location.hash || '#/')
      setVisit((v) => v + 1)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    let tid = 0
    const onMissing = () => {
      setToast('No audio for this text in this browser. Open the app in Chrome or Edge for full audio.')
      clearTimeout(tid)
      tid = window.setTimeout(() => setToast(''), 3500)
    }
    window.addEventListener('audio-missing', onMissing)
    const onBlocked = () => {
      setToast('Tap ▶ to play the audio (the browser blocked automatic sound).')
      clearTimeout(tid)
      tid = window.setTimeout(() => setToast(''), 3000)
    }
    window.addEventListener('audio-blocked', onBlocked)
    return () => {
      window.removeEventListener('hashchange', on)
      window.removeEventListener('audio-missing', onMissing)
      window.removeEventListener('audio-blocked', onBlocked)
      clearTimeout(tid)
    }
  }, [])

  const go = (r: string) => {
    if (location.hash === r) setVisit((v) => v + 1)
    else location.hash = r
  }

  if (!ready) return <div className="page">Loading…</div>

  const [seg0, seg1, seg2] = route.replace(/^#\//, '').split('/')
  const navRoute = ({ skill: '#/', rules: '#/path', year: '#/path', learn: '#/path', check: '#/path', grammar: '#/path', read: '#/read', drills: '#/hangul', keyboard: '#/hangul', hangul: '#/hangul' } as Record<string, string>)[seg0] ?? route
  let page
  if (seg0 === 'learn') page = <Learn unitId={seg1} go={go} />
  else if (seg0 === 'skill') page = <SkillChallenge id={seg1} />
  else if (seg0 === 'check') page = <Check mode={seg1 as 'pre' | 'unit' | 'level'} target={seg2} go={go} />
  else if (seg0 === 'next') page = <Next />
  else if (seg0 === 'grammar') page = seg1 ? <Grammar id={seg1} go={go} /> : <RuleLibrary />
  else if (seg0 === 'hangul' && seg1) page = <HangulLesson go={go} anchor={seg1} />
  else if (seg0 === 'write') page = seg1 ? <Notebook unitId={seg1} go={go} /> : <NotebookList go={go} />
  else if (seg0 === 'read') page = seg1 ? <Reader id={seg1} go={go} /> : <ReaderList go={go} />
  else switch (route) {
    case '#/sentences': page = <SentencePractice />; break
    case '#/rules': page = <RuleLibrary />; break
    case '#/year': page = <YearPlan />; break
    case '#/path': page = <Path go={go} />; break
    case '#/speak': page = <Speak go={go} />; break
    case '#/review': page = <Review go={go} />; break
    case '#/hangul': page = <HangulLesson go={go} />; break
    case '#/drills': page = <Drills />; break
    case '#/keyboard': page = <Keyboard />; break
    case '#/settings': page = <SettingsPage />; break
    case '#/test': page = <Placement go={go} />; break
    default: page = <Dashboard go={go} />
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/">한 Hangul Daily</a>
        <a className="gear" href="#/settings" aria-label="Settings" title="Settings">⚙</a>
        <nav className="topnav">
          {NAV.map((n) => (
            <a key={n.r} href={n.r} className={navRoute === n.r ? 'on' : ''}>
              {n.label}
            </a>
          ))}
        </nav>
      </header>
      <main key={route + visit}>{page}</main>
      {toast && <div className="toast">{toast}</div>}
      <nav className="bottomnav">
        {NAV.map((n) => (
          <a key={n.r} href={n.r} className={navRoute === n.r ? 'on' : ''}>
            <span className="bn-icon">{n.icon}</span>
            <span className="bn-label">{n.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
