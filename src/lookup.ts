import Hangul from 'hangul-js'
import type { Note } from './db'

const PARTICLES = ['에서는', '에서도', '에서', '에게', '에는', '에도', '까지', '부터', '으로', '하고', '이랑', '보다', '은', '는', '이', '가', '을', '를', '에', '도', '만', '의', '로', '와', '과', '랑']

export interface Hit {
  word: string
  form: string
  meaning: string
  note?: Note
  extra?: string
}

/** Very common words that aren't vocabulary cards. */
const COMMON: Record<string, string> = {
  제: 'my (humble)', 내: 'my (casual)', 못: "can't", 안: 'not', 너무: 'too / very', 한국: 'Korea', 음악: 'music',
  싶어요: 'want to (-고 싶다)', 싶었어요: 'wanted to (-고 싶다, past)', 좀: 'a little / please', 다: 'all', 잘: 'well',
  또: 'again / also', 더: 'more', 영화: 'movie', 주말: 'weekend', 시: "o'clock / hour", 수: 'way (-(으)ㄹ 수 있다 = can)', 거예요: 'will (-(으)ㄹ 거예요)', 감사합니다: 'thank you', 민수: 'Minsu (name)', 지수: 'Jisu (name)', 그: 'that', 이: 'this', 저: 'I (humble) / that over there', 네: 'yes',
}
const COUNTERS: Record<string, string> = { 시: "o'clock", 분: 'minutes', 월: '(month)', 일: '(day)', 살: 'years old', 원: 'won', 층: 'floor', '%': 'percent' }
// stem-final vowel → its contracted form before 아/어 (보+아 → 봐, 마시+어 → 마셔, 하+여 → 해)
const CONTRACT: Record<string, string[]> = { 'ㅗ': ['ㅘ'], 'ㅜ': ['ㅝ'], 'ㅣ': ['ㅕ'], 'ㅏ': ['ㅏ', 'ㅐ'], 'ㅓ': ['ㅓ'], 'ㅐ': ['ㅐ'], 'ㅡ': ['ㅓ', 'ㅏ'], 'ㅚ': ['ㅙ'], 'ㅕ': ['ㅕ'] }

const clean = (w: string) => w.replace(/[.,!?"'“”‘’…:;()]/g, '')

/** Finds the meaning of a word as it appears in a sentence (with particles / endings). */
export function lookup(raw: string, notes: Note[], gloss: Record<string, string> = {}): Hit | null {
  const w = clean(raw)
  if (!w) return null
  if (gloss[w]) return { word: w, form: w, meaning: gloss[w] }
  if (COMMON[w]) return { word: w, form: w, meaning: COMMON[w] }
  // numbers + counter: 7시에 → 7 o'clock
  const num = w.match(/^(\d+)(.*)$/)
  if (num) {
    const c = Object.keys(COUNTERS).find((k) => num[2].startsWith(k))
    return { word: w, form: num[1] + (c ?? ''), meaning: `${num[1]} ${c ? COUNTERS[c] : ''}`.trim(), extra: num[2].slice(c?.length ?? 0) ? `+ ${num[2].slice(c?.length ?? 0)}` : undefined }
  }
  // noun + copula: 학생이에요 → 학생
  const cop = w.match(/^(.+?)(이에요|예요|이었어요|였어요|이야|야|입니다)$/)
  if (cop) {
    const r = lookup(cop[1], notes, gloss)
    if (r) return { ...r, word: w, extra: '+ 이에요 (is)' }
  }
  // X해요 / X했어요 → X하다 (or the noun X)
  const ha = w.match(/^(.*?)(해요|했어요|해|했다|해서|하고|하세요)$/)
  if (ha) {
    if (!ha[1]) return { word: w, form: '하다', meaning: 'to do' }
    const n = notes.find((x) => x.ko === ha[1] + '하다') ?? notes.find((x) => x.ko === ha[1])
    if (n) return { word: w, form: n.ko, meaning: n.ko.endsWith('하다') ? n.en : `${n.en} (+ 하다 = to do)`, note: n }
  }
  const words = notes.filter((n) => n.kind === 'word')
  const variants = (n: Note) => n.ko.split(' / ').map((v) => v.trim())
  const exact = words.find((n) => variants(n).includes(w))
  if (exact) return { word: w, form: exact.ko, meaning: exact.en, note: exact }
  // noun + particle
  for (const p of PARTICLES) {
    if (w.length > p.length && w.endsWith(p)) {
      const base = w.slice(0, -p.length)
      const n = words.find((x) => variants(x).includes(base))
      if (n) return { word: w, form: n.ko, meaning: n.en, note: n, extra: `+ ${p}` }
      const g = gloss[base] ?? COMMON[base]
      if (g) return { word: w, form: base, meaning: g, extra: `+ ${p}` }
    }
  }
  // verb / adjective stem: 먹 + 어요, 보 + 아 → 봐 (jamo), 마시 + 어 → 마셔 (contracted vowel)
  const jw = Hangul.disassemble(w)
  const ENDING = /^(아|어|여|요|고|지|는|은|네|세|셔|시|셨|습|니|면|으|을|기|게|던|다|도|자|았|었|였|러|려|며)/
  let best: { n: Note; score: number } | null = null
  for (const n of words) {
    for (const v of variants(n)) {
      if (!v.endsWith('다') || v.includes(' ')) continue
      const stem = v.slice(0, -1)
      const js = Hangul.disassemble(stem)
      const last = js[js.length - 1]
      const prefix = js.slice(0, -1).every((j, k) => jw[k] === j)
      let score = 0
      if (w.startsWith(stem) && (w.length === stem.length || ENDING.test(w.slice(stem.length)))) score = stem.length * 10 + 5
      else if (prefix && jw[js.length - 1] === last && /^[ㅏㅓㅆㄹㄴ]$/.test(jw[js.length] ?? '')) score = js.length * 3
      else if (prefix && jw[js.length - 1] !== last && CONTRACT[last]?.includes(jw[js.length - 1]) && /^(ㅆ|ㅇ|ㅅ|ㄷ)?$/.test(jw[js.length] ?? '')) score = js.length * 3
      // irregular stems: 춥 → 추워 (ㅂ), 듣 → 들어 (ㄷ), 빠르 → 빨라 (르)
      else if (prefix && last === 'ㅂ' && jw[js.length - 1] === 'ㅇ' && /^[ㅜㅗ]$/.test(jw[js.length] ?? '')) score = js.length * 3
      else if (prefix && last === 'ㄷ' && jw[js.length - 1] === 'ㄹ') score = js.length * 3
      else if (prefix && last === 'ㅡ' && js[js.length - 2] === 'ㄹ' && jw[js.length - 1] === 'ㄹ') score = js.length * 3
      if (score && (!best || score > best.score)) best = { n, score }
    }
  }
  if (best) return { word: w, form: best.n.ko, meaning: best.n.en, note: best.n }
  // gloss prefix (e.g. 김치찌개를 → 김치찌개)
  const all = { ...COMMON, ...gloss }
  const key = Object.keys(all).filter((k) => k.length > 1 && w.startsWith(k)).sort((a, b) => b.length - a.length)[0]
  if (key) return { word: w, form: key, meaning: all[key] }
  return null
}
