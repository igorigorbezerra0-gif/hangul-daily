// A case starts with an existing recording. The written brief introduces a new constraint,
// so repeating the recording alone cannot solve the speaking and writing tasks.
export interface Workshop {
  title: string
  audio: string
  extraClip?: readonly (readonly [string, string])[]
  listenFor: string
  listenKey: string
  brief: string
  question: string
  key: string
  speak: string
  followUp: string
  repair: string
  write: string
  model: string
  feedback: string
}

export const workshopBands = [
  { name: 'Everyday decisions', period: 'Year 2' },
  { name: 'Explain and negotiate', period: 'Year 3' },
  { name: 'Evaluate evidence and adapt your register', period: 'Years 4–5' },
] as const

export const workshops: readonly (readonly Workshop[])[] = [
  [
    {
      title: 'Make a connection', audio: 'r13',
      listenFor: 'Where will the friends meet, where are they going and when does the train leave?',
      listenKey: 'They meet at the station and travel from Seoul to Busan. Ten is the departure time. They have not agreed on a meeting time.',
      brief: '역 안에 카페가 두 곳 있어요. 저는 9시 40분쯤 도착해요. 표는 제가 두 장 다 가지고 있어요.',
      question: 'Who has the tickets? What detail could still cause a missed connection?',
      key: 'The writer holds both tickets. “At the café” could mean either of two places. Agree on one landmark and a time before departure.',
      speak: 'Call your friend. Agree on a meeting point and time. Explain why meeting at ten would be a problem.',
      followUp: '역 안에 있는 카페가 두 곳인데 어느 쪽으로 갈까요?',
      repair: 'You were asked which café. Give a landmark or propose a different place both people can find.',
      write: 'Text a meeting plan in three or four sentences. Include a backup if the other person is late.',
      model: '9시 45분에 역 정문에서 만나요. 표는 제가 가지고 있어요. 늦으면 바로 전화해 주세요.',
      feedback: 'The message makes the time, entrance, ticket holder and backup action explicit.',
    },
    {
      title: 'Change a reservation', audio: 'r14',
      listenFor: 'What did they book, and which plan depends on the weather?',
      listenKey: 'They booked a tennis court. If it rains they will go to the cinema. They agree to meet outside the subway station at ten.',
      brief: '토요일 오전에는 비가 오지만 오후에는 그칠 거래요. 코트 예약은 오늘만 무료로 바꿀 수 있어요.',
      question: 'Which deadline matters today? Is the afternoon forecast certain?',
      key: 'The free change is available only today. The writer reports a forecast about the rain stopping.',
      speak: 'Offer your friend two options. Explain the cost of waiting and ask for their preference.',
      followUp: '저는 오후에 시간이 없어요. 오전에 다른 걸 하면 어때요?',
      repair: 'The afternoon is ruled out. Name an indoor morning activity and check a time.',
      write: 'Confirm the new plan. Mention the old reservation and say who will change it.',
      model: '그럼 오전에 영화를 봐요. 제가 오늘 코트 예약을 바꿀게요. 열 시에 역 앞에서 만날까요?',
      feedback: 'The reply accepts the time constraint, assigns an action and asks for confirmation.',
    },
  ],
  [
    {
      title: 'Negotiate a work schedule', audio: 'r11',
      extraClip: [['회사 근처로 이사한 후에 출퇴근 시간이 한 시간에서 십 분으로 줄었다. 덕분에 아침에 운동할 여유가 생겼다.', 'After moving nearer work, my commute fell from an hour to ten minutes. That left time for morning exercise.']],
      listenFor: 'Listen to both accounts. What difficulty does the first person still face? What change has already helped the second person?',
      listenKey: 'The first person finds the faster subway crowded and sometimes has to stand. The second moved nearer work, cutting the commute from an hour to ten minutes and freeing time for exercise.',
      brief: '팀장은 출근 시간을 한 시간 늦추는 방안을 제안했다. 다만 고객 전화는 아침 아홉 시부터 받아야 한다. 동료 한 명은 매일 일찍 출근하는 대신 금요일에 일찍 퇴근하고 싶다고 했다.',
      question: 'Which duty must still be covered? What does the colleague want in return?',
      key: 'Customer calls start at nine. The colleague offers early starts in exchange for leaving early on Friday.',
      speak: 'Propose a one-week trial to your team leader. Include how to cover calls and one way to tell whether the plan works.',
      followUp: '금요일 아침에 그 동료가 갑자기 못 나오면 누가 전화를 받죠?',
      repair: 'The objection concerns an absence on Friday morning. Give a backup and verify that the person is available.',
      write: 'Draft a short proposal to the team leader. Include a benefit, staffing risk, backup and review date.',
      model: '일주일 동안 출근 시간을 조정해 보면 어떨까요? 아침 전화는 두 사람이 번갈아 받도록 하면 좋겠습니다. 한 사람이 쉬는 날에는 다른 한 사람이 맡고, 다음 주 금요일에 결과를 함께 확인하면 좋겠습니다.',
      feedback: 'A reader can identify the trial length, the coverage arrangement and when to review it. Your proposal can use a different arrangement.',
    },
    {
      title: 'Resolve a return', audio: 'r12',
      extraClip: [['사이즈 교환 돼요?', 'Can I exchange it for a different size?'], ['환불 받을 수 있어요?', 'Can I get a refund?']],
      listenFor: 'What changed the purchase decision? Listen to the two follow-up questions. What do they establish about what the shop has agreed to do?',
      listenKey: 'A 30% coupon changed the decision. The second clip asks about exchanging sizes and getting a refund. Neither request has been granted in the recording.',
      brief: '집에서 보니 코트 소매에 작은 얼룩이 있었다. 영수증에는 할인 상품은 단순 변심으로 교환할 수 없다고 적혀 있다. 손님은 같은 색 코트가 있으면 교환하고 싶다.',
      question: 'What does the receipt actually exclude? What information is still needed?',
      key: 'It excludes change-of-mind exchanges for discounted items. It does not say how the store handles a stain. Stock of the same colour is also unknown.',
      speak: 'Explain the problem politely. Separate what you saw at home from what you know about when the stain appeared.',
      followUp: '같은 색은 재고가 없는데 다른 색으로 바꿔 드릴까요?',
      repair: 'The clerk offers another colour. Accept it or ask about a different remedy and explain your preference.',
      write: 'Write a message to the shop. State the condition, cite the policy accurately and ask for a resolution.',
      model: '어제 구입한 코트 소매에서 얼룩을 발견했습니다. 영수증에는 단순 변심으로는 교환이 어렵다고 적혀 있는데, 이런 경우에는 어떻게 하면 될까요? 가능하면 같은 색으로 교환하고 싶습니다.',
      feedback: 'The request describes the stain and asks how the policy applies. It avoids claiming to know who caused the stain.',
    },
  ],
  [
    {
      title: 'Advise a neighbourhood committee', audio: 'r11',
      extraClip: [['버스 정류장에서 기다려요.', 'I wait at the bus stop.'], ['버스가 안 와요.', 'The bus is not coming.'], ['시간이 없기 때문에 택시를 탔어요.', 'I took a taxi because I was short of time.']],
      listenFor: 'Hear two residents. Which account describes a usual pattern? Which describes a particular journey? Could either establish how often buses are late?',
      listenKey: 'One resident describes a regular subway commute and crowding. Another describes a wait and taking a taxi. Neither gives measurements of bus punctuality.',
      brief: '주민 설문에서 응답자 60명 중 42명이 새 버스 노선에 찬성했다. 설문은 평일 아침 지하철역 앞에서만 진행됐다. 상인회는 버스가 생기면 손님이 늘 것이라고 기대하지만, 매출 변화에 관한 자료는 아직 없다.',
      question: 'What can be concluded about respondents? Which population and business claims go beyond the data?',
      key: '42 of 60 respondents supported the route. The sample is limited to a place and time. Neither all residents’ views nor a sales increase is established.',
      speak: 'Brief the committee in Korean. Attribute a claim, qualify it, and propose evidence that could change your recommendation.',
      followUp: '응답자의 과반수가 찬성했는데 왜 조사를 더 해야 한다고 보십니까?',
      repair: 'Acknowledge the majority among respondents, identify people the survey missed, and suggest a second sample.',
      write: 'Write a neutral committee summary, then rewrite the recommendation as a short message to a neighbour.',
      model: '응답자 중에서는 찬성이 많았으나 조사 장소와 시간이 제한되어 있었다. 주말 이용자와 역에서 먼 곳에 사는 주민의 의견도 들을 필요가 있다.\n역 앞에서 물어봤을 때는 찬성이 많았대요. 우리 동네 다른 사람들 생각도 들어 보면 좋겠어요.',
      feedback: 'Both versions keep the same evidence. The first qualifies the sample formally. The second changes register without turning a limited finding into a fact about everyone.',
    },
    {
      title: 'Reconcile accounts of an absence', audio: 'r16',
      extraClip: [['오후에 친구가 전화했어요.', 'A friend called in the afternoon.'], ['비서가 전화를 받았어요.', 'The secretary answered the phone.']],
      listenFor: 'Hear the absence report and a separate account of a call. What time information is explicit? Can you tell whether the manager received a message before the meeting?',
      listenKey: 'Symptoms started yesterday, and the clinic visit was this morning. A separate account mentions an afternoon call answered by a secretary. Neither establishes when the manager read a message.',
      brief: '회의록에는 담당자가 연락 없이 회의에 빠졌다고 적혀 있다. 담당자는 회의 전에 팀장에게 메시지를 보냈다고 한다. 전송 화면에는 8시 50분이라고 표시돼 있지만 상대가 언제 읽었는지는 확인되지 않았다. 회의는 9시에 시작됐다.',
      question: 'What does the time on the screen support? Which two accounts could both contain some truth?',
      key: 'The screen supports a message sent before the meeting. It does not establish when it was read or whether the team knew about it at nine.',
      speak: 'As facilitator, restate each account fairly. Distinguish sending a message from receiving and reading it. Propose one repair.',
      followUp: '그럼 회의록에서 어떤 표현을 고치는 게 좋겠습니까?',
      repair: 'Offer exact replacement wording that records the absence and uncertainty without blaming a colleague.',
      write: 'Draft a neutral correction to the minutes and a private, polite request for clarification. Make the audiences sound different.',
      model: '담당자는 회의에 참석하지 않았다. 회의 전에 메시지를 보낸 기록이 있으나 확인 시점은 밝혀지지 않았다.\n팀장님, 당시 메시지를 언제 확인하셨는지 알려 주실 수 있을까요? 회의록을 정확히 정리하려고 합니다.',
      feedback: 'The minutes separate an observed absence, a record and an unknown. The private message asks for the missing detail and gives a reason.',
    },
  ],
]
