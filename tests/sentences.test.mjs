import assert from 'node:assert/strict'
import test from 'node:test'
import { isSentenceMark, matchesSentence, particleFeedback, planSentences, sentenceKey, sentenceTasks } from '../src/sentencePractice.ts'

const day = '2026-02-10'
const mark = (id, date, value) => ({ key: sentenceKey(id, date), value })
test('placement chooses an accessible weak form; independent responses unlock combinations', () => {
  const focus = ['Place of action 에서', 'Permission -아/어도 되다', 'Despite -는데도']
  const opening = planSentences([], day, focus)
  assert.equal(opening.tasks[0].family, 'place')
  assert.equal(new Set(opening.tasks.map(t => t.family)).size, 3)
  const foundation = [mark('drink-water', day, 1), mark('friend-comes', day, 1)]
  assert.equal(planSentences(foundation, day, focus).tasks.length, 1)
  const later = planSentences(foundation, '2026-02-11', focus)
  assert.ok(later.tasks.some(t => t.family === 'permission'))
  assert.ok(!later.tasks.some(t => t.family === 'despite'))
  const combined = [...foundation, mark('after-meal', day, 1), mark('may-read', day, 1)]
  assert.ok(planSentences(combined, '2026-02-11', ['Despite -는데도']).tasks.some(t => t.family === 'despite'))
})
test('help returns next day; matched targets wait seven days', () => {
  const rows = sentenceTasks.map(t => mark(t.id, day, t.id === 'go-school' ? 0 : 1))
  assert.equal(planSentences(rows, day).tasks.length, 0)
  assert.deepEqual(planSentences(rows, '2026-02-11').tasks.map(t => t.id), ['go-school'])
  assert.ok(planSentences(rows, '2026-02-17').tasks.length > 1)
  assert.equal(planSentences([...rows, mark('go-school', '2026-02-11', 1)], '2026-02-12').tasks.length, 0)
  assert.ok(!isSentenceMark(sentenceKey('go-school', '2026-02-30'), 1))
  assert.ok(!isSentenceMark(sentenceKey('unknown', day), 1))
})
test('full sentences and specific place-particle feedback', () => {
  assert.equal(new Set(sentenceTasks.map(t => t.id)).size, sentenceTasks.length)
  const t = sentenceTasks.find(t => t.id === 'go-school')
  assert.ok(matchesSentence('학교에가요', t))
  assert.ok(!matchesSentence('학교에서 가요', t))
  assert.match(particleFeedback(t, '학교에서 가요'), /destination/)
  assert.match(particleFeedback(sentenceTasks.find(t => t.id === 'study-library'), '도서관에 공부해요'), /activity/)
})
