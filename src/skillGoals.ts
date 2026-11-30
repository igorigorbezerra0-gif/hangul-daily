import { workshops, type Workshop } from './workshops'

export const skillIds = ['listening', 'reading', 'speaking', 'writing'] as const
export type Skill = typeof skillIds[number]
export const skillName = { listening: 'Listening', reading: 'Reading', speaking: 'Speaking', writing: 'Writing' }
export const practiceRoute = { listening: '#/drills', reading: '#/read', speaking: '#/speak', writing: '#/write' }

const firstSteps: Workshop[] = [
  { title: 'Meet a classmate', audio: 'r01', listenFor: 'What does Minsu do? What does his friend do?', listenKey: 'Minsu is a student. His friend Jisu is a teacher.',
    brief: '저는 유나예요. 저는 학생이에요.', question: 'Who is speaking and what do they do?', key: 'Yuna is speaking. She is a student.',
    speak: 'Greet a new classmate and introduce yourself in Korean.', followUp: '이름이 뭐예요?', repair: 'Answer the question with your name. Check that your greeting and name were understandable without looking at a script.',
    write: 'Introduce yourself to your class in two short sentences. Give your name and one true detail.', model: '저는 유나예요. 저는 학생이에요.', feedback: 'Can a classmate identify you and learn one other thing about you? Check the ending of each sentence.' },
  { title: 'At the counter', audio: 'r04', listenFor: 'What drink does the customer order? Is it a hot drink?', listenKey: 'An iced americano. It is cold.',
    brief: '따뜻한 차 한 잔 주세요. 커피는 안 마셔요.', question: 'What does the customer want? What do they avoid?', key: 'One cup of hot tea. They do not drink coffee.',
    speak: 'Order one drink politely. Include a quantity.', followUp: '따뜻한 걸로 드릴까요?', repair: 'Say whether you want a hot drink. Did you make both the order and your preference clear?',
    write: 'Write a café order. Include a drink and a preference about temperature.', model: '차 한 잔 주세요. 따뜻한 걸로 주세요.', feedback: 'Can the server tell which drink to make, how many to prepare and whether to serve it hot or cold?' },
]

export const situations: readonly (readonly Workshop[])[] = [firstSteps, ...workshops]
export const goals: Record<Skill, readonly string[]> = {
  listening: ['Catch a detail in an introduction or order', 'Follow a travel plan and a change of plan', 'Compare details in two spoken accounts', 'Separate what a speaker knows from what they assume'],
  reading: ['Understand a short personal message', 'Spot a deadline or missing detail', 'Interpret conditions in a practical request', 'Distinguish evidence from a claim'],
  speaking: ['Introduce yourself and order a drink', 'Agree on a plan and answer a follow-up', 'Propose a solution and respond to an objection', 'Defend a recommendation and qualify a claim'],
  writing: ['Write an introduction and a simple order', 'Confirm plans with a time and a backup', 'Write a reasoned request or proposal', 'Adapt an explanation for two audiences'],
}

// Each answer condenses details from the source passage. Alternatives change those details.
type Choices = readonly [string, string, string]
export const comprehension: readonly (readonly { reading: Choices; listening: Choices }[])[] = [
  [
    { reading: ['Yuna is a student.', 'Yuna is a teacher.', 'Jisu is a student.'],
      listening: ['Minsu studies and Jisu teaches.', 'Minsu teaches and Jisu studies.', 'Minsu and Jisu are both students.'] },
    { reading: ['Hot tea, and no coffee.', 'Iced tea, and no coffee.', 'Hot coffee, and no tea.'],
      listening: ['An iced americano.', 'A hot americano.', 'An iced latte.'] },
  ], [
    { reading: ['One person holds both tickets. The café is ambiguous.', 'Each has a ticket. The departure station is ambiguous.', 'One person holds both tickets. The city is ambiguous.'],
      listening: ['Station, Seoul to Busan, ten o’clock departure.', 'Station, Busan to Seoul, ten o’clock departure.', 'Station, Seoul to Busan, ten o’clock meeting.'] },
    { reading: ['Free changes end today. Dry weather is a forecast.', 'Free changes end tomorrow. Dry weather is a forecast.', 'Free changes end today. The rain has already stopped.'],
      listening: ['They booked tennis and may switch to a film.', 'They booked a film and may switch to tennis.', 'They booked tennis and will play even if it rains.'] },
  ], [
    { reading: ['Calls at nine, and an early finish on Friday.', 'Calls at nine, and a later start on Friday.', 'Calls at ten, and an early finish on Friday.'],
      listening: ['A crowded subway. Moving home freed time for exercise.', 'A crowded subway. Changing jobs freed time for exercise.', 'A slow subway. Moving home freed time for sleep.'] },
    { reading: ['Change of mind is excluded. Stain handling and stock are unknown.', 'All exchanges are excluded. Same-colour stock is confirmed.', 'Stains are excluded. Change-of-mind returns are guaranteed.'],
      listening: ['A coupon prompted the purchase. The later questions are requests.', 'A coupon prompted the purchase. Both requests were accepted.', 'A refund prompted the purchase. Only the exchange was accepted.'] },
  ], [
    { reading: ['42 of 60 respondents support it. Wider support and sales are unknown.', '42 of 60 residents oppose it. Sales have already increased.', '42 of 60 respondents support it. The survey proves overall support.'],
      listening: ['A routine commute and one bus wait. Frequency is unknown.', 'Two daily commutes. Both establish that buses are often late.', 'One subway breakdown and a regular taxi trip. Frequency is known.'] },
    { reading: ['Sent before nine. The reading time is unknown.', 'Read before nine. The sending time is unknown.', 'Sent after nine. The meeting had ended.'],
      listening: ['Symptoms yesterday, clinic this morning. Reading time is unknown.', 'Symptoms this morning, clinic yesterday. Reading time is unknown.', 'Symptoms yesterday, clinic this morning. The manager read it by nine.'] },
  ],
]

export const dayKey = (skill: Skill, date: string) => `skill:day:${skill}:${date}`
export const passKey = (skill: Skill, stage: number, variant: number) => `skill:pass:${skill}:${stage}:${variant}`

export function validSkillKey(key: string) {
  if (typeof key !== 'string') return false
  const [prefix, kind, skill, a, b, ...extra] = key.split(':')
  if (prefix !== 'skill' || !skillIds.includes(skill as Skill) || extra.length) return false
  if (kind === 'day') return b === undefined && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(a)
    && new Date(a + 'T12:00:00Z').toISOString().slice(0, 10) === a
  return kind === 'pass' && situations.some((cases, i) => String(i) === a && cases.some((_, j) => String(j) === b))
}

export function skillStatus(skill: Skill, earned: Set<string>) {
  const stage = situations.findIndex((cases, i) => cases.some((_, j) => !earned.has(passKey(skill, i, j))))
  if (stage === -1) return { stage: situations.length, passed: 2, next: -1 }
  const missing = situations[stage].map((_, j) => !earned.has(passKey(skill, stage, j)))
  return { stage, passed: missing.filter(v => !v).length, next: missing.indexOf(true) }
}

export interface PracticeStats { cards: number; days: number; units: number; texts: number; notebooks: number }
export function rewards(stats: PracticeStats, earned: Set<string>) {
  let practiceDays = 0, challenges = 0
  const attempted = new Set<string>()
  for (const key of earned) {
    if (!validSkillKey(key)) continue
    const [, kind, skill] = key.split(':')
    if (kind === 'pass') challenges++
    else { practiceDays++; attempted.add(skill) }
  }
  const xp = stats.cards + 5 * stats.days + 10 * stats.units + 5 * practiceDays + 20 * challenges
  const awards = [
    { name: 'First foothold', clue: 'Introduce 5 cards', earned: stats.cards >= 5 },
    { name: 'Back for more', clue: 'Study on 5 days', earned: stats.days >= 5 },
    { name: 'First chapter', clue: 'Finish a reading', earned: stats.texts >= 1 },
    { name: 'Pen to paper', clue: 'Finish a writing unit', earned: stats.notebooks >= 1 },
    { name: 'Four corners', clue: 'Log practice in all four skills', earned: attempted.size === 4 },
    { name: 'Under my own steam', clue: 'Meet a two-situation goal', earned: skillIds.some(s => skillStatus(s, earned).stage > 0) },
  ]
  return { xp, level: 1 + Math.floor(xp / 100), awards }
}
