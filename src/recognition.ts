type Result = { isFinal: boolean; 0?: { transcript: string } }
interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onresult: ((event: { results: ArrayLike<Result> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onnomatch: (() => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
}

function recognitionClass() {
  if (typeof window === 'undefined') return
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

export const canRecognize = !!recognitionClass()

export function recognitionMessage(error: unknown) {
  const reason = error instanceof Error ? error.message : ''
  switch (reason) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Speech check permission was denied. Allow access in your browser or compare your recording with the model.'
    case 'no-speech':
      return 'No words were heard. Tap the check again and speak after the listening prompt.'
    case 'timeout':
      return 'The speech check timed out. Try again or compare your recording with the model.'
    case 'background':
      return 'The speech check was interrupted. Tap the check again when you are ready.'
    case 'audio-capture':
      return 'The speech check could not open the microphone. Try again or use the phone recorder.'
    default:
      return 'Speech check is unavailable. Check your connection or compare your recording with the model.'
  }
}

/** One live utterance. Some engines deliver a final result or an error without an end event. */
export function recognize(signal: AbortSignal, onListening: () => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const Engine = recognitionClass()
    if (signal.aborted) return reject(signal.reason)
    if (!Engine) return reject(new Error('unsupported'))
    const engine = new Engine()
    engine.lang = 'ko-KR'
    engine.interimResults = false
    engine.maxAlternatives = 1
    let listening = false
    let settled = false
    let transcript = ''
    let timer: number

    function cleanup(abort: boolean) {
      settled = true
      window.clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      window.removeEventListener('pagehide', background)
      document.removeEventListener('visibilitychange', visibility)
      engine.onstart = engine.onresult = engine.onnomatch = engine.onerror = engine.onend = null
      if (abort) {
        try { engine.abort() } catch { /* already ended */ }
      }
    }
    function fail(reason: unknown) {
      if (settled) return
      cleanup(true)
      reject(reason)
    }
    function finish(abort: boolean) {
      if (settled) return
      cleanup(abort)
      if (transcript) resolve(transcript)
      else reject(new Error('no-speech'))
    }
    function cancel() { fail(signal.reason) }
    function background() { fail(new Error('background')) }
    function visibility() {
      // Permission prompts can briefly hide a mobile page before capture starts.
      if (listening && document.hidden) background()
    }
    function armTimeout() {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => fail(new Error('timeout')), 20_000)
    }

    signal.addEventListener('abort', cancel, { once: true })
    window.addEventListener('pagehide', background)
    document.addEventListener('visibilitychange', visibility)
    engine.onstart = () => {
      if (settled || listening || transcript) return
      if (document.hidden) return background()
      listening = true
      armTimeout()
      onListening()
    }
    engine.onresult = ({ results }) => {
      if (settled || transcript) return
      const words = Array.from(results).filter(result => result.isFinal)
      if (!words.length) return
      transcript = words.map(result => result[0]?.transcript.trim()).filter(Boolean).join(' ')
      if (!transcript) return fail(new Error('no-speech'))
      // Normally end signals that the mic is free for the next take.
      window.clearTimeout(timer)
      timer = window.setTimeout(() => finish(true), 750)
    }
    engine.onerror = event => fail(new Error(event.error))
    engine.onnomatch = () => fail(new Error('no-speech'))
    engine.onend = () => finish(false)
    armTimeout()
    try { engine.start() } catch (error) { fail(error) }
  })
}
