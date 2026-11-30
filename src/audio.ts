interface Manifest {
  voices: string[]
  files: Record<string, { h: string; v: number[] }>
}

let manifestP: Promise<Manifest | null> | null = null
let normIndex: Map<string, string> | null = null

// ONE reusable player. Phones only allow audio that started from a tap; a player that was
// "unlocked" by the first tap keeps working for later automatic plays (new Audio() each time does not).
const player: HTMLAudioElement | null = typeof Audio !== 'undefined' ? new Audio() : null
let current: HTMLAudioElement | null = player
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
if (player && typeof window !== 'undefined') {
  player.preload = 'auto'
  const unlock = () => {
    if (player.src) return
    player.src = SILENT
    player.play().catch(() => {})
  }
  window.addEventListener('pointerdown', unlock, { once: true, capture: true })
  window.addEventListener('keydown', unlock, { once: true, capture: true })
}

function loadManifest() {
  if (!manifestP)
    manifestP = fetch('audio/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((m) => {
        if (!m) manifestP = null // retry next time instead of caching the failure
        return m
      })
  return manifestP
}
loadManifest()

/** Per-device preference: use the second (male) voice in listening drills. */
export function extraVoice(): boolean {
  try {
    return localStorage.getItem('extraVoice') === '1'
  } catch {
    return false
  }
}
export function setExtraVoice(on: boolean) {
  try {
    localStorage.setItem('extraVoice', on ? '1' : '0')
  } catch {
    /* ignore */
  }
}

const onlyKo = (x: string) => x.replace(/[^가-힣]/g, '')

/** Finds the recording even if spacing or punctuation differ slightly. */
function findFile(m: Manifest, t: string) {
  if (m.files[t]) return m.files[t]
  if (!normIndex) {
    normIndex = new Map()
    for (const k of Object.keys(m.files)) if (!normIndex.has(onlyKo(k))) normIndex.set(onlyKo(k), k)
  }
  const k = normIndex.get(onlyKo(t))
  return k ? m.files[k] : undefined
}

function ttsVoice(): SpeechSynthesisVoice | undefined {
  const vs = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('ko'))
  return vs.find((v) => /natural|online|neural/i.test(v.name)) ?? vs.find((v) => /google/i.test(v.name)) ?? vs[0]
}

let playbackId = 0
export function stopSpeech() {
  playbackId++
  player?.pause()
  window.speechSynthesis?.cancel()
}

async function playUrl(url: string, rate: number | undefined, request: number): Promise<boolean> {
  if (!player) return false
  player.pause()
  player.src = url
  player.defaultPlaybackRate = rate ?? 1
  player.playbackRate = rate ?? 1
  ;(player as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true
  try {
    await player.play()
    return true
  } catch (e) {
    if ((e as DOMException).name === 'NotAllowedError') {
      // the browser wants a tap first
      window.dispatchEvent(new CustomEvent('audio-blocked'))
      return true
    }
    // network / decoding hiccup: try once more
    await new Promise((r) => setTimeout(r, 300))
    try {
      if (request !== playbackId) return true
      player.load()
      await player.play()
      return true
    } catch {
      return false
    }
  }
}

/** Play Korean text. Uses pre-generated neural MP3 when available, else the browser voice. */
export async function speak(text: string, opts: { voice?: number | 'random'; rate?: number } = {}) {
  const t = text.trim()
  if (!t) return
  stopSpeech()
  const request = playbackId
  current = player
  const m = await loadManifest()
  if (request !== playbackId) return
  const f = m ? findFile(m, t) : undefined
  if (m && f) {
    // default: the female voice only. The male voice joins "random" plays only if turned on in Settings.
    const pool = extraVoice() ? f.v : f.v.filter((x) => x === 0)
    const v = opts.voice === 'random' ? (pool.length ? pool : f.v)[Math.floor(Math.random() * (pool.length || f.v.length))] : f.v.includes(opts.voice ?? 0) ? (opts.voice ?? 0) : f.v[0]
    if (await playUrl(`audio/${m.voices[v]}/${f.h}.mp3`, opts.rate, request)) return
  }
  if (request !== playbackId) return
  const v = 'speechSynthesis' in window ? ttsVoice() : undefined
  if (!v) {
    // no recorded audio and no Korean voice in this browser: tell the user instead of failing silently
    window.dispatchEvent(new CustomEvent('audio-missing', { detail: t }))
    return
  }
  const u = new SpeechSynthesisUtterance(t)
  u.lang = 'ko-KR'
  u.rate = opts.rate ?? 0.9
  u.voice = v
  speechSynthesis.speak(u)
}

/** Play and resolve when the clip has finished (used by "Play all"). */
export async function speakWait(text: string, opts: { rate?: number } = {}) {
  await speak(text, opts)
  const a = current
  if (a && !a.paused) {
    await new Promise<void>((res) => {
      const done = () => {
        a.removeEventListener('ended', done)
        a.removeEventListener('pause', done)
        res()
      }
      a.addEventListener('ended', done)
      a.addEventListener('pause', done)
    })
  } else await new Promise((r) => setTimeout(r, text.length * 120 + 400))
}

export async function voiceCount(text: string): Promise<number> {
  const m = await loadManifest()
  return m?.files[text.trim()]?.v.length ?? 0
}
