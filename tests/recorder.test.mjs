import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => server.close())
const { createRecorder } = await server.ssrLoadModule('/src/useRecorder.ts')
const { TakeControls } = await server.ssrLoadModule('/src/pages/Speak.tsx')

function stream() {
  const track = Object.assign(new EventTarget(), { stops: 0, stop() { this.stops++ } })
  return { track, getTracks: () => [track], getAudioTracks: () => [track] }
}
function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  globalThis.window = Object.assign(new EventTarget(), { setTimeout, setInterval, clearTimeout, clearInterval })
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  const requests = [], engines = [], recorders = [], results = [], errors = []
  const events = []
  window.SpeechRecognition = class {
    start() { engines.push(this) }
    abort() { events.push('abort'); this.onend?.() }
  }
  globalThis.MediaRecorder = class {
    state = 'inactive'
    mimeType = 'audio/mp4'
    constructor() { recorders.push(this) }
    start() { this.state = 'recording' }
    stop() { this.state = 'inactive' }
  }
  navigator.mediaDevices = { getUserMedia() {
    events.push('open')
    const request = Promise.withResolvers()
    requests.push(request)
    return request.promise
  } }
  const state = { phase: 'idle', checkPhase: 'idle' }
  const recorder = createRecorder(patch => Object.assign(state, patch))
  const detach = recorder.attach()
  t.after(() => {
    detach()
    delete navigator.mediaDevices
    for (const name of ['MediaRecorder', 'OfflineAudioContext', 'window', 'document']) delete globalThis[name]
  })
  function hide(value) {
    document.hidden = value
    document.dispatchEvent(new Event('visibilitychange'))
  }
  const check = () => recorder.check(said => results.push(said), message => errors.push(message))
  return { recorder, state, requests, engines, recorders, results, errors, events, check, detach, hide }
}

for (const listening of [false, true]) {
  test('Record takes over ' + (listening ? 'a listening check with an existing take' : 'a hung opening check') + ' in one tap', async t => {
    const { recorder, state, requests, engines, recorders, results, errors, events, check } = setup(t)
    if (listening) recorder.importFile(new File(['previous'], 'phone.m4a'))
    const previous = state.clip
    const oldCheck = check()
    const old = engines[0]
    const { onresult, onstart, onerror, onend } = old
    if (listening) onstart()
    const button = TakeControls({ recorder: { ...recorder, ...state }, beforeRecord() {} })
    assert.equal(button.type, 'button')
    assert.ok(!button.props.disabled)
    assert.equal(button.props.children, listening ? 'Record again' : 'Record my voice')
    button.props.onClick()
    assert.deepEqual(events, ['abort', 'open'])
    assert.equal(state.phase, 'opening')
    assert.equal(state.checkPhase, 'idle')
    button.props.onClick()
    assert.equal(requests.length, 1)
    onstart()
    onresult({ results: [{ isFinal: true, 0: { transcript: '어제' } }] })
    onerror({ error: 'network' })
    onend()
    requests[0].reject(new DOMException('busy', 'NotReadableError'))
    await oldCheck
    await Promise.resolve()
    t.mock.timers.tick(250)
    assert.equal(requests.length, 2)
    const source = stream()
    requests[1].resolve(source)
    await Promise.resolve()
    await check()
    assert.equal(engines.length, 1)
    assert.equal(state.phase, 'recording')
    assert.equal(state.clip, previous)
    assert.deepEqual([results, errors], [[], []])
    const native = recorders[0]
    native.ondataavailable({ data: new Blob(['new take']) })
    recorder.stop()
    await native.onstop()
    assert.equal(source.track.stops, 1)
    assert.equal(await resolveObjectURL(state.clip.url).text(), 'new take')
    if (previous) assert.equal(resolveObjectURL(previous.url), undefined)
    const second = check()
    onend()
    assert.equal(state.checkPhase, 'opening')
    engines[1].onresult({ results: [{ isFinal: true, 0: { transcript: '오늘' } }] })
    engines[1].onend()
    await second
    assert.deepEqual(results, ['오늘'])
  })
}

test('busy hardware retries twice, permission denial never retries', async t => {
  const { recorder, requests, state } = setup(t)
  recorder.start()
  for (const delay of [250, 600]) {
    requests.at(-1).reject(new DOMException('busy', 'NotReadableError'))
    await Promise.resolve()
    t.mock.timers.tick(delay)
  }
  assert.equal(requests.length, 3)
  requests[2].reject(new DOMException('busy', 'NotReadableError'))
  await Promise.resolve()
  assert.match(state.error, /busy/)
  recorder.start()
  requests[3].reject(new DOMException('denied', 'NotAllowedError'))
  await Promise.resolve()
  t.mock.timers.tick(25_000)
  assert.equal(state.phase, 'idle')
  assert.match(state.error, /declined/)
  assert.equal(requests.length, 4)
})

for (const interrupt of ['cancel', 'hidden', 'pagehide', 'unmount']) {
  test(interrupt + ' prevents a scheduled microphone retry', async t => {
    const { recorder, requests, hide, detach } = setup(t)
    recorder.start()
    requests[0].reject(new DOMException('busy', 'AbortError'))
    await Promise.resolve()
    if (interrupt === 'hidden') hide(true)
    if (interrupt === 'pagehide') window.dispatchEvent(new Event('pagehide'))
    if (interrupt === 'unmount') detach()
    if (interrupt === 'cancel') recorder.cancel()
    t.mock.timers.tick(30_000)
    assert.equal(requests.length, 1)
  })
}

test('late permission after timeout cannot replace a retry; brief permission-sheet hide is tolerated', async t => {
  const { recorder, requests, state, hide } = setup(t)
  recorder.start()
  t.mock.timers.tick(20_000)
  assert.match(state.error, /did not open/)
  recorder.start()
  hide(true)
  hide(false)
  const late = stream(), current = stream()
  requests[0].resolve(late)
  requests[1].resolve(current)
  await Promise.resolve()
  assert.equal(late.track.stops, 1)
  assert.equal(current.track.stops, 0)
  assert.equal(state.phase, 'recording')
  hide(true)
  assert.equal(current.track.stops, 1)
  assert.equal(state.phase, 'idle')
})

test('auto-stop releases stalled hardware and keeps the previous take', async t => {
  const { recorder, state, requests } = setup(t)
  recorder.importFile(new File(['previous'], 'phone.m4a'))
  const previous = state.clip
  recorder.start()
  const source = stream()
  requests[0].resolve(source)
  await Promise.resolve()
  t.mock.timers.tick(20_000)
  assert.equal(state.phase, 'finishing')
  t.mock.timers.tick(3000)
  assert.equal(source.track.stops, 1)
  assert.equal(state.phase, 'idle')
  assert.match(state.error, /did not finish/)
  assert.equal(state.clip, previous)
})

test('a stalled decoder releases the mic first, then falls back to original audio', async t => {
  const { recorder, state, requests, recorders } = setup(t)
  const decoder = Promise.withResolvers()
  globalThis.OfflineAudioContext = class { decodeAudioData() { return decoder.promise } }
  recorder.start()
  const source = stream()
  requests[0].resolve(source)
  await Promise.resolve()
  recorders[0].ondataavailable({ data: new Blob(['original']) })
  source.track.dispatchEvent(new Event('ended'))
  const processing = recorders[0].onstop()
  assert.equal(source.track.stops, 1)
  t.mock.timers.tick(3000)
  assert.equal(await resolveObjectURL(state.clip.url).text(), 'original')
  recorder.importFile(new File(['newer'], 'phone.m4a'))
  const newer = state.clip
  decoder.reject(new Error('cannot decode'))
  await processing
  assert.equal(state.clip, newer)
})

test('unsupported capture and empty files leave phone-file playback usable', t => {
  const { recorder, state, detach } = setup(t)
  delete globalThis.MediaRecorder
  recorder.start()
  assert.match(state.error, /phone recorder/)
  recorder.importFile(new File(['phone'], 'take.m4a', { type: 'audio/mp4' }))
  const { url, type } = state.clip
  assert.equal(type, 'audio/mp4')
  recorder.importFile(new File([], 'empty'))
  assert.match(state.error, /empty/)
  assert.equal(state.clip.url, url)
  detach()
  assert.equal(resolveObjectURL(url), undefined)
})
