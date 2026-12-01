import type { KV } from './db'

type Family = 'object' | 'subject' | 'topic' | 'place' | 'sequence' | 'permission' | 'despite' | 'immediate'
export interface SentenceTask {
  id: string
  family: Family
  situation: string
  instruction: string
  words: string
  models: string[]
  why: string
}

const instructions: Record<Family, string> = {
  sequence: 'Write both actions in one polite sentence. Use 후에 to say which action happens first.',
  permission: 'Ask one polite question with -아/어도 돼요. Leave out “I”.',
  despite: 'Join the unexpected events in the given order with -는데도. Use a polite ending.',
  immediate: 'Connect the two events with -자마자. Put the tense on the final verb.',
  object: 'Write one polite sentence. Mark the object explicitly and leave out “I”.',
  subject: 'Answer who or what in one polite sentence. Mark the subject explicitly.',
  topic: 'Introduce the person or thing as the topic. End your sentence in the polite style.',
  place: 'Start with the place and finish with the given verb in the polite style. Leave out “I”.',
}

function task(id: string, family: Family, situation: string, words: string, model: string, why: string, alternatives: string[] = []): SentenceTask {
  return { id, family, situation, words, instruction: instructions[family], models: [model, ...alternatives], why }
}

const placementFocus: Record<Family, string[]> = {
  object: ['Object particle 을/를'], subject: [], topic: ['Topic particle 은/는'],
  place: ['Destination 에', 'Place of action 에서'], sequence: ['After -(으)ㄴ 후에'],
  permission: ['Permission -아/어도 되다'], despite: ['Despite -는데도'], immediate: ['As soon as -자마자'],
}

export const sentenceTasks = [
  task('drink-water', 'object', 'At lunch a friend asks what you drink. Reply “I drink water.”', 'water 물 · to drink 마시다', '물을 마셔요.',
    'Water is what you drink. 물 ends in ㄹ, so attach 을. 마시다 becomes 마셔요.', ['물을 마시어요.']),
  task('friend-comes', 'subject', 'Someone asks who is coming. Reply “A friend is coming.”', 'friend 친구 · to come 오다', '친구가 와요.',
    '친구 supplies the new information requested by “who?”. It ends in a vowel, so attach 가. 오다 becomes 와요.'),
  task('i-student', 'topic', 'Introduce yourself to a class. Say “I am a student.”', 'I 저 · student 학생 · to be 이다', '저는 학생이에요.',
    '저 sets up who you are talking about. After a vowel, use 는. 학생 ends in a consonant, so the polite noun ending is 이에요.'),
  task('go-school', 'place', 'Tell a friend where you are going. Say “I go to school.”', 'school 학교 · to go 가다', '학교에 가요.',
    '학교 is the destination of 가요. Attach 에 to the destination.'),
  task('read-book', 'object', 'At the library, say what you read. Reply “I read a book.”', 'book 책 · to read 읽다', '책을 읽어요.',
    '책 is what you read. Its final consonant takes 을. Keep the ㄺ spelling in 읽어요.'),
  task('rain-falls', 'subject', 'Look out of the window. Tell your friend “It is raining.” Use the Korean expression for rain coming.', 'rain 비 · to come 오다', '비가 와요.',
    '비가 와요 literally says that rain comes. 비 ends in a vowel and takes 가. Korean needs no extra word for English “it”.'),
  task('older-brother', 'topic', 'A man introduces his older brother. Say “My older brother is a teacher.” Start with “my older brother”.', 'my 제 · older brother (of a man) 형 · teacher 선생님', '제 형은 선생님이에요.',
    '형 ends in ㅇ and takes the topic marker 은. 선생님 ends in ㅁ and takes 이에요.', ['저의 형은 선생님이에요.']),
  task('study-library', 'place', 'Tell a classmate where you study. Say “I study at the library.”', 'library 도서관 · to study 공부하다', '도서관에서 공부해요.',
    'Studying happens inside the library. 에서 marks the place of this activity. 공부하다 becomes 공부해요.', ['도서관에서 공부를 해요.']),
  task('drink-coffee', 'object', 'At a café, say what you drink. Reply “I drink coffee.”', 'coffee 커피 · to drink 마시다', '커피를 마셔요.',
    '커피 ends in a vowel, so the object marker is 를. Compare 물을 마셔요 with 커피를 마셔요.', ['커피를 마시어요.']),
  task('teacher-comes', 'subject', 'A friend asks who is coming. Say “The teacher is coming.” Use the ordinary subject marker and a polite ending.', 'teacher 선생님 · to come 오다', '선생님이 오세요.',
    '선생님 ends in ㅁ and takes 이. 오세요 also shows respect for the teacher. 와요 keeps the same subject and is polite to the listener.', ['선생님이 와요.']),
  task('sister-doctor', 'topic', 'A woman introduces her older sister. Say “My older sister is a doctor.”', 'my 제 · older sister (of a woman) 언니 · doctor 의사', '제 언니는 의사예요.',
    '언니 ends in a vowel and takes 는. 의사 also ends in a vowel, so use 예요.', ['저의 언니는 의사예요.']),
  task('eat-home', 'place', 'A friend asks where you eat. Say “I eat a meal at home.” Include the object marker on the word for a meal.', 'home 집 · meal 밥 · to eat 먹다', '집에서 밥을 먹어요.',
    'Attach 에서 to the place of eating and 을 to what you eat. The action 먹어요 comes last.'),
  task('watch-film', 'object', 'Tell a friend what you watch. Say “I watch a movie.”', 'movie 영화 · to watch 보다', '영화를 봐요.',
    '영화 is what you watch. Its last syllable ends in a vowel, so use 를. 보다 becomes 봐요.', ['영화를 보아요.']),
  task('snow-falls', 'subject', 'Give a weather update. Say “It is snowing.” Use the Korean expression for snow coming.', 'snow 눈 · to come 오다', '눈이 와요.',
    '눈 ends in ㄴ and takes 이. Compare 눈이 와요 with 비가 와요.'),
  task('today-sunday', 'topic', 'Someone asks about today. Say “Today is Sunday.” Make today the topic.', 'today 오늘 · Sunday 일요일', '오늘은 일요일이에요.',
    '오늘 ends in ㄹ and takes 은. 일요일 ends in ㄹ too, so use 이에요.'),
  task('go-library', 'place', 'You are leaving home. Tell your family “I go to the library.”', 'library 도서관 · to go 가다', '도서관에 가요.',
    'The library is your destination here. Compare 도서관에 가요 with 도서관에서 공부해요.'),
  task('after-meal', 'sequence', 'Tell a friend “After eating a meal, I drink coffee.” Mark both objects.', 'meal 밥 · eat 먹다 · coffee 커피 · drink 마시다', '밥을 먹은 후에 커피를 마셔요.',
    '먹 ends in a consonant, so 먹은 modifies 후. The last verb tells what happens next.', ['밥을 먹은 후에 커피를 마시어요.']),
  task('after-exercise', 'sequence', 'Explain your routine. “After exercising, I drink water.” Mark water as the object.', 'exercise 운동하다 · water 물 · drink 마시다', '운동한 후에 물을 마셔요.',
    '하다 becomes 한 before 후. 운동한 후에 places the drinking after the exercise.', ['운동을 한 후에 물을 마셔요.']),
  task('after-arriving', 'sequence', 'Say “After arriving at school, I study.” Include the destination.', 'school 학교 · arrive 도착하다 · study 공부하다', '학교에 도착한 후에 공부해요.',
    '학교에 gives the destination. Attach ㄴ to 도착하 to make 도착한 후에.'),
  task('may-sit', 'permission', 'There is a free seat. Ask “May I sit here?” Begin with 여기 and attach a location marker.', 'here 여기 · sit 앉다', '여기에 앉아도 돼요?',
    '앉아도 돼요 asks for permission to sit. 여기에 identifies the spot you would take.'),
  task('may-read', 'permission', 'At a bookstore ask “May I read this book?” Mark the object.', 'this 이 · book 책 · read 읽다', '이 책을 읽어도 돼요?',
    'Use 읽어 before 도 돼요 to ask whether reading is allowed. 책을 is the thing you want to read.'),
  task('may-photo', 'permission', 'In a gallery ask “May I take a photo?” Mark the object.', 'photo 사진 · take a picture 찍다', '사진을 찍어도 돼요?',
    '찍다 takes 어, giving 찍어도 돼요. The question asks for permission.'),
  task('despite-rain', 'despite', 'Say “Even though it is raining, my friend is exercising.” Mark rain and friend as subjects.', 'rain 비 · come 오다 · friend 친구 · exercise 운동하다', '비가 오는데도 친구가 운동해요.',
    'The verb stem 오 takes 는데도. The second clause describes what happens contrary to expectation.'),
  task('despite-study', 'despite', 'Say “Even though I studied hard, the test was difficult.” Use the past in both clauses and mark the test as subject.', 'hard 열심히 · study 공부하다 · test 시험 · difficult 어렵다', '열심히 공부했는데도 시험이 어려웠어요.',
    '공부했는데도 marks the studying as already done. 어렵다 changes to 어려웠어요 in the past.'),
  task('immediate-call', 'immediate', 'Say “As soon as I arrived home, I called my friend.” Mark the destination and use 에게 or 한테 for the friend.', 'home 집 · arrive 도착하다 · friend 친구 · call 전화하다', '집에 도착하자마자 친구에게 전화했어요.',
    'Use 도착하자마자 for the first action. 전화했어요 places the sequence in the past.', ['집에 도착하자마자 친구한테 전화했어요.']),
  task('immediate-sleep', 'immediate', 'Say “As soon as I lay down, I fell asleep.” Use the two given verbs.', 'lie down 눕다 · fall asleep 잠들다', '눕자마자 잠들었어요.',
    'Attach 자마자 directly to 눕. 잠들었어요 marks the past on the second action.'),
]

export const roundSize = 3
export const sentencePrefix = 'sentence:'
const byId = new Map(sentenceTasks.map(t => [t.id, t]))
export const sentenceKey = (id: string, date: string) => sentencePrefix + id + ':' + date

export function isSentenceMark(key: string, value: unknown) {
  if (typeof key !== 'string') return false
  const parts = key.split(':')
  const date = parts[2] ?? ''
  return parts.length === 3 && parts[0] === 'sentence' && byId.has(parts[1]) && (value === 0 || value === 1)
    && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)
    && new Date(date + 'T12:00:00Z').toISOString().startsWith(date)
}

export function matchesSentence(draft: string, task: SentenceTask) {
  const normalize = (s: string) => s.normalize('NFC').replace(/[\s.!?。！？]/gu, '')
  return task.models.some(model => normalize(model) === normalize(draft))
}

export function particleFeedback(task: SentenceTask, draft: string) {
  if (task.family !== 'place') return
  const place = task.models[0].match(/^(학교|도서관|집)(에서|에)/)
  if (!place) return
  const used = draft.replace(/\s/g, '').match(new RegExp(place[1] + '(에서|에)'))
  if (!used || used[1] === place[2]) return
  return place[2] === '에'
    ? `You wrote ${used[0]}. Where are you going? Use ${place[1]}에 for the destination of 가요.`
    : `You wrote ${used[0]}. Where does the activity happen? Use ${place[1]}에서 with this action.`
}

/** Three different situations per round. Revisit misses on a later day and vary the grammatical roles. */
export function planSentences(rows: KV[], date: string, weakGrammar: string[] = []) {
  const last = new Map<string, { date: string; independent: boolean }>()
  let todayCount = 0
  for (const { key, value } of rows) {
    if (!isSentenceMark(key, value)) continue
    const [, id, day] = key.split(':')
    if (day > date) continue
    if (day === date) todayCount++
    if (!last.has(id) || last.get(id)!.date < day) last.set(id, { date: day, independent: value === 1 })
  }
  const priority = (id: string) => {
    const mark = last.get(id)
    if (!mark) return 1
    if (mark.date === date) return 3
    if (!mark.independent) return 0
    return Date.parse(date) - Date.parse(mark.date) >= 7 * 86400e3 ? 2 : 3
  }
  const independent = new Set(sentenceTasks.filter(t => last.get(t.id)?.independent).map(t => t.family))
  const basic = ['place', 'topic', 'subject', 'object'] as const
  const intermediateReady = basic.filter(f => independent.has(f)).length >= 2
  const advancedReady = independent.has('sequence') && independent.has('permission')
  function unlocked(f: Family) {
    if (f === 'despite' || f === 'immediate') return advancedReady
    if (f === 'sequence' || f === 'permission') return intermediateReady
    return true
  }
  const focus = (t: SentenceTask) => placementFocus[t.family].some(label => weakGrammar.includes(label)) ? 0 : 1
  const eligible = sentenceTasks.filter(t => unlocked(t.family) && priority(t.id) < 3).sort((a, b) => priority(a.id) - priority(b.id)
    || focus(a) - focus(b)
    || (last.get(a.id)?.date ?? '').localeCompare(last.get(b.id)?.date ?? ''))
  const tasks: SentenceTask[] = []
  const size = roundSize - todayCount % roundSize
  for (const t of eligible) if (tasks.length < size && !tasks.some(chosen => chosen.family === t.family)) tasks.push(t)
  for (const t of eligible) if (tasks.length < size && !tasks.includes(t)) tasks.push(t)
  return { tasks, todayCount, needsFromPlacement: (t: SentenceTask) => focus(t) === 0 }
}
