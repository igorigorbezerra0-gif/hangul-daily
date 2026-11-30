import { filledSentence, GRAMMAR, GRAMMAR_BY_ID } from './content'

// Authored exercise sentences remain identifiable even for new lessons without a pattern detector.
const sentenceKey = (s: string) => s.normalize('NFC').replace(/[\s.,!?“”"]/g, '')
const exerciseLessons = new Map<string, Set<string>>()
for (const lesson of GRAMMAR) {
  for (const [question, answer] of lesson.q) {
    const sentence = filledSentence(question, answer)
    if (sentence === answer) continue
    const key = sentenceKey(sentence)
    const ids = exerciseLessons.get(key) ?? new Set<string>()
    ids.add(lesson.id)
    exerciseLessons.set(key, ids)
  }
}

const final = (ch: string) => {
  const c = ch.charCodeAt(0) - 0xac00
  return c >= 0 && c < 11172 ? c % 28 : -1
}

/** Detects the main grammar patterns used in a sentence, so cards can link to the lesson. */
export function grammarTags(s: string, studied: ReadonlySet<string>): { id: string; title: string }[] {
  const ids = new Set(exerciseLessons.get(sentenceKey(s)))
  const words = s.replace(/[.,!?]/g, ' ').split(/\s+/).filter(Boolean)
  // past tense: syllable with final ㅆ (not 있) followed by 어 / 지
  for (let i = 0; i < s.length - 1; i++) if (final(s[i]) === 20 && s[i] !== '있' && /[어지]/.test(s[i + 1])) ids.add('g08')
  // -(으)세요 about an elder = honorific statement; otherwise it's a polite request
  const elder = /(할머니|할아버지|어머니|아버지|선생님|사장님|스님|교수님|부모님|어르신|님이|님은|께서)/.test(s)
  if (/주세요/.test(s)) ids.add('g09')
  else if (/세요/.test(s) && !elder && !/(계세요|주무세요|드세요|지 마세요)/.test(s)) ids.add('g09')
  if (/(셨|주무세요|드세요|계세요|께서|드려요|드렸|편찮)/.test(s) || (elder && /세요/.test(s))) ids.add('g18')
  if (/고 싶/.test(s)) ids.add('g10')
  for (let i = 0; i < s.length - 3; i++) if (final(s[i]) === 8 && s.slice(i + 1, i + 4) === ' 거예') ids.add('g11')
  if (/(^|\s)(안|못) /.test(s)) ids.add('g07')
  if (/ 수 (있|없)/.test(s)) ids.add('g19')
  if (/야 (해|돼)/.test(s)) ids.add('g20')
  if (/까요\?/.test(s)) ids.add('g21')
  if (/니까/.test(s) || words.some((w) => w.length > 1 && w.endsWith('서') && !w.endsWith('에서'))) ids.add('g22')
  if (/지만/.test(s)) ids.add('g23')
  if (words.some((w, k) => k < words.length - 1 && w.length > 1 && w.endsWith('면'))) ids.add('g24')
  if (/고 (있|계)/.test(s)) ids.add('g28')
  if (/본 적/.test(s)) ids.add('g29')
  if (/까지/.test(s)) ids.add('g30')
  if (words.some((w) => w.length > 2 && w.endsWith('보다'))) ids.add('g27')
  // Level 2
  if (/(죠\?|죠\.|지요\?)/.test(s)) ids.add('h18')
  if (/(러 가|러 와|러 왔|러 갔|려고)/.test(s)) ids.add('h02')
  if (/[을ㄹ]? ?때 |었을 때|았을 때/.test(s) && / 때/.test(s)) ids.add('h03')
  if (/(워해|퍼해|아해|어해)/.test(s) && !/좋아해|싫어해/.test(s)) ids.add('h04')
  if (/네요/.test(s)) ids.add('h19')
  if (/것 같/.test(s)) ids.add('h05')
  if (/(졌어|져요|지다)/.test(s)) ids.add('h06')
  // -(으)ㄴ/는데: a word ending in 데 right after a syllable with final ㄴ (비싼데, 가는데, 학생인데)
  if (words.some((w) => w.length >= 2 && w.endsWith('데') && final(w[w.length - 2]) === 4)) ids.add('h07')
  if (/기 전에|후에/.test(s)) ids.add('h08')
  if (words.some((w) => w.length > 1 && w.endsWith('게') && !['어떻게', '게'].includes(w))) ids.add('h09')
  if (/지 마/.test(s)) ids.add('h10')
  if (/게요/.test(s)) ids.add('h11')
  if (/도 (돼|되)|면 안 (돼|되)/.test(s)) ids.add('h12')
  if (/는 (것을|것이|걸|게 |거예요)|기가|기 (쉬|어려)/.test(s)) ids.add('h13')
  if (/기 때문에/.test(s)) ids.add('h14')
  if (/면서/.test(s)) ids.add('h15')
  if (/고 나서/.test(s)) ids.add('h16')
  return [...ids].filter(id => studied.has(id)).map(id => ({ id, title: GRAMMAR_BY_ID.get(id)!.title }))
}
