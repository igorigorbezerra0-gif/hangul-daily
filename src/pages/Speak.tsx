import { useEffect, useRef, useState } from 'react'
import Hangul from 'hangul-js'
import { db, today, type Note } from '../db'
import { speak, speakWait } from '../audio'
import { PlayBtn } from '../components/Ko'
import { TEXTS } from './Reader'
import { getReads, pathOverview, isTextUnlocked } from '../progress'

// ---------- speech helpers ----------
type SR = { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; stop(): void; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const SRClass = (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition
export const canRecognize = !!SRClass

function recognize(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!SRClass) return reject(new Error('unsupported'))
    const r = new SRClass()
    r.lang = 'ko-KR'
    r.interimResults = false
    r.maxAlternatives = 1
    let got = ''
    r.onresult = (e) => (got = e.results[0][0].transcript)
    r.onerror = (e) => reject(new Error(e.error))
    r.onend = () => resolve(got)
    r.start()
  })
}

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

// One microphone stream for the whole page: opening the mic for every take loses the first syllables on phones.
let sharedStream: MediaStream | null = null
async function micStream() {
  if (sharedStream && sharedStream.getTracks().some((t) => t.readyState === 'live')) return sharedStream
  sharedStream = await navigator.mediaDevices.getUserMedia({
    // phone "call" processing (noise suppression / echo cancellation) can cut quiet speech; keep the voice natural
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  })
  return sharedStream
}
export function releaseMic() {
  sharedStream?.getTracks().forEach((t) => t.stop())
  sharedStream = null
}

function pickMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return types.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(t)) ?? ''
}

function useRecorder() {
  const [rec, setRec] = useState<MediaRecorder | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const [secs, setSecs] = useState(0)
  const [ready, setReady] = useState(false)
  const [info, setInfo] = useState('')
  const chunks = useRef<Blob[]>([])
  const raf = useRef(0)
  const timer = useRef(0)

  const start = async () => {
    stopAllAudio()
    const stream = await micStream()
    const mime = pickMime()
    const r = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
    chunks.current = []
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
    r.onstop = () => {
      cancelAnimationFrame(raf.current)
      clearInterval(timer.current)
      setLevel(0)
      setReady(false)
      // give the mic back right away: phones keep audio on the quiet "call" speaker while the mic is open
      releaseMic()
      const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' })
      setInfo(blob.size < 1500 ? 'empty' : `${Math.round(blob.size / 1024)} KB`)
      setUrl(blob.size < 1500 ? null : URL.createObjectURL(blob))
      setRec(null)
    }
    // live input level, so you can see the mic is hearing you
    try {
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      ctx.createMediaStreamSource(stream).connect(an)
      const buf = new Uint8Array(an.fftSize)
      const tick = () => {
        an.getByteTimeDomainData(buf)
        let peak = 0
        for (const v of buf) peak = Math.max(peak, Math.abs(v - 128))
        setLevel(Math.min(1, peak / 64))
        raf.current = requestAnimationFrame(tick)
      }
      tick()
      r.addEventListener('stop', () => ctx.close())
    } catch {
      /* meter is optional */
    }
    setSecs(0)
    const t0 = Date.now()
    timer.current = window.setInterval(() => {
      const s = (Date.now() - t0) / 1000
      setSecs(s)
      if (s > 20) r.stop() // safety: max 20 s per take
    }, 200)
    r.start(250) // collect data every 250 ms so nothing is lost at the end
    setRec(r)
    setInfo('')
    // the first fraction of a second is often lost on phones: only say "speak" once the recorder is running
    setTimeout(() => setReady(true), 400)
  }
  const stop = () => rec?.state === 'recording' && rec.stop()
  /** Fallback: the phone's own recorder (always works), via a file picker with capture. */
  const fromFile = (f: File) => {
    setUrl(URL.createObjectURL(f))
    setInfo('phone recorder')
  }
  return { recording: !!rec, url, level, secs, ready, info, start, stop, fromFile }
}

function stopAllAudio() {
  document.querySelectorAll('audio').forEach((a) => a.pause())
  try {
    speechSynthesis.cancel()
  } catch {
    /* ignore */
  }
}

// ---------- one sentence ----------
function SpeakItem({ ko, en, hideKo, onDone }: { ko: string; en: string; hideKo?: boolean; onDone: (score: number | null) => void }) {
  const r = useRecorder()
  const [showEn, setShowEn] = useState(false)
  const [reveal, setReveal] = useState(!hideKo)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<{ said: string; score: number } | null>(null)
  const [err, setErr] = useState('')

  const check = async () => {
    setErr('')
    setChecking(true)
    try {
      releaseMic() // speech recognition needs the microphone for itself
      const said = await recognize()
      setResult({ said, score: said ? similarity(ko, said) : 0 })
      if (!said) setErr("I didn't catch anything. Speak right after tapping, a bit louder.")
    } catch (e) {
      setErr(String((e as Error).message) === 'not-allowed' ? 'Microphone permission was denied.' : 'Speech check is not available right now (it needs internet).')
    }
    setChecking(false)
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
        <PlayBtn text={ko} slow label="▶ Model" />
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
          {r.recording ? (
            <>
              <button className="btn primary rec" onClick={r.stop}>
                ■ Stop · {r.secs.toFixed(0)}s
              </button>
              <span className={r.ready ? 'ok small' : 'muted small'}>{r.ready ? 'Speak now' : 'Get ready…'}</span>
              <span className="meter" aria-label="Microphone level">
                <span style={{ width: `${Math.round(r.level * 100)}%` }} />
              </span>
            </>
          ) : (
            <button className="btn" onClick={() => r.start().catch(() => setErr('Could not open the microphone. Allow microphone access for this site in the browser settings.'))}>
              ● {r.url ? 'Record again' : 'Record yourself'}
            </button>
          )}
          {!r.recording && (
            <label className="btn small ghost" title="Records with your phone's own recorder">
              🎙 Phone recorder
              <input type="file" accept="audio/*" capture="user" hidden onChange={(e) => e.target.files?.[0] && r.fromFile(e.target.files[0])} />
            </label>
          )}
          {r.info === 'empty' && <span className="bad small">Nothing was recorded. Try again, or use 🎙 Phone recorder.</span>}
          {r.url && !r.recording && (
            <>
              <audio className="my-voice" src={r.url} controls preload="auto" />
              <button className="btn small ghost" onClick={async () => { await speakWait(ko); new Audio(r.url!).play() }}>
                ⇄ Compare
              </button>
            </>
          )}
        </div>
        {canRecognize && (
          <div className="step-row">
            <span className="step-n">3</span>
            <button className="btn" onClick={check} disabled={checking}>
              {checking ? '🎙 Listening… speak now' : '🗣 Check my pronunciation'}
            </button>
          </div>
        )}
      </div>

      {result && result.said && (
        <div className="answer">
          <div className={`level ${result.score >= 85 ? 'ok' : result.score >= 60 ? '' : 'bad'}`}>{result.score}%</div>
          <div className="muted small">
            Heard: <span lang="ko">{result.said}</span>
          </div>
          <div className="small">{result.score >= 85 ? 'Clear! A Korean listener would understand you.' : result.score >= 60 ? 'Almost. Red syllables were not understood: listen with 🐢 and repeat those.' : 'Not understood yet. Listen with 🐢, repeat in small pieces, then try again.'}</div>
        </div>
      )}
      {err && <p className="bad small">{err}</p>}
      <button className="btn primary block" onClick={() => onDone(result?.score ?? null)}>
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

  useEffect(() => () => releaseMic(), [])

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
    const p = `You are my Korean conversation partner. I'm a beginner (around TOPIK 1). Talk with me in simple polite Korean (-아요/어요), one or two short sentences at a time, and ask me questions so I have to answer. Prefer these words that I know: ${words || 'basic everyday words'}. After each of my answers, if I made a mistake, give the corrected sentence in Korean and a one-line explanation in English, then continue the conversation. Start by greeting me and asking what I did today.`
    navigator.clipboard.writeText(p)
    alert('Prompt copied. Open the Claude app, start voice mode (or paste it in a chat) and talk in Korean. It uses your Claude plan, no extra cost.')
  }

  if (mode === 'menu')
    return (
      <div className="page">
        <h1>Speaking</h1>
        <p className="muted small">
          Free tools: your own recording to compare with the model, and the browser's speech recognition ("would a Korean understand you?"). Speech recognition sends the audio to the browser's service (Google on Chrome) and needs internet; recording stays on your device.
          {!canRecognize && ' This browser has no speech recognition: use Chrome or Edge for the pronunciation check.'}
        </p>
        <button className="card link" onClick={() => setMode('sentences')}>
          <strong>🗣 Shadow 5 sentences</strong>
          <span className="muted small">From words you learned recently. Listen → repeat → record → check. ~4 min.</span>
        </button>
        <div className="card">
          <strong>🎭 Role-play a dialogue</strong>
          <p className="muted small">The app plays the other person; you say your lines (checked by speech recognition).</p>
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
        <div className="card">
          <strong>💬 Free conversation (with Claude)</strong>
          <p className="muted small">A real back-and-forth needs an AI. This copies a ready prompt (with the words you know) to use in the Claude app's voice mode. It uses your plan, with no extra cost.</p>
          <button className="btn small" onClick={copyPrompt}>
            Copy conversation prompt
          </button>
        </div>
      </div>
    )

  if (mode === 'done') {
    const valid = scores.filter((x) => x >= 0)
    const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null
    return (
      <div className="page center">
        <div className="done-big">🎤</div>
        <h2>Speaking done</h2>
        {avg !== null && <p className="muted">Average clarity: {avg}%</p>}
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
