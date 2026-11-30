import { useEffect, useRef, useState } from 'react'
import { levelVoice } from './levelVoice'
import { stopSpeech } from './audio'

type Phase = 'idle' | 'opening' | 'recording' | 'finishing'
interface Attempt {
  stream?: MediaStream
  recorder?: MediaRecorder
  context?: AudioContext
  timer?: number
}
function release(a: Attempt) {
  clearInterval(a.timer)
  if (a.recorder) {
    const r = a.recorder
    r.ondataavailable = r.onstop = r.onerror = null
    if (r.state !== 'inactive') { try { r.stop() } catch { /* already stopped */ } }
  }
  a.stream?.getTracks().forEach(t => t.stop())
  if (a.context && a.context.state !== 'closed') void a.context.close().catch(() => {})
}
function micError(e: unknown) {
  switch ((e as DOMException)?.name) {
    case 'NotAllowedError': return 'Microphone access was declined. Allow microphone access in the site settings, or choose an audio file.'
    case 'NotFoundError': return 'No microphone was found. Connect one or choose an audio file.'
    case 'NotReadableError': return 'The microphone is busy. Close other recording apps and try again.'
    default: return 'Recording was interrupted. Try again or choose an audio file.'
  }
}
export function useRecorder() {
  const active = useRef<Attempt | null>(null)
  const preview = useRef('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [clip, setClip] = useState<{url: string; type: string} | null>(null)
  const [error, setError] = useState('')
  const [level, setLevel] = useState(0)
  const [seconds, setSeconds] = useState(0)

  function cancel() {
    const a = active.current
    active.current = null
    if (a) release(a)
    setPhase('idle')
  }
  useEffect(() => {
    // A mobile permission prompt may briefly hide the page before it opens the mic.
    const hide = () => { if (document.hidden && active.current?.recorder) cancel() }
    window.addEventListener('pagehide', cancel)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', cancel)
      document.removeEventListener('visibilitychange', hide)
      if (active.current) release(active.current)
      active.current = null
      if (preview.current) URL.revokeObjectURL(preview.current)
    }
  }, [])
  function publish(blob: Blob) {
    const url = URL.createObjectURL(blob)
    if (preview.current) URL.revokeObjectURL(preview.current)
    preview.current = url
    setClip({url, type: blob.type})
  }
  function importFile(file: File) {
    if (active.current) return
    publish(file)
    setError('')
  }
  function stop() {
    const r = active.current?.recorder
    if (r?.state === 'recording') {
      setPhase('finishing')
      try { r.stop() } catch (e) { cancel(); setError(micError(e)) }
    }
  }
  async function start() {
    if (active.current) return
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record here. Use the phone recorder below.')
      return
    }
    stopSpeech()
    document.querySelectorAll('audio').forEach(a => a.pause())
    const a: Attempt = {}
    active.current = a
    setPhase('opening')
    setLevel(0)
    setSeconds(0)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: true } })
      if (active.current !== a) { stream.getTracks().forEach(t => t.stop()); return }
      if (document.hidden) { stream.getTracks().forEach(t => t.stop()); cancel(); setError('Return to this screen and tap Record again.'); return }
      a.stream = stream
      // The browser chooses its native container and codec.
      const r = new MediaRecorder(stream)
      a.recorder = r
      const chunks: Blob[] = []
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      r.onerror = () => { if (active.current === a) { cancel(); setError(micError(null)) } }
      r.onstop = async () => {
        if (active.current !== a) return
        release(a)
        setPhase('finishing')
        const raw = new Blob(chunks, { type: r.mimeType || chunks[0]?.type })
        if (!raw.size) { cancel(); setError('No audio was captured. Please record again.'); return }
        const adjusted = await levelVoice(raw)
        if (active.current !== a) return
        publish(adjusted)
        cancel()
      }
      stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (active.current === a && r.state === 'recording') stop()
      })
      r.start()
      setPhase('recording')
      const began = performance.now()
      let analyser: AnalyserNode | undefined
      try {
        const ctx = a.context = new AudioContext()
        analyser = ctx.createAnalyser()
        ctx.createMediaStreamSource(stream).connect(analyser)
        void ctx.resume().catch(() => {})
      } catch { /* The level meter is optional. */ }
      const buf = new Uint8Array(analyser?.fftSize || 0)
      a.timer = window.setInterval(() => {
        const elapsed = (performance.now() - began) / 1000
        setSeconds(Math.floor(elapsed))
        if (analyser) {
          analyser.getByteTimeDomainData(buf)
          setLevel(Math.min(1, Math.max(...buf.map(v => Math.abs(v - 128))) / 48))
        }
        if (elapsed >= 20) stop()
      }, 150)
    } catch (e) {
      if (active.current === a) { cancel(); setError(micError(e)) }
    }
  }
  return { phase, clip, level, seconds, error, start, stop, cancel, importFile }
}
