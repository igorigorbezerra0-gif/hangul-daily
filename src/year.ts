export const skills = ['Listening', 'Reading', 'Speaking', 'Writing'] as const
export const ratings = ['Could not do it yet', 'With help', 'Independently'] as const
export const stages = [
  {
    model: {"rule": "Use 에 for the meeting time and 에서 for the place where you meet.", "ko": "두 시에 역에서 만나요.", "en": "Let’s meet at the station at two.", "source": ""},
    name: 'Everyday routines', months: '1–3',
    texts: ['r01', 'r02', 'r04'],
    read: '내일은 쉬는 날이에요. 아홉 시에 카페에서 만나요.',
    question: 'When and where will you meet?', key: 'At nine at the café, tomorrow.',
    speak: 'Introduce yourself, order a drink and ask its price. Then order something different without looking.',
    write: 'Send a new classmate three short sentences. Give your name, say what you like and suggest a meeting place.',
  },
  {
    model: {"rule": "Add -기로 했어요 to an action verb stem to report a decision or agreement. The decision can already be made even if the event is tomorrow.", "ko": "내일 역에서 만나기로 했어요.", "en": "We agreed to meet at the station tomorrow.", "source": "https://krdict.korean.go.kr/eng/dicSearch/SearchView?ParaWordNo=78337"},
    name: 'Tell a story and make plans', months: '4–6',
    texts: ['r03', 'r05', 'r06'],
    read: '토요일에는 일해야 해서 못 만나요. 일요일 오후에 만날까요?',
    question: 'Why has the first plan changed? What is the alternative?', key: 'They have to work on Saturday and suggest Sunday afternoon.',
    speak: 'Tell someone what you did last weekend. Invite them to do something next weekend and suggest another time if they are busy.',
    write: 'Reply to the invitation in four or five sentences. Explain a conflict, propose a time and place, and ask for confirmation.',
  },
  {
    model: {"rule": "Use verb stem + -는 동안 to say what happens during another action. The two actions can have different subjects.", "ko": "제가 표를 사는 동안 친구는 역에서 기다렸어요.", "en": "While I bought tickets, my friend waited at the station.", "source": "https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=70749"},
    name: 'Handle a change', months: '7–9',
    texts: ['r08', 'r13', 'r14'],
    read: '공사 때문에 도서관 정문을 사용할 수 없습니다. 책을 반납하실 분은 옆문으로 들어와 주세요.',
    question: 'What has changed? What should someone returning a book do?', key: 'The main entrance is closed for construction. Use the side entrance to return books.',
    speak: 'Explain a problem at a library or station. Ask for two options, choose one and give a reason. Have someone ask an unexpected follow-up if possible.',
    write: 'Write a polite message about a plan that went wrong. Explain the sequence, request a change and offer an alternative.',
  },
  {
    model: {"rule": "Use -(으)ㄴ 편이에요 with a descriptive verb or -는 편이에요 with an action verb to describe a relative quality or tendency.", "ko": "이 동네는 조용한 편이에요.", "en": "This neighbourhood is on the quiet side.", "source": "https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=71321"},
    name: 'Explain a choice and discuss it', months: '10–12',
    texts: ['r11', 'r15', 'r16'],
    read: '회사 근처로 이사하면 월세는 더 비싸지만 출근 시간이 줄어든다. 반면 지금 집은 조용하고 공원이 가깝다. 어느 쪽이 나을지는 생활 방식에 따라 다르다.',
    question: 'Compare the two homes. Which fact would affect your own decision?', key: 'The nearer home costs more and saves travel time. The current home is quiet and close to a park. Give your own reason.',
    speak: 'Compare two places to live for two minutes. Explain a drawback of your choice. With a partner, answer a follow-up and ask about their opinion.',
    write: 'Write two connected paragraphs recommending one home. Include a reason, a concrete example and a concession. Read it tomorrow and clarify one sentence.',
  },
] as const

export interface CheckIn {
  stage: number
  scores: number[]
  note: string
  updatedAt: number
}

export function isCheckIn(value: unknown): value is CheckIn {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<CheckIn>
  return Number.isInteger(v.stage) && v.stage! >= 0 && v.stage! < stages.length
    && Array.isArray(v.scores) && v.scores.length === skills.length
    && v.scores.every(n => Number.isInteger(n) && n >= 0 && n < ratings.length)
    && typeof v.note === 'string' && Number.isFinite(v.updatedAt)
}

export const checkPrefix = 'year-check:'
export const checkKey = (key: string) => /^year-check:\d{4}-(0[1-9]|1[0-2])$/.test(key)
