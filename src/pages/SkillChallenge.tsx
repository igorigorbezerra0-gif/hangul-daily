import { useEffect, useState } from 'react'
import { KoreanInput } from '../components/KoreanInput'
import { shuffle } from '../shuffle'
import { comprehension, goals, skillIds, skillName, skillStatus, situations, practiceRoute, type Skill } from '../skillGoals'
import { journeyHistory, saveChallenge } from '../journey'
import { usePassageAudio } from '../usePassageAudio'
import reading from '../../content/reading.json'

export function SkillChallenge({ id }: { id: string }) {
  const [earned, setEarned] = useState<Set<string>>()
  const [failed, setFailed] = useState(false)
  useEffect(() => { journeyHistory().then(h => setEarned(h.earned)).catch(() => setFailed(true)) }, [])
  if (!skillIds.includes(id as Skill) || failed) return <div className="page"><p>This skill check could not be opened.</p><a href="#/">Back to Home</a></div>
  if (!earned) return <div className="page">Opening your skill check…</div>
  const skill = id as Skill
  const { stage, next } = skillStatus(skill, earned)
  if (next < 0) return <div className="page"><h1>{skillName[skill]} goals complete</h1><p>You have completed both situations at every target in this set.</p><a className="btn" href="#/year">Continue with four-skill practice</a></div>
  return <Trial skill={skill} stage={stage} variant={next} />
}

function Trial({ skill, stage, variant }: { skill: Skill; stage: number; variant: number }) {
  const c = situations[stage][variant]
  const passage = reading.texts.find(t => t.id === c.audio)!
  const audio = usePassageAudio()
  const [played, setPlayed] = useState<number[]>([])
  const [answer, setAnswer] = useState('')
  const [paper, setPaper] = useState(false)
  const [phase, setPhase] = useState<'try' | 'compare' | 'saved'>('try')
  const [help, setHelp] = useState(false)
  const [followUp, setFollowUp] = useState(false)
  const [passed, setPassed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const choices = skill === 'reading' || skill === 'listening' ? comprehension[stage][variant][skill] : null
  const [options] = useState(() => choices ? shuffle(choices) : [])
  const [choice, setChoice] = useState('')
  const correct = choices ? choice === choices[0] : false
  const prompt = { listening: c.listenFor, reading: c.question, writing: c.write, speaking: c.speak }[skill]
  const key = { listening: c.listenKey, reading: c.key, writing: c.feedback, speaking: c.repair }[skill]
  const clips = [passage.lines.map(l => l[0]), ...(c.extraClip ? [c.extraClip.map(l => l[0])] : [])]
  const ready = skill === 'listening' ? clips.every((_, i) => played.includes(i)) && !!choice
    : skill === 'reading' ? !!choice
    : skill === 'writing' ? paper || /[가-힣]/.test(answer) : skill !== 'speaking' || followUp

  async function save(ok: boolean) {
    if (saving) return
    setSaving(true); setError(false)
    try {
      await saveChallenge(skill, stage, variant, ok)
      setPassed(ok); setPhase('saved')
    } catch { setError(true) } finally { setSaving(false) }
  }

  return <div className="page goal-trial"><a href="#/">← Home</a>
    <p className="journey-kicker">{skillName[skill]} · Situation {variant + 1} of 2</p>
    <h1>{c.title}</h1><p>{goals[skill][stage]}</p>
    {phase === 'saved' ? <section className="card">
      <h2>{passed ? 'Situation completed independently' : 'Practice saved'}</h2>
      <p>{passed ? variant === 1 ? 'Both situations are complete. Your next goal is on Home.' : 'One more situation to complete this goal.' : 'Come back and try again with the model closed.'}</p>
      <a className="btn primary" href="#/">See my progress</a> <a className="btn" href={practiceRoute[skill]}>Practise {skill}</a>
    </section> : <section className="card">
      {skill === 'reading' && <p lang="ko" className="year-passage">{c.brief}</p>}
      <h2>{prompt}</h2>
      {skill === 'listening' && <div className="row gap wrap">{clips.map((lines,i) => <button key={i} className="btn" onClick={() => {
        setPlayed(prev => prev.includes(i) ? prev : [...prev,i]); void audio.play(lines)
      }}>▶ {clips.length === 1 ? 'Listen' : 'Account ' + (i + 1)}</button>)}{audio.line >= 0 && <button className="btn" onClick={audio.stop}>Stop</button>}</div>}
      {skill === 'speaking' && (followUp ? <p lang="ko" className="year-passage">{c.followUp}</p> :
        <button className="btn" onClick={() => setFollowUp(true)}>I answered · show the follow-up</button>)}
      {phase === 'try' ? <>
        {choices ? <fieldset className="goal-choices"><legend>Choose the meaning</legend>{options.map(o =>
          <label key={o}><input type="radio" name="meaning" checked={choice === o} onChange={() => setChoice(o)} />{o}</label>)}</fieldset> : skill === 'writing' ? <><label className="check"><input type="checkbox" checked={paper} onChange={e=>setPaper(e.target.checked)} /> I am writing on paper</label>
          {!paper && <KoreanInput value={answer} onChange={setAnswer} placeholder="Write your response in Korean" showKeyboard={false}/>}</> :
          <p className="muted">{skill === 'speaking' ? 'Answer both turns aloud before checking. You assess your own response.' : 'Give your answer aloud or in your notebook before checking.'}</p>}
        <div className="row gap wrap"><button className="btn primary" disabled={!ready} onClick={() => { audio.stop(); setPhase('compare') }}>Compare my attempt</button>
        <button className="btn" onClick={() => { audio.stop(); setHelp(true); setPhase('compare') }}>Show me how</button></div>
      </> : <>
        <h3>{choices && !help ? correct ? 'Correct' : 'Compare the details' : 'Check your response'}</h3>
        {skill === 'writing' && <>{answer && !paper && <p className="year-note" lang="ko">{answer}</p>}<p className="year-passage" lang="ko">{c.model}</p></>}
        {skill === 'speaking' && !followUp && <p lang="ko">{c.followUp}</p>}
        <p>{key}</p>
        {!choices && <p className="muted">Count it as independent if your first response covered the points above before you saw the model.</p>}
        <div className="row gap wrap">{choices && !help && correct ? <button className="btn primary" disabled={saving} onClick={() => void save(true)}>Save completed situation</button> : !choices && !help && <button className="btn primary" disabled={saving} onClick={() => void save(true)}>I did this independently</button>}
          {(!choices || help || !correct) && <button className="btn" disabled={saving} onClick={() => void save(false)}>{help || choices ? 'Save practice' : 'I needed help'}</button>}</div>
        {error && <p role="alert">Could not save on this device. Try again.</p>}
      </>}
    </section>}
  </div>
}
