import assert from 'node:assert/strict'
import test from 'node:test'
import { recognize } from '../src/recognition.ts'

function browser(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout })
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  t.after(() => { delete globalThis.window; delete globalThis.document })
  const engines = []
  window.webkitSpeechRecognition = class {
    constructor() { engines.push(this) }
    start() {}
    abort() {
      this.aborted = true
      this.onerror?.({ error: 'aborted' })
      this.onend?.()
    }
  }
  return () => {
    const controller = new AbortController()
    const listening = t.mock.fn()
    const result = recognize(controller.signal, listening)
    return { engine: engines.at(-1), controller, result, listening }
  }
}

const final = transcript => ({ isFinal: true, 0: { transcript } })

test('prefixed engine waits for mic readiness, keeps final Korean text, and releases on end', async t => {
  const { engine, result, listening } = browser(t)()
  assert.equal(engine.lang, 'ko-KR')
  assert.equal(listening.mock.callCount(), 0)
  engine.onstart()
  assert.equal(listening.mock.callCount(), 1)
  engine.onresult({ results: [{ ...final('wrong'), isFinal: false }] })
  engine.onresult({ results: [final('안녕'), final('하세요 ')] })
  engine.onend()
  assert.equal(await result, '안녕 하세요')
  assert.equal(engine.aborted, undefined)
  assert.equal(engine.onresult, null)
})

test('final transcript survives a missing end event', async t => {
  const { engine, result } = browser(t)()
  engine.onresult({ results: [final('오늘')] })
  t.mock.timers.tick(1000)
  assert.equal(await result, '오늘')
  assert.equal(engine.aborted, true)
})

test('permission and listening each time out and leave a working retry', async t => {
  const start = browser(t)
  const first = start()
  t.mock.timers.tick(20_000)
  await assert.rejects(first.result, /timeout/)
  const second = start()
  t.mock.timers.tick(19_000)
  second.engine.onstart()
  t.mock.timers.tick(19_000)
  assert.equal(second.engine.aborted, undefined)
  t.mock.timers.tick(1000)
  await assert.rejects(second.result, /timeout/)
  assert.ok(first.engine.aborted && second.engine.aborted)
  const third = start()
  third.engine.onresult({ results: [final('다시')] })
  third.engine.onend()
  assert.equal(await third.result, '다시')
})

test('cancellation ignores queued callbacks from the previous attempt', async t => {
  const start = browser(t)
  const old = start()
  const { onstart, onresult, onend } = old.engine
  old.controller.abort()
  const next = start()
  onstart()
  onresult({ results: [final('어제')] })
  onend()
  await assert.rejects(old.result, { name: 'AbortError' })
  assert.equal(old.listening.mock.callCount(), 0)
  next.engine.onresult({ results: [final('오늘')] })
  next.engine.onend()
  assert.equal(await next.result, '오늘')
})

test('brief permission-sheet hide is tolerated; background capture and page exit are cancelled', async t => {
  const start = browser(t)
  const first = start()
  const hide = hidden => {
    document.hidden = hidden
    document.dispatchEvent(new Event('visibilitychange'))
  }
  hide(true)
  hide(false)
  first.engine.onstart()
  assert.equal(first.listening.mock.callCount(), 1)
  hide(true)
  await assert.rejects(first.result, /background/)
  assert.equal(first.engine.aborted, true)
  hide(false)
  const second = start()
  window.dispatchEvent(new Event('pagehide'))
  await assert.rejects(second.result, /background/)
  assert.equal(second.engine.aborted, true)
})

test('empty results, silence, service errors and synchronous start failures are retryable', async t => {
  const start = browser(t)
  for (const end of [
    e => e.onend(),
    e => e.onnomatch(),
    e => e.onresult({ results: [final('  ')] }),
  ]) {
    const { engine, result } = start()
    end(engine)
    await assert.rejects(result, /no-speech/)
    assert.equal(engine.onend, null)
  }
  const denied = start()
  denied.engine.onerror({ error: 'not-allowed' })
  await assert.rejects(denied.result, /not-allowed/)
  assert.equal(denied.engine.aborted, true)
  window.webkitSpeechRecognition.prototype.start = () => { throw new Error('busy') }
  const busy = start()
  await assert.rejects(busy.result, /busy/)
  assert.equal(busy.engine.onstart, null)
  delete window.webkitSpeechRecognition
  await assert.rejects(start().result, /unsupported/)
})
