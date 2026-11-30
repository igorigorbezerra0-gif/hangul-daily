import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

// Load the same curriculum and ?raw imports as the app, without serving a site or opening a learner database.
const server = await createServer({
  configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => server.close())
const [{ studiedRules, findStudiedEntries }, { grammarTags }, { GRAMMAR, filledSentence },
  { grammarGuides }, { hangulGuides, hangulSoundRule }] = await Promise.all([
  '/src/studiedRules.ts', '/src/grammarTags.ts', '/src/content.ts', '/src/grammarGuides.ts', '/src/hangulGuides.ts',
].map(id => server.ssrLoadModule(id)))

function history(units = {}, notes = [], guides = [], writes = {}) {
  return studiedRules({ units, levels: {} }, new Set(notes), new Set(guides), writes)
}

test('empty and skipped prechecks reveal zero entries, even for exact title searches', () => {
  for (const query of ['', 'past tense', '았어요', 'ㄱ', 'linking']) {
    const found = findStudiedEntries(history({ g08: { pre: true } }), query)
    assert.ok(Object.values(found).every(rows => rows.length === 0))
  }
})

test('sparse legacy histories recognize only the evidenced grammar and Hangul topics', () => {
  const h = history({ g01: { read: 1 }, g05: { passed: 1 } },
    ['gq:i09:99', 'hr:음악', 'hl:ㄱ'], ['a1'], { g02: 5, h3: 5 })
  assert.deepEqual([...h.grammar].sort(), ['g01', 'g02', 'g05', 'i09'])
  assert.deepEqual([...h.hangul].sort(), ['a1', 'linking'])
  assert.deepEqual(findStudiedEntries(h, 'WORD order').grammar.map(g => g.id), ['g01'])
  assert.deepEqual(findStudiedEntries(h, '는지요').grammar.map(g => g.id), ['i09'])
  assert.deepEqual(findStudiedEntries(h, '연음').hangul.map(g => g.id), ['linking'])
  assert.deepEqual(findStudiedEntries(h, 'ㄱ').letters.map(row => row[0]), ['ㄱ'])
  assert.equal(findStudiedEntries(h, 'nasalization').hangul.length, 0)
})

test('a Hangul test-out restores its unit while partial letter evidence stays within its topic', () => {
  assert.deepEqual([...history({ h1: { passed: 1 } }).hangul].sort(), ['a1', 'a2', 'a4'])
  assert.deepEqual([...history({}, [...'ㅑㅕㅛㅠ'].map(s => 'hl:' + s)).hangul], ['a5'])
})

test('chips filter both detected patterns and newly authored exercises by study evidence', () => {
  const sentence = '어제 영화를 봤어요.'
  assert.deepEqual(grammarTags(sentence, new Set()), [])
  assert.deepEqual(grammarTags(sentence, new Set(['g08'])).map(t => t.id), ['g08'])
  for (const lesson of GRAMMAR.filter(g => g.id.startsWith('i'))) {
    const [prompt, answer] = lesson.q.find(([q, a]) => filledSentence(q, a) !== a)
    const korean = filledSentence(prompt, answer)
    assert.deepEqual(grammarTags(korean, new Set()), [])
    assert.deepEqual(grammarTags(korean, new Set([lesson.id])).map(t => t.id), [lesson.id])
  }
})

test('walkthroughs point to real examples and each sound rule has listening material', () => {
  for (const g of GRAMMAR) {
    const guide = grammarGuides[g.id]
    assert.ok(g.why[0] && g.form.length && g.ex[guide?.example ?? 0]?.[1], g.id)
    if (guide) assert.ok(guide.idea && guide.build && guide.reading, g.id)
  }
  for (const h of hangulGuides) {
    assert.ok(h.steps && h.check && h.answer, h.id)
    if (h.soundRule) assert.ok(hangulSoundRule(h)?.examples.length, h.id)
  }
})
