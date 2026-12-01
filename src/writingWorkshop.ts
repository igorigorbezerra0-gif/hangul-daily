import type { Note, ReviewLog } from './db'

export const sessionSize = 4
export const practiceKey = 'writingPractice'
export const formats = ['recall', 'dictation', 'translate', 'compose'] as const
type Format = (typeof formats)[number]

interface Mark {
  at: number
  again: boolean
  format: Format
}
export type Practice = Record<string, Mark>
export type ReviewMisses = Map<string, number>

export interface Prompt {
  noteId: string
  format: Format
  title: string
  cue: string
  context?: string
  audio?: string
  model: string
  meaning?: string
  check: string
  personal?: boolean
}

export function mergePractice(local: Practice, incoming: unknown): Practice {
  const merged = { ...local }
  if (!incoming || typeof incoming !== 'object') return merged
  for (const [id, mark] of Object.entries(incoming)) {
    if (!mark || !Number.isFinite(mark.at) || mark.at <= 0 || typeof mark.again !== 'boolean' || !formats.includes(mark.format)) continue
    const previous = merged[id]
    if (!previous || mark.at > previous.at || (mark.at === previous.at && mark.again && !previous.again)) {
      merged[id] = { at: mark.at, again: mark.again, format: mark.format }
    }
  }
  return merged
}

/** A later successful review clears the earlier Again for that card direction. */
export function reviewMisses(reviews: Pick<ReviewLog, 'cardId' | 'rating' | 'at'>[]): ReviewMisses {
  const latest = new Map<string, typeof reviews[number]>()
  for (const r of reviews) {
    if (!latest.has(r.cardId) || r.at >= latest.get(r.cardId)!.at) latest.set(r.cardId, r)
  }
  const misses: ReviewMisses = new Map()
  for (const r of latest.values()) {
    if (r.rating !== 1) continue
    const id = r.cardId.slice(0, r.cardId.lastIndexOf(':'))
    misses.set(id, Math.max(misses.get(id) ?? 0, r.at))
  }
  return misses
}

export function pendingSince(id: string, practice: Practice, misses: ReviewMisses): number | undefined {
  const mark = practice[id]
  if (mark?.again) return mark.at
  const missed = misses.get(id)
  return missed && missed > (mark?.at ?? 0) ? missed : undefined
}

const vowelHints: Record<string, string> = {
  'ㅐ': 'ㅏ + ㅣ', 'ㅔ': 'ㅓ + ㅣ', 'ㅒ': 'ㅑ + ㅣ', 'ㅖ': 'ㅕ + ㅣ',
  'ㅙ': 'ㅗ + ㅐ', 'ㅚ': 'ㅗ + ㅣ', 'ㅞ': 'ㅜ + ㅔ',
}

function promptFor(n: Note, format: Format): Prompt {
  const base = { noteId: n.id, format }
  if (n.kind === 'letter') {
    const vowel = n.ko >= 'ㅏ' && n.ko <= 'ㅣ'
    const hint = vowelHints[n.ko]
    if (format === 'dictation' && n.ex) {
      return { ...base, title: 'Syllable dictation', cue: 'Write the syllable you hear.', audio: n.ex.ko,
        context: hint && `Use the vowel made from ${hint}.`, model: n.ex.ko, check: `Find ${n.ko} in the block. Check the position of the vowel.` }
    }
    return { ...base, format: 'recall', title: vowel ? 'Find the vowel' : 'Find the initial consonant',
      cue: n.ex ? `Look at ${n.ex.ko}. Write only its ${vowel ? 'vowel' : 'first consonant'} as a single Hangul letter.` : `Write the letter for “${n.en}”.`,
      context: hint && `Build it from ${hint}.`, model: n.ko, meaning: n.ex && `As in ${n.ex.ko}`, check: 'Compare the direction and number of strokes.' }
  }
  if (n.kind === 'reading') {
    if (format !== 'dictation' && n.rom) {
      return { ...base, format: 'recall', title: 'Write the pronunciation', cue: n.ko, context: 'Write how this word sounds in Hangul.',
        model: n.rom, meaning: n.en, check: `Compare the spelling ${n.ko} with the sound ${n.rom}. Rule: ${n.info}.` }
    }
    return { ...base, format: 'dictation', title: 'Word dictation', cue: `Write the word for “${n.en}” as it is spelled.`,
      audio: n.ko, model: n.ko, check: `Its spelling is ${n.ko}. Listen for ${n.rom ?? n.ko} when you read it aloud.` }
  }

  const grammar = n.kind === 'grammar'
  const focus = grammar ? n.rom : n.ko.split(' / ')[0]
  // Some grammar notes are equivalences such as “10,000 won = ___ 원”.
  const model = grammar && n.rom
    ? n.ko.slice(n.ko.indexOf('=') + 1).replace('___', n.rom).replace(/\s*\([^)]*\)/g, '').trim()
    : n.ex?.ko
  if (format === 'recall' || !model) {
    if (grammar && n.rom) return { ...base, format: 'recall', title: 'Fill the gap', cue: n.ko, context: n.en,
      model: n.rom, meaning: model, check: `Read the completed expression aloud. Check where ${n.rom} fits in the expression.` }
    return { ...base, format: 'recall', title: 'Recall the Korean word', cue: n.en, context: 'Use the form you learned in this unit.',
      model: n.ko, meaning: n.ex?.ko, check: n.info || 'Read each syllable and check its final consonant.' }
  }
  if (format === 'dictation') return { ...base, title: 'Dictation', cue: 'Listen, then write what you hear.', audio: model,
    model, meaning: n.ex?.en || n.en, check: 'Read both versions aloud. Compare the syllable blocks, particles and ending.' }
  if (format === 'translate') return { ...base, title: 'From English to Korean', cue: n.ex?.en || n.en,
    context: grammar ? `Use the lesson pattern · ${n.info}` : 'Write the meaning in Korean.', model, check: 'Compare who does what, the time, and the ending. Other phrasings can express the same meaning.' }
  return { ...base, title: 'Write your own example', cue: `Use ${focus} in an example of your own.`,
    context: grammar ? 'Write one complete sentence. Choose who or what it is about, then use the pattern to say something about them.' : 'Write one complete sentence. Put this word into a message you could send to a friend.', model, meaning: n.ex?.en || n.en, personal: true,
    check: `Find the form of ${focus} in your writing. Check how it fits with the words around it. Read the result aloud for meaning.` }
}

/** Keep the round fixed. Retry the actual missed task, then rotate through the least recently practiced notes. */
export function planSession(notes: Note[], practice: Practice, misses: ReviewMisses): Prompt[] {
  const ranked = notes.map(note => ({ note, pending: pendingSince(note.id, practice, misses) }))
    .sort((a, b) => (a.pending ?? Infinity) - (b.pending ?? Infinity)
      || (practice[a.note.id]?.at ?? 0) - (practice[b.note.id]?.at ?? 0) || a.note.order - b.note.order)
  return ranked.slice(0, sessionSize).map(({ note, pending }, index) => {
    const last = practice[note.id]
    if (pending) return promptFor(note, last?.again ? last.format : 'recall')
    const options: readonly Format[] = note.kind === 'letter' || note.kind === 'reading' ? ['recall', 'dictation'] : formats
    const next = last ? options.indexOf(last.format) + 1 : index
    return promptFor(note, options[next % options.length])
  })
}

const compact = (s: string) => s.normalize('NFC').replace(/[\s\p{P}]/gu, '')

export function compareWriting(answer: string, item: Prompt): string {
  if (item.personal) return 'This is one possible example. Use the checklist to assess your own meaning and form.'
  const text = answer.trim().normalize('NFC')
  const variants = item.model.split(/\s+\/\s+/)
  if (variants.includes(text)) return 'Your writing matches a model exactly.'
  const letters = compact(text)
  if (letters && variants.some(v => letters === compact(v))) return 'The letters match. Compare the spacing and punctuation with the model.'
  if (item.format === 'translate') return 'Your wording differs from the model. Check whether both versions convey the same meaning.'
  const reference = compact(variants[0])
  let i = 0
  while (i < letters.length && letters[i] === reference[i]) i++
  if (i === reference.length) return `The model ends after “${reference.slice(-4)}”. Check the extra text in your answer.`
  return `Compare character ${i + 1} with “${reference[i]}” in the first model. ${letters[i] ? `You wrote “${letters[i]}” there.` : 'Your answer ends before this point.'}`
}
