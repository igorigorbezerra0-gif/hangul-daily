import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compareWriting, formats, mergePractice, pendingSince, planSession, reviewMisses, sessionSize } from '../src/writingWorkshop.ts'

const word = i => ({
  id: 'word:' + i, order: i, kind: 'word', ko: '물', en: 'water',
  ex: { ko: '물을 마셔요.', en: 'I drink water.' },
})
const words = Array.from({ length: 12 }, (_, i) => word(i))
const retry = (at, format = 'recall') => ({ at, again: true, format })
const recalled = (at, format = 'recall') => ({ at, again: false, format })

test('a finite fresh round includes recall, listening, translation and personal writing', () => {
  const round = planSession(words, {}, new Map())
  assert.equal(round.length, sessionSize)
  assert.equal(new Set(round.map(x => x.noteId)).size, sessionSize)
  assert.deepEqual(round.map(x => x.format), formats)
  assert.ok(round.every(x => x.model && x.cue && x.check))
  assert.ok(round[1].audio)
  assert.ok(round[3].personal)
  assert.deepEqual(planSession([], {}, new Map()), [])
})

test('oldest outstanding mistakes lead, including earlier Again grades in either direction', () => {
  const misses = reviewMisses([
    { cardId: 'word:7:recog', at: 2, rating: 1 }, { cardId: 'word:7:recog', at: 4, rating: 3 },
    { cardId: 'word:7:prod', at: 8, rating: 1 }, { cardId: 'outside:prod', at: 1, rating: 1 },
    { cardId: 'word:6:recog', at: 3, rating: 1 },
  ].reverse())
  const practice = { 'word:8': retry(5, 'translate'), 'word:6': recalled(4) }
  assert.deepEqual(planSession(words, practice, misses).map(x => [x.noteId, x.format]).slice(0, 2),
    [['word:8', 'translate'], ['word:7', 'recall']])
  assert.equal(pendingSince('word:6', practice, misses), undefined)
  assert.equal(pendingSince('word:7', { 'word:7': recalled(9) }, misses), undefined)
})

test('new sessions rotate unpracticed notes and change the format of a recalled note', () => {
  const marks = Object.fromEntries(words.slice(0, 4).map((n, i) => [n.id, recalled(i + 1)]))
  assert.deepEqual(planSession(words, marks, new Map()).map(p => p.noteId), words.slice(4, 8).map(n => n.id))
  assert.equal(planSession([words[0]], marks, new Map())[0].format, 'dictation')
})

test('comparison preserves individual Hangul letters, alternative forms and digit differences', () => {
  const p = planSession(words, {}, new Map())[0]
  const compare = (typed, model) => compareWriting(typed, { ...p, model })
  assert.match(compare('ㄴ', 'ㄱ'), /character 1/)
  assert.match(compare('회이', '[회의] \/ [회이]'), /letters match/)
  assert.match(compare('아버지', '아빠 \/ 아버지'), /exactly/)
  assert.match(compare('물을마셔요', '물을 마셔요.'), /spacing/)
  assert.match(compare('물'.normalize('NFD'), '물'), /exactly/)
  assert.match(compare('11시', '12시'), /character 2/)
  assert.match(compare('물을', '물'), /extra text/)
  assert.match(compare('물', '물을'), /ends before/)
  assert.match(compare('물x', '물'), /extra text/)
})

test('free writing and alternate translations get a self-check, without an automatic correctness claim', () => {
  const [, , translation, own] = planSession(words, {}, new Map())
  assert.match(compareWriting('저는 물을 마셔요.', translation), /same meaning/)
  assert.match(compareWriting('물 주세요.', own), /assess your own/)
})

test('all bundled grammar questions produce usable gap keys and complete contextual models', () => {
  const grammar = JSON.parse(readFileSync(new URL('../content/grammar.json', import.meta.url))).lessons
  for (const lesson of grammar) for (const [q, answer, , en] of lesson.q) {
    const n = { id: 'g', order: 0, kind: 'grammar', rom: answer, ko: q, en, info: lesson.pattern, ex: { ko: answer, en } }
    const recall = planSession([n], {}, new Map())[0]
    assert.equal(recall.model, answer)
    const model = planSession([n], { g: retry(1, 'translate') }, new Map())[0].model
    assert.ok(model.includes(answer), q)
    assert.doesNotMatch(model, /___|[A-Za-z=()]/, q)
    if (q === '10,000 won = ___ 원') assert.equal(model, '만 원')
  }
})

test('Hangul spelling and pronunciation each have a distinct recall target', () => {
  const n = { id: 'r', order: 0, kind: 'reading', ko: '학교', rom: '[학꾜]', en: 'school', info: 'Tensing' }
  const [sound] = planSession([n], {}, new Map())
  const [spelling] = planSession([n], { r: retry(1, 'dictation') }, new Map())
  assert.equal(sound.audio, undefined)
  assert.equal(sound.model, '[학꾜]')
  assert.equal(spelling.audio, '학교')
  assert.equal(spelling.model, '학교')
})

test('backup merge preserves unrelated marks, newer recoveries and outstanding retries on ties', () => {
  const a = { a: retry(1), b: recalled(3), c: recalled(2) }
  const b = { a: recalled(2), b: retry(1), d: retry(4, 'compose'), c: retry(2), invalid: { at: 'later' } }
  const merged = mergePractice(a, b)
  assert.deepEqual(merged, { a: recalled(2), b: recalled(3), c: retry(2), d: retry(4, 'compose') })
  assert.deepEqual(mergePractice(merged, b), merged)
  assert.deepEqual(mergePractice(a, undefined), a)
})
