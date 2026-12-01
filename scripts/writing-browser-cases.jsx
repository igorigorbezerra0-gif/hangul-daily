import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '../src/App'
import { db, today } from '../src/db'
import { CONTENT_VERSION } from '../src/content'
import { nextStep, todayPlan, stepRoute, UNITS, LEVELS } from '../src/progress'
import { exportBackup, importBackup } from '../src/backup'
import { dayKey, passKey, skillStatus, rewards, comprehension, validSkillKey } from '../src/skillGoals'
import { journeyHistory } from '../src/journey'
import { loadWorkshop } from '../src/writingProgress'
import { markKnown } from '../src/srs'
import { practiceKey } from '../src/writingWorkshop'
import { hangulGuides } from '../src/hangulGuides'
import reading from '../content/reading.json'
import hangul from '../content/decks/hangul.json'
import '../src/styles.css'

const assert = (condition, message) => { if (!condition) throw new Error(message) }
const root = document.getElementById('root')
const get = async key => (await db.kv.get(key))?.value
const put = (key, value) => db.kv.put({ key, value })
const until = async condition => {
  for (let i = 0; i < 5000; i++) {
    if (condition()) return
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  throw new Error('Timed out waiting for ' + condition.toString() + ' · ' + root.innerText.slice(-300))
}
const button = label => [...root.querySelectorAll('button')].find(b => b.textContent === label)
const click = label => { assert(button(label), 'Missing button ' + label); button(label).click() }
const route = path => { location.hash = path }
const heading = text => root.querySelector('h1')?.textContent === text
const check = name => { document.querySelector('#checks').textContent += name + '\n' }
const rateMark = (at, again = true) => ({ at, again, format: 'recall' })
const setAnswer = value => {
  const input = root.querySelector('input[lang="ko"]')
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function run() {
  // The runner uses a fresh browser profile and a generated local file, never the app's serving origin.
  assert(location.protocol === 'file:' && document.body.dataset.fixture === 'workshop', 'Expected isolated local fixture')
  const h2 = UNITS.find(u => u.id === 'h2')
  const ids = [...h2.noteIds.slice(0, 4), h2.noteIds.at(-1)]
  const notes = ids.map((id, order) => {
    const [ko, en, example] = hangul.letters.find(([letter]) => id === 'hl:' + letter)
    return { id, order, ko, en, kind: 'letter', deck: h2.id, ex: { ko: example, en: '' } }
  })
  await db.notes.bulkPut(notes)
  await db.cards.bulkPut(notes.map(n => ({ id: n.id + ':recog', noteId: n.id, dir: 'recog', deck: n.deck, order: n.order, srs: null })))
  await put('contentVersion', CONTENT_VERSION)
  route('/write')
  createRoot(root).render(<App />)
  await until(() => root.textContent.includes('Your first writing session'))
  route('/write/h2')
  await until(() => root.textContent.includes('Finish learning this unit'))
  assert(!button('I need the model'), 'Locked direct URL exposed a prompt')
  check('Fresh account and locked direct route')

  const id = h2.noteIds.at(-1)
  await put('path', { units: { h1: { passed: 1 }, h2: { passed: 2 }, h3: { pre: true } }, levels: {}, placementSkipped: true })
  await put('reads', Object.fromEntries(reading.texts.map(t => [t.id, { at: 1, score: 3 }])))
  await put('writes', { h1: 10, h2: 20 })
  await put(practiceKey, { [id]: rateMark(5), [UNITS.at(-1).noteIds[0]]: rateMark(1) })
  await db.days.put({ date: today(), seconds: 0, reviews: 0, newCards: 20, completed: false })
  await markKnown([await db.cards.get(id + ':recog')])

  const allReviews = db.reviews.toArray
  db.reviews.toArray = () => { throw new Error('Unexpected full history scan') }
  const recommended = await nextStep()
  assert(recommended.kind === 'write' && recommended.unitId === h2.id, 'Wrong next step')
  assert((await todayPlan()).some(i => i.href === '#/write/h2'), 'Wrong daily writing unit')
  assert((await loadWorkshop()).rows[0].unit.id === h2.id, 'Notebook suggestion differs')
  const { items } = await loadWorkshop(h2.id)
  assert(items.length === 4 && items[0].noteId === id && items[0].retry, 'Missing finite priority round')
  db.reviews.toArray = allReviews
  check('Next step, daily plan and notebook agree without scanning all reviews')

  route('/write')
  await until(() => button('Start writing'))
  click('Start writing')
  await until(() => button('Compare my answer'))
  assert(button('Compare my answer').disabled && !root.querySelector('.workshop-model'), 'Blank answer can advance')
  root.querySelector('[title="On-screen keyboard"]').click()
  await until(() => root.querySelector('.osk'))
  assert(root.scrollWidth <= root.clientWidth, 'Keyboard overflows narrow viewport')
  setAnswer('가')
  await until(() => !button('Compare my answer').disabled)
  click('Compare my answer')
  await until(() => root.querySelector('.workshop-model'))
  assert(root.textContent.includes('Compare character'), 'Typed feedback missing')
  const keep = button('Keep for practice')
  keep.click()
  keep.click()
  await until(() => root.textContent.includes('Prompt 2 of 4'))
  assert(await db.reviews.where('cardId').equals(id + ':recog').count() === 1, 'Repeated tap duplicated review')
  assert((await get('writes')).h2 === 20 && !(await get('writeDay')), 'Partial round counted as complete')
  assert((await get(practiceKey))[id].again, 'Partial round lost its saved mark')
  root.querySelectorAll('input[type=radio]')[1].click()
  await until(() => button('I wrote it · compare'))
  click('I wrote it · compare')
  await until(() => button('I recalled it'))
  assert(root.textContent.includes('handwritten response'), 'Paper self-check missing')
  click('I recalled it')
  await until(() => root.textContent.includes('Prompt 3 of 4'))
  click('I need the model')
  await until(() => button('Keep for practice'))
  assert(!button('I recalled it'), 'Revealing without an attempt earns recall credit')
  click('Keep for practice')
  await until(() => root.textContent.includes('Prompt 4 of 4'))
  click('I wrote it · compare')
  await until(() => button('I recalled it'))
  click('I recalled it')
  await until(() => heading('Session complete'))
  assert((await get('writes')).h1 === 10 && (await get('writes')).h2 > 20, 'Completion dates lost')
  assert(await get('writeDay') === today() && (await db.days.get(today())).completed, 'Daily progress missing')
  assert((await todayPlan()).some(i => i.label === 'Notebook' && i.done && !i.href), 'Writing still due today')
  click('Start another session')
  await until(() => root.textContent.includes('Prompt 1 of 4'))
  assert(root.textContent.includes('From earlier practice'), 'No retry on the next round')
  check('Mobile-width typing, paper self-check, double tap, partial progress and four-prompt finish')

  await db.cards.update(id + ':recog', { srs: null })
  await put('path', { units: Object.fromEntries(UNITS.map(u => [u.id, { passed: 1 }])),
    levels: Object.fromEntries(LEVELS.map(l => [l.n, { passed: 1 }])), placementSkipped: true })
  await put('writes', Object.fromEntries(UNITS.map(u => [u.id, 1])))
  await put('writeDay', '2020-01-01')
  const last = UNITS.at(-1)
  await put(practiceKey, { [last.noteIds[0]]: rateMark(10) })
  assert((await nextStep()).unitId === last.id, 'Last completed workshop miss was skipped')
  assert((await todayPlan()).some(i => i.href === '#/write/' + last.id), 'Last unit missing from Home')
  assert((await loadWorkshop()).rows[0].unit.id === last.id, 'Last unit missing from Notebook')
  await put(practiceKey, { [last.noteIds[0]]: rateMark(20, false) })
  assert(stepRoute(await nextStep()) === '#/year', 'Independent-study route lost after clearing the miss')
  check('Last unit already completed, outstanding miss, then return to the finished route')

  const [one, two, three] = hangulGuides.map(g => 'hangulRead:' + g.id)
  await put(one, 80)
  await put(two, 10)
  await put(three, 50)
  await put('writes', { local: 50, h1: 90 })
  await put(practiceKey, { a: rateMark(15, false), b: rateMark(3) })
  await put('writeDay', '2025-02-02')
  const incoming = { app: 'hangul-daily', version: 2, reviews: [], cards: [], days: [], kv: [
    { key: one, value: 5 }, { key: two, value: 85 }, { key: three, value: -1 },
    { key: 'hangulRead:unknown-guide', value: 999 }, { key: 'hangulRead:' + hangulGuides[3].id, value: '95' },
    { key: 'hangulRead:' + hangulGuides[4].id, value: 90 },
    { key: 'writes', value: { h1: 30, h2: 130 } }, { key: 'writeDay', value: '2025-01-01' },
    { key: practiceKey, value: { a: rateMark(5), b: rateMark(20, false) } },
  ] }
  const restore = data => importBackup(new File([JSON.stringify(data)], 'test.json'))
  await restore(incoming)
  await restore(incoming)
  assert(await get(one) === 80 && await get(two) === 85 && await get(three) === 50, 'Guide merge lost latest timestamp')
  assert(await get('hangulRead:' + hangulGuides[4].id) === 90, 'Guide absent from this device was lost')
  assert(await get('hangulRead:unknown-guide') === undefined && await get('hangulRead:' + hangulGuides[3].id) === undefined, 'Invalid guide progress imported')
  const marks = await get(practiceKey)
  assert(!marks.a.again && !marks.b.again && marks.b.at === 20, 'Old backup resurrected a retry')
  const writes = await get('writes')
  assert(writes.h1 === 90 && writes.h2 === 130 && writes.local === 50, 'Legacy completion merge failed')
  assert(await get('writeDay') === '2025-02-02', 'Last writing day regressed')
  await restore({ ...incoming, kv: [{ key: 'writeDay', value: '2025-03-01' }] })
  assert(await get('writeDay') === '2025-03-01' && (await get(practiceKey)).b.at === 20, 'Older-format backup lost marks')
  route('/')
  await until(() => root.querySelectorAll('.ability').length === 4)
  assert(root.querySelector('.ability-writing').textContent.includes('1 logged practice day'), 'Writing activity missing')
  assert(root.scrollWidth <= Math.max(root.clientWidth, window.innerWidth) && root.querySelector('.journey').scrollWidth <= root.querySelector('.journey').clientWidth + 1, 'Home overflows at mobile width')
  route('/skill/reading')
  await until(() => button('Compare my attempt'))
  assert(button('Compare my attempt').disabled, 'Comprehension can be graded without an answer')
  const option = text => [...root.querySelectorAll('.goal-choices label')].find(l => l.textContent === text).click()
  option(comprehension[0][0].reading[1])
  await until(() => !button('Compare my attempt').disabled)
  click('Compare my attempt')
  await until(() => button('Save practice'))
  assert(!button('Save completed situation'), 'Wrong answer offered completion credit')
  click('Save practice')
  await until(() => root.textContent.includes('Practice saved'))
  assert(await get(dayKey('reading', today())) === 1 && !await get(passKey('reading', 0, 0)), 'Practice advanced the goal')
  for (let v = 0; v < 2; v++) {
    route('/')
    await until(() => root.querySelector('.ability-reading'))
    route('/skill/reading')
    await until(() => button('Compare my attempt'))
    option(comprehension[0][v].reading[0])
    await until(() => !button('Compare my attempt').disabled)
    click('Compare my attempt')
    await until(() => button('Save completed situation'))
    click('Save completed situation')
    await until(() => root.textContent.includes('Situation completed independently'))
  }
  route('/skill/writing')
  await until(() => button('Show me how'))
  click('Show me how')
  await until(() => button('Save practice'))
  assert(!button('I did this independently'), 'Model view offered independent credit')
  click('Save practice')
  await until(() => root.textContent.includes('Practice saved'))
  const earned = (await journeyHistory()).earned
  assert(skillStatus('reading', earned).stage === 1 && skillStatus('writing', earned).stage === 0, 'Skills incorrectly advanced')
  const stats = { cards: 6, days: 2, units: 1, texts: 0, notebooks: 1 }
  const before = rewards(stats, earned)
  assert(before.xp === 76 && before.level === 1, 'Unexpected XP or level: ' + before.xp)
  const skillBackup = { ...incoming, kv: [
    { key: dayKey('speaking', today()), value: 1 }, { key: passKey('reading', 0, 0), value: 1 },
    { key: passKey('writing', 8, 9), value: 1 }, { key: dayKey('speaking', '2025-02-30'), value: 1 },
  ] }
  await restore(skillBackup)
  await restore(skillBackup)
  const restored = (await journeyHistory()).earned
  assert(rewards(stats, restored).xp === before.xp + 5, 'Duplicate import gave extra points')
  assert(!validSkillKey('skill:day:speaking:2025-02-30') && !await get(passKey('writing', 8, 9)), 'Invalid goal entry imported')
  check('Four-skill mobile dashboard, objective scoring, hint handling, independent stages, XP and repeat backup restore')
  await put('placements', [{ at: 1, weakGrammar: ['Destination 에'] }])
  route('/sentences')
  await until(() => button('Show a model'))
  assert(root.textContent.includes('go to school') && root.textContent.includes('Focus from your latest placement test'), 'Placement focus missing')
  setAnswer('학교에서 가요')
  await until(() => !button('Check my sentence').disabled)
  click('Check my sentence')
  await until(() => button('Cover the model and rewrite'))
  assert(root.textContent.includes('destination of 가요'), 'Missing particle feedback')
  click('Cover the model and rewrite')
  await until(() => button('Compare rewrite') && !root.querySelector('.workshop-model'))
  setAnswer('학교에 가요')
  await until(() => !button('Compare rewrite').disabled)
  click('Compare rewrite')
  await until(() => root.textContent.includes('Your rewrite matches'))
  click('Next situation')
  await until(() => button('Show a model'))
  setAnswer('물을 마셔요')
  await until(() => !button('Check my sentence').disabled)
  click('Check my sentence')
  await until(() => root.textContent.includes('Target pattern recalled'))
  click('Next situation')
  await until(() => button('Show a model'))
  click('Show a model')
  await until(() => button('Finish round'))
  click('Finish round')
  await until(() => root.textContent.includes('1 of 3 matched'))
  const sentenceMark = 'sentence:go-school:' + today()
  await restore({ ...incoming, kv: [{ key: sentenceMark, value: 1 }] })
  assert(await get(sentenceMark) === 0, 'Rewriting or import upgraded the first attempt')
  check('Sentence round, placement, particle feedback, covered rewrite and conservative restore')
  let blob
  URL.createObjectURL = file => { blob = file; return 'blob:test' }
  HTMLAnchorElement.prototype.click = () => {}
  await exportBackup()
  const saved = JSON.parse(await blob.text())
  assert(saved.kv.some(k => k.key === two && k.value === 85) && saved.kv.some(k => k.key === practiceKey), 'Export omitted progress')
  assert(saved.kv.some(k => k.key === sentenceMark && k.value === 0), 'Missing sentence evidence in export')
  check('Actual backup export, legacy import, duplicate import and known-guide timestamps')
}

const fail = error => { document.body.dataset.result = 'failed'; check(error?.stack || String(error)) }
window.addEventListener('unhandledrejection', e => fail(e.reason))
// Keep Chromium's virtual clock from jumping to the dump deadline while IndexedDB is doing real I/O.
const tick = setInterval(() => {}, 10)
run().then(() => { document.body.dataset.result = 'passed' }).catch(fail).finally(() => clearInterval(tick))
