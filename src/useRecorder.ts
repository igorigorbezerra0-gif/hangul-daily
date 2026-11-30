import { useEffect, useState } from 'react'
import { levelVoice } from './levelVoice'
import { recognize, recognitionMessage } from './recognition'

type Phase = 'idle' | 'opening' | 'recording' | 'finishing'
const MIC_RETRY_DELAYS = [250, 600]
interface Attempt {
  stream?: MediaStream
  recorder?: MediaRecorder
  context?: AudioContext
  meter?: number
  deadline?: number
  retry?: number
  onTrackEnded?: () => void
  stopping?: boolean
}
function release(a: Attempt) {
  window.clearInterval(a.meter)
  window.clearTimeout(a.deadline)
  window.clearTimeout(a.retry)
  a.retry = undefined
  if (a.recorder) {
    const r = a.recorder
    r.ondataavailable = r.onstop = r.onerror = null
    if (r.state !== 'inactive') { try { r.stop() } catch { /* already stopped */ } }
    a.recorder = undefined
  }
  a.stream?.getTracks().forEach(track => {
    if (a.onTrackEnded) track.removeEventListener('ended', a.onTrackEnded)
    track.stop()
  })
  a.stream = undefined
  if (a.context && a.context.state !== 'closed') void a.context.close().catch(() => {})
  a.context = undefined
}
function micError(e: unknown) {
  switch ((e as DOMException)?.name) {
    case 'NotAllowedError': return 'Microphone access was declined. Allow microphone access in the site settings, or choose an audio file.'
    case 'NotFoundError': return 'No microphone was found. Connect one or choose an audio file.'
    case 'TrackStartError':
    case 'NotReadableError': return 'The microphone is busy. Close other recording apps and try again, or use the phone recorder.'
    default: return 'Recording was interrupted. Try again or choose an audio file.'
  }
}
interface RecorderState {
  phase: Phase
  checkPhase: 'idle' | 'opening' | 'listening'
  clip: { url: string; type: string } | null
  error: string
  level: number
  elapsedMs: number
}
const initial: RecorderState = { phase: 'idle', checkPhase: 'idle', clip: null, error: '', level: 0, elapsedMs: 0 }

export function createRecorder(update: (patch: Partial<RecorderState>) => void) {
  let active: Attempt | null = null
  let recognition: AbortController | null = null
  let preview = ''

  function cancelCheck() {
    const previous = recognition
    if (!previous) return
    recognition = null
    previous.abort()
    update({ checkPhase: 'idle' })
  }
  async function check(onResult: (said: string) => void, onError: (message: string) => void) {
    if (active || recognition) return
    const controller = new AbortController()
    recognition = controller
    update({ checkPhase: 'opening', error: '' })
    try {
      const said = await recognize(controller.signal, () => update({ checkPhase: 'listening' }))
      if (recognition === controller) onResult(said)
    } catch (error) {
      if (recognition === controller) onError(recognitionMessage(error))
    } finally {
      if (recognition === controller) {
        recognition = null
        update({ checkPhase: 'idle' })
      }
    }
  }
  function cancel() {
    const a = active
    active = null
    if (a) release(a)
    update({ phase: 'idle' })
  }
  function fail(a: Attempt, message: string) {
    if (active !== a) return
    cancel()
    update({ error: message })
  }
  function attach() {
    // A mobile permission prompt may briefly hide the page before it opens the mic.
    const hide = () => {
      const a = active
      if (document.hidden && a && (a.recorder || a.retry !== undefined)) {
        fail(a, 'Recording was interrupted. Return to this screen and tap Record again.')
      }
    }
    window.addEventListener('pagehide', cancel)
    document.addEventListener('visibilitychange', hide)
    return () => {
      recognition?.abort()
      recognition = null
      window.removeEventListener('pagehide', cancel)
      document.removeEventListener('visibilitychange', hide)
      const a = active
      active = null
      if (a) release(a)
      if (preview) URL.revokeObjectURL(preview)
      preview = ''
    }
  }
  function publish(blob: Blob) {
    const url = URL.createObjectURL(blob)
    if (preview) URL.revokeObjectURL(preview)
    preview = url
    update({ clip: { url, type: blob.type } })
  }
  function importFile(file: File) {
    if (active || recognition) return
    if (!file.size) {
      update({ error: 'The file is empty. Record again or choose a different audio file.' })
      return
    }
    publish(file)
    update({ error: '' })
  }
  function stop() {
    const a = active
    if (!a?.recorder || a.stopping) return
    a.stopping = true
    update({ phase: 'finishing' })
    window.clearInterval(a.meter)
    window.clearTimeout(a.deadline)
    a.deadline = window.setTimeout(() => fail(a, 'The recorder did not finish. Try again or use the phone recorder.'), 3000)
    try {
      if (a.recorder.state !== 'inactive') a.recorder.stop()
    } catch (e) { fail(a, micError(e)) }
  }
  function recordStream(a: Attempt, stream: MediaStream) {
    // The browser chooses its native container and codec.
    const r = new MediaRecorder(stream)
    a.recorder = r
    const chunks: Blob[] = []
    r.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    r.onerror = () => fail(a, micError(null))
    r.onstop = async () => {
      if (active !== a || a.recorder !== r) return
      release(a)
      update({ phase: 'finishing' })
      const raw = new Blob(chunks, { type: r.mimeType || chunks[0]?.type })
      if (!raw.size) { fail(a, 'No audio was captured. Record again or use the phone recorder.'); return }
      const finish = (blob: Blob) => {
        if (active !== a) return
        publish(blob)
        cancel()
      }
      // Decoding is optional. Keep the native clip even if the decoder stalls.
      a.deadline = window.setTimeout(() => finish(raw), 3000)
      finish(await levelVoice(raw).catch(() => raw))
    }
    const onTrackEnded = () => { if (active === a) stop() }
    a.onTrackEnded = onTrackEnded
    stream.getAudioTracks().forEach(track => track.addEventListener('ended', onTrackEnded))
    r.start(250)
    update({ phase: 'recording' })
    const began = performance.now()
    a.deadline = window.setTimeout(() => { if (active === a) stop() }, 20_000)
    let analyser: AnalyserNode | undefined
    try {
      const ctx = a.context = new AudioContext()
      analyser = ctx.createAnalyser()
      ctx.createMediaStreamSource(stream).connect(analyser)
      void ctx.resume().catch(() => {})
    } catch { /* The level meter is optional. */ }
    const buf = new Uint8Array(analyser?.fftSize || 0)
    a.meter = window.setInterval(() => {
      if (active !== a || a.stopping) return
      let level = 0
      if (analyser) {
        analyser.getByteTimeDomainData(buf)
        level = Math.min(1, Math.max(...buf.map(v => Math.abs(v - 128))) / 48)
      }
      update({ elapsedMs: performance.now() - began, level })
    }, 150)
  }
  function start() {
    if (active) return
    cancelCheck()
    update({ error: '' })
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      update({ error: 'This browser cannot record here. Use the phone recorder below.' })
      return
    }
    const a: Attempt = {}
    active = a
    update({ phase: 'opening', elapsedMs: 0, level: 0 })
    a.deadline = window.setTimeout(() => fail(a, 'The microphone did not open. Try again or use the phone recorder.'), 20_000)
    // Recognition can acknowledge abort before the phone releases its audio device.
    async function open(attempt: number) {
      if (active !== a) return
      if (document.hidden) { fail(a, 'Return to this screen and tap Record again.'); return }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: true, noiseSuppression: false } })
        if (active !== a) { stream.getTracks().forEach(t => t.stop()); return }
        a.stream = stream
        if (document.hidden) { fail(a, 'Return to this screen and tap Record again.'); return }
        window.clearTimeout(a.deadline)
        recordStream(a, stream)
      } catch (e) {
        if (active !== a) return
        const delay = MIC_RETRY_DELAYS[attempt]
        const busy = ['NotReadableError', 'TrackStartError', 'AbortError'].includes((e as DOMException)?.name)
        if (!a.stream && busy && delay !== undefined && !document.hidden) {
          a.retry = window.setTimeout(() => void open(attempt + 1), delay)
        } else fail(a, micError(e))
      }
    }
    void open(0)
  }
  return { attach, start, stop, cancel, importFile, check, cancelCheck }
}

export function useRecorder() {
  const [state, setState] = useState(initial)
  const [recorder] = useState(() => createRecorder(patch => setState(previous => ({ ...previous, ...patch }))))
  useEffect(recorder.attach, [recorder])
  return { ...recorder, ...state, seconds: Math.floor(state.elapsedMs / 1000), ready: state.elapsedMs >= 400 }
}
