interface Manifest {
  voices: string[]
  files: Record<string, { h: string; v: number[] }>
}

let manifestP: Promise<Manifest | null> | null = null
let current: HTMLAudioElement | null = null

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

function ttsVoice(): SpeechSynthesisVoice | undefined {
  const vs = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('ko'))
  return vs.find((v) => /natural|online|neural/i.test(v.name)) ?? vs.find((v) => /google/i.test(v.name)) ?? vs[0]
}

/** Play Korean text. Uses pre-generated neural MP3 when available, else the browser voice. */
export async function speak(text: string, opts: { voice?: number | 'random'; rate?: number } = {}) {
  const t = text.trim()
  if (!t) return
  current?.pause()
  speechSynthesis?.cancel()
  const m = await loadManifest()
  const f = m?.files[t]
  if (m && f) {
    const v = opts.voice === 'random' ? f.v[Math.floor(Math.random() * f.v.length)] : f.v.includes(opts.voice ?? 0) ? (opts.voice ?? 0) : f.v[0]
    current = new Audio(`audio/${m.voices[v]}/${f.h}.mp3`)
    if (opts.rate) current.playbackRate = opts.rate
    try {
      await current.play()
      return
    } catch {
      /* fall through to TTS */
    }
  }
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
      a.onended = () => res()
      a.onpause = () => res()
    })
  } else await new Promise((r) => setTimeout(r, text.length * 120 + 400))
}

export async function voiceCount(text: string): Promise<number> {
  const m = await loadManifest()
  return m?.files[text.trim()]?.v.length ?? 0
}
