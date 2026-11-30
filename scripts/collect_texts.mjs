// Builds content/syllables.json and content/texts.json (every Korean string that needs audio).
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..')
const C = (p) => path.join(root, 'content', p)
const read = (p) => JSON.parse(fs.readFileSync(C(p), 'utf8'))

// --- syllable bank ---
const INI = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ']
const INI_R = ['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h']
const VOW_R = ['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i']
const FIN_R = ['', 'k','k','k','n','n','n','t','l','k','m','l','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t']
const syl = (i, v, f = 0) => String.fromCharCode(0xac00 + (i * 21 + v) * 28 + f)
const rom = (i, v, f = 0) => {
  let r = INI_R[i] + VOW_R[v] + FIN_R[f]
  if (i === 9 && [20, 2, 6, 12, 17, 3, 7].includes(v)) r = 'sh' + r.slice(1)
  return r
}
const basicV = [0, 4, 8, 13, 18, 20, 2, 6, 12, 17, 1, 5, 9, 14] // a eo o u eu i ya yeo yo yu ae e wa wo
const finals = [1, 4, 8, 16, 17, 21, 19] // ㄱ ㄴ ㄹ ㅁ ㅂ ㅇ ㅅ
const bank = []
for (let i = 0; i < 19; i++) for (const v of basicV) bank.push({ ko: syl(i, v), rom: rom(i, v) })
let k = 0
for (let i = 0; i < 19; i++) for (const v of [0, 4, 8, 13, 18, 20]) {
  if ((k++ % 3) !== 0) continue
  const f = finals[(i + v) % finals.length]
  bank.push({ ko: syl(i, v, f), rom: rom(i, v, f) })
}
fs.writeFileSync(C('syllables.json'), JSON.stringify(bank))

// --- collect all Korean strings ---
const hasKo = (s) => /[가-힣]/.test(s)
const texts = new Set()
const add = (s) => { if (typeof s === 'string') for (const part of s.split(/[\s,()·\[\]]+/)) if (hasKo(part)) texts.add(part.replace(/[^가-힣]/g, '')) }
const addWhole = (s) => { if (typeof s === 'string' && hasKo(s)) texts.add(s.trim()) }
const lesson = read('hangul.json')
for (const sec of lesson.sections) {
  for (const row of sec.table?.rows ?? []) row.forEach(add)
  for (const t of [...(sec.text ?? []), ...(sec.tips ?? []), ...(sec.rules ?? []).map((r) => r.how)]) add(t)
  for (const e of sec.examples ?? []) addWhole(e.ko)
  for (const r of sec.rules ?? []) for (const e of r.examples) addWhole(e.ko)
}
const pairTexts = new Set()
for (const p of lesson.minimalPairs) for (const it of p.items) { addWhole(it.ko); pairTexts.add(it.ko) }
for (const s of bank) addWhole(s.ko)
const hd = read('decks/hangul.json')
for (const l of hd.letters) addWhole(l[2])
for (const r of hd.readings) addWhole(r[0])
for (const f of fs.readdirSync(C('decks'))) {
  const d = read('decks/' + f)
  for (const n of d.notes ?? []) { addWhole(n[0]); addWhole(n[2]) }
}
const cur = fs.readFileSync(C('curriculum.txt'), 'utf8')
for (const line of cur.split(String.fromCharCode(10)).map((l) => l.trim())) {
  if (!line.trim() || line.startsWith('#') || line.startsWith('@')) continue
  const f = line.split('|').map((s) => s.trim())
  addWhole(f[0]); addWhole(f[2])
}
for (const s of bank) pairTexts.add(s.ko)
const gr = read('grammar.json')
for (const g of gr.lessons) {
  for (const [ko] of g.ex) addWhole(ko)
  for (const [q, a] of g.q) {
    const s = q.replace('___', a).replace(/\s*\([^)]*\)/g, '').trim()
    addWhole(/[A-Za-z0-9=]/.test(s) ? a : s)
  }
}
const rd = read('reading.json')
for (const t of rd.texts) for (const [ko] of t.lines) { addWhole(ko); add(ko) }
const pl = read('placement.json')
for (const sec of pl.sections) for (const it of sec.items) { if (sec.id === 'listening') addWhole(it.q); if (it.text) addWhole(it.text); if (sec.id === 'hangul' || sec.id === 'vocab') addWhole(it.q); if (it.audio) addWhole(it.audio) }
const out = { all: [...texts].filter(Boolean), multiVoice: [...pairTexts] }
fs.writeFileSync(C('texts.json'), JSON.stringify(out, null, 1))
console.log(`syllables: ${bank.length}, texts: ${out.all.length}, multi-voice: ${out.multiVoice.length}`)
