import { useEffect, useRef, useState } from 'react'
import Hangul from 'hangul-js'
import { db, today, type Note } from '../db'
import { markPractice } from '../journey'
import { useRecorder } from '../useRecorder'
import { canRecognize } from '../recognition'
import { speak, speakWait, stopSpeech } from '../audio'
import { PlayBtn } from '../components/Ko'
import { TEXTS } from './Reader'
import { getReads, pathOverview, isTextUnlocked } from '../progress'

// ---------- speech helpers ----------
export { canRecognize }

const onlyKo = (s: string) => s.replace(/[^가-힣]/g, '')

/** Similarity 0–100 between what you should say and what was recognized (letter level). */
export function similarity(target: string, said: string) {
  const a = Hangul.disassemble(onlyKo(target))
  const b = Hangul.disassemble(onlyKo(said))
  if (!a.length) return 0
  const d: number[] = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return Math.max(0, Math.round((1 - d[b.length] / Math.max(a.length, b.length)) * 100))
}

/** Marks each syllable of the target as heard or not. */
function diff(target: string, said: string) {
  const heard = onlyKo(said)
  let k = 0
  return [...target].map((ch) => {
    if (!/[가-힣]/.test(ch)) return { ch, ok: null as boolean | null }
    const i = heard.indexOf(ch, k)
    if (i >= 0 && i - k <= 2) {
      k = i + 1
      return { ch, ok: true }
    }
    return { ch, ok: false }
  })
}

// ---------- one sentence ----------
export function TakeControls({ recorder, beforeRecord }: { recorder: ReturnType<typeof useRecorder>; beforeRecord: () => void }) {
  if (recorder.phase === 'idle') {
    return <button className="btn" onClick={() => { beforeRecord(); recorder.start() }}>
      {recorder.clip ? 'Record again' : 'Record my voice'}
    </button>
  }
  const status = recorder.phase === 'opening' ? 'Waiting for microphone…'
    : recorder.phase === 'finishing' ? 'Preparing playback…'
    : recorder.ready ? 'Speak now' : 'Get ready…'
  return <>
    <span role="status">{status}</span>
    {recorder.phase === 'recording' && <>
      <span className="meter" aria-label="Microphone level"><span style={{ width: `${100 * recorder.level}%` }} /></span>
      <button className="btn primary" onClick={recorder.stop}>Finish · {recorder.seconds}s</button>
    </>}
    <button className="btn" onClick={recorder.cancel}>Cancel take</button>
  </>
}

function SpeakItem({ ko, en, hideKo, onDone }: { ko: string; en: string; hideKo?: boolean; onDone: (score: number | null) => void }) {
  const r = useRecorder()
  const [showEn, setShowEn] = useState(false)
  const [reveal, setReveal] = useState(!hideKo)
  const [result, setResult] = useState<{ said: string; score: number } | null>(null)
  const [err, setErr] = useState('')

  const ownPlayer = useRef<HTMLAudioElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const interaction = useRef(0)
  const checking = r.checkPhase !== 'idle'
  const busy = r.phase !== 'idle' || checking
  function stopPlayback() {
    interaction.current++
    stopSpeech()
    ownPlayer.current?.pause()
  }
  useEffect(() => {
    const hidden = () => { if (document.hidden) stopPlayback() }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', stopPlayback)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', stopPlayback)
      stopPlayback()
    }
  }, [])
  useEffect(() => {
    const player = ownPlayer.current
    return () => player?.pause()
  }, [r.clip, busy])

  function check() {
    stopPlayback()
    setErr('')
    setResult(null)
    void r.check(said => setResult({ said, score: similarity(ko, said) }), setErr)
  }

  return (
    <div className="flashcard speak-card">
      {reveal ? (
        <div className="sentence-ko big-sentence" lang="ko">
          {result ? diff(ko, result.said).map((x, i) => <span key={i} className={x.ok === null ? '' : x.ok ? 'ok-syl' : 'bad-syl'}>{x.ch}</span>) : ko}
        </div>
      ) : (
        <div className="big-en">{en}</div>
      )}
      <div className="row gap wrap center-x">
        <fieldset className="model-control" disabled={busy} onClickCapture={() => { interaction.current++; ownPlayer.current?.pause() }}><PlayBtn text={ko} slow label="▶ Model" /></fieldset>
        {!reveal && (
          <button className="btn small" onClick={() => setReveal(true)}>
            Show Korean
          </button>
        )}
        {reveal && (
          <button className="btn small ghost" onClick={() => setShowEn(!showEn)}>
            EN
          </button>
        )}
      </div>
      {reveal && showEn && <div className="sentence-en">{en}</div>}

      <div className="speak-steps">
        <div className="step-row">
          <span className="step-n">1</span> Listen (use 🐢 first), then say it at the same speed.
        </div>
        <div className="step-row">
          <span className="step-n">2</span>
          <TakeControls recorder={r} beforeRecord={() => { stopPlayback(); setErr(''); setResult(null) }} />
          {!busy && <>
            <button className="btn small ghost" onClick={() => { stopPlayback(); fileInput.current?.click() }}>Use phone recorder</button>
            <input ref={fileInput} type="file" accept="audio/*" capture="user" hidden onChange={e => {
              const f = e.target.files?.[0]
              if (f) { stopPlayback(); setResult(null); setErr(''); r.importFile(f) }
              e.target.value = ''
            }} />
          </>}
          {r.error && !checking && <p role="alert" className="bad small">{r.error}</p>}
          {r.clip && !busy && <>
            <audio ref={ownPlayer} className="my-voice" src={r.clip.url} controls preload="auto" onPlay={() => { interaction.current++; stopSpeech() }} />
            <button className="btn small" onClick={async () => {
              const id = ++interaction.current
              const a = ownPlayer.current
              a?.pause()
              await speakWait(ko)
              if (interaction.current === id && a) {
                a.currentTime = 0
                try { await a.play() } catch { if (interaction.current === id) setErr('Tap play on your recording to listen.') }
              }
            }}>Compare with model</button>
            <a className="btn small ghost" href={r.clip.url} download={`hangul-practice.${({'audio/mp4':'m4a','audio/wav':'wav','audio/mpeg':'mp3','audio/ogg':'ogg','audio/webm':'webm'} as Record<string,string>)[r.clip.type.split(';')[0]] || 'audio'}`}>Save audio file</a>
          </>}
          <small className="muted">Your take stays on this screen. Use “Save audio file” to keep a copy.</small>
        </div>
        <div className="step-row">
          <span className="step-n">3</span>
          {canRecognize ? <>
            <button className="btn" onClick={check} disabled={busy}>
              {r.checkPhase === 'opening' ? 'Starting speech check…' : checking ? '🎙 Listening… speak now' : '🗣 Check what the browser heard'}
            </button>
            <small className="muted">Optional live check. Say the line again. Your browser may send speech to its recognition service.</small>
            {checking && <button className="btn small" onClick={r.cancelCheck}>Cancel check</button>}
          </> : <small className="muted">Speech check is unavailable in this browser. Compare your recording with the model.</small>}
        </div>
      </div>

      {result && result.said && (
        <div className="answer">
          <div className={`level ${result.score >= 85 ? 'ok' : result.score >= 60 ? '' : 'bad'}`}>{result.score}%</div>
          <div className="muted small">
            Heard: <span lang="ko">{result.said}</span>
          </div>
          <div className="small">{result.score >= 85 ? 'The transcript closely matches the model.' : result.score >= 60 ? 'Some syllables differ in the transcript. Compare your recording with the model.' : 'The transcript differs from the model. Listen to both and retry a short phrase.'}</div>
        </div>
      )}
      {err && <p role="alert" className="bad small">{err}</p>}
      <button className="btn primary block" disabled={busy} onClick={async () => {
        try {
          if (r.clip || result?.said) await markPractice('speaking')
          onDone(result?.score ?? null)
        } catch { setErr('Could not save speaking practice. Tap Next to retry.') }
      }}>
        Next →
      </button>
    </div>
  )
}

// ---------- page ----------
interface Line {
  ko: string
  en: string
}

export function Speak({ go }: { go: (r: string) => void }) {
  const [mode, setMode] = useState<'menu' | 'sentences' | 'roleplay' | 'done'>('menu')
  const [lines, setLines] = useState<Line[]>([])
  const [i, setI] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const [dialogs, setDialogs] = useState<typeof TEXTS>([])
  const [dialog, setDialog] = useState<(typeof TEXTS)[number] | null>(null)
  const [role, setRole] = useState('')
  const [hideKo, setHideKo] = useState(false)
  const [vocab, setVocab] = useState<Note[]>([])



  useEffect(() => {
    ;(async () => {
      const [cards, notes, ov] = await Promise.all([db.cards.toArray(), db.notes.toArray(), pathOverview()])
      const byId = new Map(notes.map((n) => [n.id, n]))
      const learned = cards
        .filter((c) => c.srs && c.dir === 'recog')
        .sort((a, b) => (b.introducedAt ?? 0) - (a.introducedAt ?? 0))
        .map((c) => byId.get(c.noteId))
        .filter((n): n is Note => !!n && !!n.ex?.ko && !!n.ex.en)
      setVocab(learned)
      const pool = learned.length >= 5 ? learned : notes.filter((n) => n.id.startsWith('core:'))
      // mix: recent ones first, plus a few older ones
      const pick = [...pool.slice(0, 3), ...pool.slice(3).sort(() => Math.random() - 0.5).slice(0, 2)]
      setLines(pick.map((n) => ({ ko: n.ex!.ko, en: n.ex!.en })))
      const reads = await getReads()
      setDialogs(TEXTS.filter((t) => t.kind === 'dialogue' && (isTextUnlocked(t.after, ov) || reads[t.id])))
    })()
  }, [])

  const finish = async (s: number[]) => {
    setScores(s)
    await db.kv.put({ key: 'speakDay', value: today() })
    setMode('done')
  }

  const copyPrompt = () => {
    const words = vocab.slice(0, 60).map((n) => n.ko.split(' / ')[0]).join(', ')
    const p = `You are my Korean conversation partner. Start with one or two short sentences in polite Korean (-아요/어요). Adjust the difficulty to my replies, and ask me questions so I have to answer. Prefer these words that I know: ${words || 'basic everyday words'}. After each of my answers, if I made a mistake, give the corrected sentence in Korean and a one-line explanation in English, then continue the conversation. Start by greeting me and asking what I did today.`
    navigator.clipboard.writeText(p)
    alert('Prompt copied. Open the Claude app, start voice mode (or paste it in a chat) and talk in Korean. Pasting into another service uses its own plan and limits.')
  }

  if (mode === 'menu')
    return (
      <div className="page">
        <h1>Speaking</h1>
        <p className="muted small">Start with five short sentences. Listen to the model, record a take, then compare the two.</p>
        <button className="card link" onClick={() => { setI(0); setScores([]); setMode('sentences') }}>
          <strong>🗣 Shadow 5 sentences</strong>
          <span className="muted small">From words you learned recently. Listen → repeat → record → check. ~4 min.</span>
        </button>
        <div className="card">
          <strong>🎭 Role-play a dialogue</strong>
          <p className="muted small">The app plays the other person. Say your lines and use the optional speech check if you like.</p>
          {dialogs.length === 0 ? (
            <p className="muted small">Dialogues open with your path (first one: "At the café").</p>
          ) : (
            <div className="units">
              {dialogs.map((d) => {
                const speakers = [...new Set(d.lines.map((l) => l[2]).filter(Boolean))]
                return (
                  <div key={d.id} className="unit current">
                    <div className="unit-body">
                      <strong>{d.title}</strong>
                    </div>
                    {speakers.map((sp) => (
                      <button
                        key={sp}
                        className="btn small"
                        onClick={() => {
                          setDialog(d)
                          setRole(sp)
                          setI(0)
                          setMode('roleplay')
                        }}
                      >
                        Be {sp}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          )}
          <label className="check small">
            <input type="checkbox" checked={hideKo} onChange={(e) => setHideKo(e.target.checked)} /> Challenge: show my lines in English only
          </label>
        </div>
        <details className="card">
          <summary>Free conversation with Claude</summary>
          <p className="muted small">Copy a prompt with familiar words for optional voice practice using your existing Claude plan.</p>
          <button className="btn small" onClick={copyPrompt}>
            Copy conversation prompt
          </button>
        </details>
      </div>
    )

  if (mode === 'done') {
    const valid = scores.filter((x) => x >= 0)
    const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null
    return (
      <div className="page center">
        <div className="done-big">🎤</div>
        <h2>Speaking done</h2>
        {avg !== null && <p className="muted">Average transcript match: {avg}%</p>}
        <div className="row gap wrap center-x">
          <button className="btn primary big" onClick={() => go('#/next')}>
            Continue →
          </button>
          <button className="btn" onClick={() => setMode('menu')}>
            More speaking
          </button>
        </div>
      </div>
    )
  }

  if (mode === 'roleplay' && dialog) return <RolePlay dialog={dialog} role={role} hideKo={hideKo} onDone={finish} />

  const line = lines[i]
  if (!line) return <div className="page">Loading…</div>
  return (
    <div className="page review">
      <div className="muted small row between">
        <span>Shadowing · {i + 1}/{lines.length}</span>
        <span className="tag new">SPEAK</span>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${(i / lines.length) * 100}%` }} />
      </div>
      <SpeakItem
        key={i}
        ko={line.ko}
        en={line.en}
        onDone={(s) => {
          const next = [...scores, s ?? -1]
          if (i + 1 >= lines.length) finish(next)
          else {
            setScores(next)
            setI(i + 1)
          }
        }}
      />
    </div>
  )
}

function RolePlay({ dialog, role, hideKo, onDone }: { dialog: (typeof TEXTS)[number]; role: string; hideKo: boolean; onDone: (s: number[]) => void }) {
  const [i, setI] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const line = dialog.lines[i]
  const mine = line && line[2] === role

  useEffect(() => {
    if (!line) {
      onDone(scores)
      return
    }
    if (!mine) {
      // the other person speaks, then we move on
      speakWait(line[0]).then(() => setTimeout(() => setI((x) => x + 1), 600))
    }
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page review">
      <div className="muted small row between">
        <span>
          {dialog.title} · you are {role}
        </span>
        <span className="tag new">ROLE-PLAY</span>
      </div>
      <div className="card text">
        {dialog.lines.slice(0, i).map((l, k) => (
          <div key={k} className="line">
            <span className="speaker">{l[2]}</span>
            <div className="line-ko" lang="ko">
              {l[0]}
            </div>
          </div>
        ))}
        {line && !mine && (
          <div className="line playing">
            <span className="speaker">{line[2]}</span>
            <div className="line-ko" lang="ko">
              {line[0]} 🔊
            </div>
          </div>
        )}
      </div>
      {line && mine && (
        <SpeakItem
          key={i}
          ko={line[0]}
          en={line[1]}
          hideKo={hideKo}
          onDone={(s) => {
            setScores([...scores, s ?? -1])
            setI(i + 1)
          }}
        />
      )}
      {line && !mine && (
        <button className="btn ghost block" onClick={() => speak(line[0])}>
          🔊 Repeat
        </button>
      )}
    </div>
  )
}
