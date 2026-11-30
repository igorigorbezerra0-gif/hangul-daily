/** Each walkthrough unpacks one recorded example. Reading cues are approximate and syllable by syllable. */
export interface GrammarGuide {
  idea: string
  build: string
  reading: string
  example?: number
}

export const grammarGuides: Record<string, GrammarGuide> = {
  g01: {
    idea: 'Imagine introducing yourself. English puts “am” between “I” and “a student.” Korean puts the identifying word at the end and attaches the part meaning “am” to it. The same ending works for “is” and “are.”',
    build: '저 means “I” when speaking politely. 는 points to what we are talking about. 학생 means “student.” Look at 생, the last block of 학생. The ㅇ at its bottom is a final consonant, so add 이에요. Read 저는 / 학생이에요 as “as for me / am a student.” With a vowel at the end, as in 커피 (coffee), add 예요.',
    reading: 'jeo-neun hak-ssaeng-i-e-yo',
  },
  g02: {
    idea: 'A topic is what you invite someone to think about. You could begin in English with “As for today…” and then say what happened. Korean attaches a little marker, called a particle, to the word for the topic.',
    build: '오늘 means “today.” Its last block 늘 ends with ㄹ at the bottom. Add 은 to get 오늘은. 바빠요 means “am busy.” The listener can work out who is busy without a separate word for “I.” For a topic ending in a vowel, attach 는, as in 저는.',
    reading: 'o-neu-reun ba-ppa-yo', example: 1,
  },
  g03: {
    idea: 'Think of looking in your pocket for money. Korean can describe having something by saying that it exists. The subject is the thing whose presence or absence you are describing.',
    build: '돈 means “money.” Its last sound is ㄴ, so attach 이 to mark the subject. 없어요 means “is absent.” 돈이 / 없어요 literally says “money / is absent.” With a vowel-ending subject, use 가. To say something is present, end with 있어요.',
    reading: 'do-ni eop-sseo-yo', example: 1,
  },
  g04: {
    idea: 'In “I eat rice,” rice is what I eat. This role is called the object. Korean can label the object directly and then name the action at the end.',
    build: '밥 means “rice” or “a meal.” Its final ㅂ takes 을, giving 밥을. 먹어요 means “eat.” Put them together in that order. If your drink is 커피 (coffee), its last block ends in a vowel, so the object is 커피를.',
    reading: 'ba-beul meo-geo-yo',
  },
  g05: {
    idea: 'Look up “drink” and you find 마시다. A dictionary gives one standard form for a word. For a polite conversation, keep the part that carries the meaning (the stem) and change the ending.',
    build: 'Remove 다 from 마시다 to get 마시. The last vowel ㅣ calls for 어요. 시 + 어 contracts to 셔, so 마시어요 is usually 마셔요. In the example, 저는 sets the speaker as topic, 매일 means “every day,” and 커피를 tells you what they drink.',
    reading: 'jeo-neun mae-il keo-pi-reul ma-syeo-yo',
  },
  g06: {
    idea: 'First decide what the place is doing in your sentence. A school can be the destination of a trip or the place where you study. Korean marks those relationships after the place name.',
    build: '학교 is “school.” Attach 에 for the destination and finish with 가요 (“go”). 학교에 가요 means “I go to school.” To tell someone where an activity happens, put 에서 after the place, as in 도서관에서 공부해요 (“I study at the library”).',
    reading: 'hak-kkyo-e ga-yo',
  },
  g07: {
    idea: 'English adds “do” in “I do not drink.” Korean can put a short negative word immediately before the action. Choose the word according to what keeps the action from happening.',
    build: '술을 names the object, alcohol. 마셔요 means “drink.” Put 안 before 마셔요 to say you do not drink it. If you want to say you cannot drink it, put 못 in that position. Leave a space after the negative word.',
    reading: 'jeo-neun su-reul an ma-syeo-yo',
  },
  g08: {
    idea: 'English can change “watch” to “watched.” Korean marks a completed event inside the verb, before the polite ending. A time word can give extra detail.',
    build: '어제 is “yesterday” and 영화를 tells us what was watched. 보다 means “to see/watch.” Remove 다. The ㅗ in 보 selects 았, and 보 + 았 contracts to 봤. Add 어요 to get 봤어요. The small ㅆ at the bottom of 봤 carries the past meaning.',
    reading: 'eo-je yeong-hwa-reul bwa-sseo-yo',
  },
  g09: {
    idea: 'To ask someone to take an action, you can build politeness into the verb. For a favor like “please say it again for me,” Korean can also add the idea of giving help.',
    build: '여기 means “here.” 앉다 means “to sit.” Take off 다. The bottom consonants in 앉 call for 으세요, giving 앉으세요. A vowel stem takes 세요 directly, as in 보세요 (“please look”). For an item, put its name before 주세요 (“please give me”).',
    reading: 'yeo-gi an-jeu-se-yo',
  },
  g10: {
    idea: 'Start with the action you would like to do. Korean puts the desire after that action. English translates the finished expression with “want to.”',
    build: '한국에 gives the destination, Korea. From 가다 (“to go”), take 가 and attach 고. After a space, add 싶어요 to express your own wish. The polite ending sits on 싶어요. To change the wish, replace 가 with another action stem.',
    reading: 'han-gu-ge ga-go si-peo-yo',
  },
  g11: {
    idea: 'For a plan, English often places “going to” before the action. In Korean the action comes first, shaped to describe the event you expect.',
    build: '내일 is “tomorrow” and 친구를 is “a friend” as object. Remove 다 from 만나다 (“to meet”). Add ㄹ at the bottom of 나 to make 만날. Leave a space and add 거예요. After a consonant like ㄱ in 먹, use 을, giving 먹을 거예요.',
    reading: 'nae-il chin-gu-reul man-nal kkeo-ye-yo',
  },
  g12: {
    idea: 'Decide what you are joining. English “and” joins both things and actions. In Korean, two actions can share one sentence ending.',
    build: '밥을 먹어요 and 커피를 마셔요 are two complete statements. Keep 먹 from the first verb and add 고, then say the second statement in full. 먹고 links eating to drinking. To join two things instead, attach 하고 to the first noun, as in 엄마하고 아빠 (“mom and dad”).',
    reading: 'ba-beul meok-kko keo-pi-reul ma-syeo-yo',
  },
  g13: {
    idea: 'Think about which part “too” or “only” applies to. Korean attaches a small word directly to that part, so its position changes the meaning.',
    build: '저 is a polite “I.” 저도 means “me too.” 학생이에요 tells us what is also true of me. Move 도 to the thing you drink in 커피도 마셔요 and it is coffee that is being added. 물만 means “only water.”',
    reading: 'jeo-do hak-ssaeng-i-e-yo',
  },
  g14: {
    idea: 'Picture pointing at an object while talking to someone. Korean can distinguish a thing near you, a thing near the listener, and a thing away from both of you.',
    build: '이거 means “this thing” near the speaker. 얼마 asks the price and 예요 finishes the question politely. For an object by your listener, replace 이거 with 그거. For one across the room from both of you, use 저거. Before a noun, use the short pointing word, as in 이 책 (“this book”).',
    reading: 'i-geo eol-ma-ye-yo',
  },
  g15: {
    idea: 'For prices, read the size of the number first and then name the currency. Korean gives ten thousand its own name, 만. That makes the grouping different from English “ten thousand.”',
    build: '이거 points to this item. 만 is one group of ten thousand and 원 is the currency unit. 원이에요 finishes “it is … won.” Two groups would be 이만. For amounts below 만, build with 십 (ten), 백 (hundred), and 천 (thousand).',
    reading: 'i-geo man wo-ni-e-yo',
  },
  g16: {
    idea: 'Think of “two cups of coffee.” The word “cups” tells you what unit to count. Korean commonly uses a counting word even for everyday objects.',
    build: 'Name the item first, 사과 (“apple”). 둘 (“two”) shortens to 두 before 개, a counter for individual things. 사과 두 개 means “two apples.” Add 주세요 to request them. For two people use 두 명, because the counter changes with the thing counted.',
    reading: 'sa-gwa du gae ju-se-yo',
  },
  g17: {
    idea: 'In “my name,” the owner comes before the thing owned. Korean uses that same order. A short possessive form can carry both “I” and the relationship.',
    build: '저의 (“of me,” humble) commonly shortens to 제. Put 제 before 이름 (“name”). 은 makes the name the topic, then 민수예요 identifies it. For another owner, put 의 after their name or title, as in 선생님의 책 (“the teacher’s book”).',
    reading: 'je i-reu-meun min-su-ye-yo',
  },
  g18: {
    idea: 'Two people matter here. You can speak politely to your listener and also show respect for the person who performs the action. Korean marks that second relationship on the verb.',
    build: '할머니가 tells us Grandma is the one sleeping. The respectful verb for 자다 (“sleep”) is 주무시다. In this polite sentence it becomes 주무세요. With an ordinary verb like 오다 (“come”), add 시 to the stem before the sentence ending. Use these forms when the subject deserves the respect.',
    reading: 'hal-meo-ni-ga ju-mu-se-yo',
  },
  g19: {
    idea: 'To describe ability, build the idea “there is a way to do this.” The little word 수 stands for the possibility. It needs an action in front of it.',
    build: '한국어를 is the object, Korean. 읽다 means “to read.” Its consonant stem 읽 takes 을 to describe 수. Keep spaces in 읽을 수 있어요. Replacing 있어요 (“there is”) with 없어요 (“there is none”) gives “cannot read.”',
    reading: 'han-gu-geo-reul il-geul ssu i-sseo-yo',
  },
  g20: {
    idea: 'Imagine looking at tomorrow’s schedule and realizing an action is necessary. Korean attaches the requirement to the action, then finishes with 해요 or 돼요.',
    build: '내일 means “tomorrow,” 일찍 means “early,” and 일어나다 means “get up.” Start from 일어나. Add 야 to its 아 form, giving 일어나야, then leave a space before 해요. With 먹다 the corresponding form is 먹어야 해요 (“have to eat”).',
    reading: 'nae-il il-jjik i-reo-na-ya hae-yo',
  },
  g21: {
    idea: 'A suggestion leaves the decision open for the listener. English might say “Shall we …?” Korean puts the invitation to decide at the end of the action.',
    build: '같이 means “together,” 점심 is lunch, and 먹 is the stem of “eat.” Since 먹 ends in ㄱ, add 을까요. For 보다 (“see”), attach ㄹ under 보, then 까요, giving 볼까요? The same question can offer your own help when you name yourself as the person acting.',
    reading: 'ga-chi jeom-sim meo-geul-kka-yo',
  },
  g22: {
    idea: 'Give the cause first and then tell the listener what followed. Korean can join these two parts by changing the ending of the cause.',
    build: '배가 아파요 means “my stomach hurts.” Replace the final 요 with 서 to give 아파서. 병원에 갔어요 supplies the outcome, “went to the hospital,” including the past time. When a reason motivates advice or a command, use a reason ending like 니까, as in 비가 오니까 (“since it is raining”).',
    reading: 'bae-ga a-pa-seo byeong-wo-ne ga-sseo-yo',
  },
  g23: {
    idea: 'You want the listener to keep two facts in mind even though the second one is surprising. Korean attaches the equivalent of “but” to the first description.',
    build: '한국어는 makes Korean the topic. 어렵다 means “to be difficult.” Remove 다 and add 지만 directly to 어렵. Finish with 재미있어요 (“is fun”). The polite ending belongs at the end of the complete thought.',
    reading: 'han-gu-geo-neun eo-ryeop-jji-man jae-mi-i-sseo-yo',
  },
  g24: {
    idea: 'A condition describes what has to be true for the rest of your message to apply. In English we often start with “if.” In Korean you reach the condition marker at the end of that first thought.',
    build: '시간이 있어요 means “there is time.” Keep 있 and add 으면 because the stem ends in a consonant. 시간이 있으면 sets the condition. 같이 가요 supplies the suggestion, “let’s go together.” A vowel stem takes 면 directly, as in 가면.',
    reading: 'si-ga-ni i-sseu-myeon ga-chi ga-yo',
  },
  g25: {
    idea: 'A familiar word can look different when you attach an ending. Some changes belong to a particular family of words, so learn a dictionary form and a spoken form together.',
    build: '춥다 means “to be cold.” Before the vowel ending 어요, this stem loses final ㅂ and gains 우. 추 + 우 + 어요 contracts to 추워요. 오늘 너무 supplies “today, very.” Compare 입다 (“wear”), which keeps its ㅂ in 입어요. Seeing ㅂ alone cannot tell you which family a word belongs to.',
    reading: 'o-neul neo-mu chu-wo-yo',
  },
  g26: {
    idea: '“The bag is big” is a complete thought. “A big bag” is a thing you can buy. Korean changes the ending of a describing word so it can sit in front of a noun.',
    build: '크다 means “to be big.” Remove 다 and add ㄴ at the bottom of 크 to get 큰. 큰 가방 means “a big bag.” 을 marks it as what was bought, and 샀어요 gives the action. A consonant stem like 작 (“small”) takes 은, giving 작은 가방.',
    reading: 'keun ga-bang-eul sa-sseo-yo',
  },
  g27: {
    idea: 'First identify the benchmark. In “the subway is faster than the bus,” the bus is what we measure the subway against. Korean labels that benchmark with 보다.',
    build: '지하철이 names the subway as the subject. Attach 보다 to 버스 (“bus”) and finish with 빨라요 (“is fast”). The comparison already means “faster.” You can add 더 (“more”) before 빨라요 to emphasize the difference.',
    reading: 'ji-ha-cheo-ri beo-seu-bo-da ppal-la-yo',
  },
  g28: {
    idea: 'Picture an action partway through. English often uses “am doing.” Korean connects the action to a word that says the situation continues.',
    build: '지금 means “now” and 뭐 asks “what.” Take 하 from 하다 (“do”), attach 고 and add 있어요 as a separate word. 하고 있어요 describes doing something in progress. Replace 하 with 먹 and you can describe someone eating.',
    reading: 'ji-geum mwo ha-go i-sseo-yo',
  },
  g29: {
    idea: 'If you invite someone to taste a dish, “try” means doing the action to find out what it is like. Korean can express this by adding a form of 보다 (“see”) after the action.',
    build: '이거 means “this.” Take 먹다 (“eat”) and use its connecting form 먹어. Add 보세요 for a polite invitation. Together 먹어 보세요 means “try eating it.” In 먹어 봤어요 the past ending moves onto 보다, so the speaker has already tried it.',
    reading: 'i-geo meo-geo bo-se-yo',
  },
  g30: {
    idea: 'Picture the two ends of a journey. English places “from” and “to” before the place names. Korean marks the starting point and endpoint after their names.',
    build: '집에서 names home as the starting place and 회사까지 names work as the endpoint. 30분 걸려요 says the trip takes thirty minutes. For a span of time, put 부터 on the starting time. To name the means of travel, attach 로 to 버스, giving 버스로 (“by bus”).',
    reading: 'ji-be-seo hoe-sa-kka-ji sam-sip-ppun geol-lyeo-yo',
  },
  h01: {
    idea: 'Picture where the item touches your body. English uses “wear” for jeans, shoes, and glasses. Korean chooses a different action for each of those locations.',
    build: '오늘은 sets today as the topic. 청바지를 names jeans as the object. Jeans cover the body, so choose 입다. Its past polite form is 입었어요. Change the item to glasses and the verb becomes 쓰다. Shoes take 신다.',
    reading: 'o-neu-reun cheong-ba-ji-reul i-beo-sseo-yo',
  },
  h02: {
    idea: 'A trip has a destination and can also have a purpose. To explain why you are going somewhere, put the intended activity before the movement verb.',
    build: '점심 is lunch. Take 먹 from 먹다 and add 으러 after its last consonant. 먹으러 가요 literally says “go in order to eat.” A vowel stem takes 러, as in 사러 가요 (“go to buy”). For a plan that need not involve travel, use 먹으려고 해요 (“I plan to eat”).',
    reading: 'jeom-sim meo-geu-reo ga-yo',
  },
  h03: {
    idea: 'English starts with “when I eat.” Korean builds a description in front of 때, a noun meaning a time or occasion. Everything up to 때 establishes when the next action happens.',
    build: '밥 is a meal. The stem 먹 (“eat”) ends in ㄱ, so add 을, leave a space and say 때. 밥 먹을 때 gives “at the time I eat.” 텔레비전을 봐요 tells what happens then. A vowel stem takes final ㄹ, as in 갈 때 (“when going”).',
    reading: 'bam meo-geul ttae tel-le-bi-jeo-neul bwa-yo',
  },
  h04: {
    idea: 'You feel your own sadness directly. When you describe someone else from the outside, Korean can frame their feeling as something they show or experience.',
    build: '동생이 names a younger sibling. 슬프다 means “to be sad.” Its connecting form is 슬퍼. Add 하다 to get 슬퍼하다, then use 해요 to finish politely. In the example 슬퍼해요 describes your sibling. For your own feeling, 슬퍼요 is enough.',
    reading: 'dong-saeng-i seul-peo-hae-yo', example: 1,
  },
  h05: {
    idea: 'You have an impression but want to leave room for doubt. Describe what seems true and then finish with 것 같아요, an expression for “it seems” or “I think.”',
    build: '그 사람은 introduces “that person.” 착하다 means “to be kind.” Its describing form 착한 goes before 것 (“thing/fact”). Add 같아요 to present kindness as your impression. With an ongoing action, the description takes 는, as in 오는 것 같아요 (“seems to be coming”).',
    reading: 'geu sa-ra-meun cha-kan geot ga-ta-yo',
  },
  h06: {
    idea: '“It is warm” describes one state. “It got warm” asks the listener to picture a change from an earlier state. Korean can attach the change to the description itself.',
    build: '날씨가 names the weather. 따뜻하다 (“to be warm”) gives the connecting form 따뜻해. Attach 지다 to get 따뜻해지다 (“to become warm”). The past form of 지다 is 졌어요, giving 따뜻해졌어요.',
    reading: 'nal-ssi-ga tta-tteu-tae-jeo-sseo-yo',
  },
  h07: {
    idea: 'Give the listener a piece of background before your main point. Context decides whether the connection comes across as “and,” “but,” or an invitation to respond.',
    build: '이 식당은 is “this restaurant” as topic. 비싸다 means “to be expensive.” Put ㄴ at the bottom of 싸 and add 데 to get 비싼데. The price is now background for 맛있어요 (“the food is good”). With an action such as 가다 (“go”), use 가는데.',
    reading: 'i sik-ttang-eun bi-ssan-de ma-si-sseo-yo',
  },
  h08: {
    idea: 'Choose one event as a clock for the other. In “I brush my teeth before bed,” going to sleep is the reference event, even though brushing happens first.',
    build: 'Take 자 (“sleep”) and add 기 so you can treat sleeping as an activity. 전에 means “before,” so 자기 전에 sets the time. 양치해요 gives the action you do then. For “after eating,” present eating as completed before 후에, giving 먹은 후에.',
    reading: 'ja-gi jeo-ne yang-chi-hae-yo',
  },
  h09: {
    idea: 'To say how someone should do something, turn a description into a word that modifies the action. English sometimes adds “-ly.” Korean can attach 게 to a descriptive stem.',
    build: '크다 means “to be big.” Take 크 and add 게 to give 크게. With 말하다 (“speak”), this means “loudly.” 좀 softens the request, and 말해 주세요 asks the listener to speak for you. 크게 belongs immediately with the speaking action.',
    reading: 'jom keu-ge mal-hae ju-se-yo',
  },
  h10: {
    idea: 'You are asking someone to stop or avoid an action. Decide which action they should avoid, then put the polite request after it.',
    build: '걱정하다 means “to worry.” Remove 다, attach 지 to 걱정하, then leave a space before 마세요. 걱정하지 마세요 reassures the listener: “Please don’t worry.” The same frame gives 가지 마세요 from 가다 (“go”).',
    reading: 'geok-jjeong-ha-ji ma-se-yo',
  },
  h11: {
    idea: 'Picture saying goodbye and promising the other person you will return. Korean has an ending for committing yourself to an action with the listener in mind.',
    build: '내일 다시 means “again tomorrow.” From 오다 (“come”), add final ㄹ to 오 and attach 게요. Write 올게요 together. The speaker is the one making the commitment, so this ending would be a poor choice for predicting tomorrow’s weather.',
    reading: 'nae-il da-si ol-kke-yo',
  },
  h12: {
    idea: 'To ask permission, imagine asking “Even if I do this, is it okay?” Korean builds the question from those two ideas in that order.',
    build: '여기 means “here.” From 앉다 (“sit”), form 앉아 and add 도. Finish with 돼요? (“is that okay?”). 앉아도 돼요? asks whether sitting is allowed. For a prohibition, give the action as a condition followed by 안 돼요, as in 먹으면 안 돼요 (“eating is not allowed”).',
    reading: 'yeo-gi an-ja-do dwae-yo',
  },
  h13: {
    idea: '“I cook” tells what you do. “I like cooking” treats the whole activity as something you can like. Korean can turn an action into this kind of noun phrase.',
    build: '요리하다 means “cook.” Add 는 to 요리하 and put 것 (“thing”) after it. 요리하는 것 is “the activity of cooking.” Attach 을 because this is what the speaker likes, then finish with 좋아해요. In conversation 것을 often shortens to 걸.',
    reading: 'jeo-neun yo-ri-ha-neun geo-seul jo-a-hae-yo',
  },
  h14: {
    idea: 'When explaining a decision, you may want to name its cause explicitly. 때문에 expresses “because of.” It can follow a thing or a whole event.',
    build: '비가 와요 means “it rains.” From 오다 (“come,” used for falling rain), take 오 and add 기 so the event can stand before 때문에. 비가 오기 때문에 gives the reason for 집에 있어요 (“I’m at home”). A noun can go straight before 때문에, as in 비 때문에 (“because of the rain”).',
    reading: 'bi-ga o-gi ttae-mu-ne ji-be i-sseo-yo',
  },
  h15: {
    idea: 'Picture one person doing two things during the same stretch of time. Korean marks the first activity as something that happens alongside the main action.',
    build: '음악을 is music as object. 듣다 (“listen”) changes its final ㄷ to ㄹ before the vowel in 으면서, giving 들으면서. 공부해요 names the other action, studying. Both activities belong to the same person and their times overlap.',
    reading: 'eu-ma-geul deu-reu-myeon-seo gong-bu-hae-yo',
  },
  h16: {
    idea: 'Sometimes the order matters: you finish eating, then brush your teeth. Mark the first action as finished before introducing the next one.',
    build: '밥을 먹다 means “eat a meal.” Attach 고 to 먹 and add 나서 as a separate word. 먹고 나서 sets a boundary after the meal. 양치해요 supplies the next action. To tell what happened yesterday, change the final verb to 양치했어요.',
    reading: 'ba-beul meok-kko na-seo yang-chi-hae-yo',
  },
  h17: {
    idea: 'How well you know the listener affects how you finish a sentence. When both people use casual speech with each other, a shorter ending can sound familiar and warm.',
    build: '뭐 asks “what.” 해요 is a polite form of 하다 (“do”). Drop 요 here and raise your voice at the end: 뭐 해? (“What are you doing?”). With someone new, 뭐 해요? keeps the polite ending. Nouns have their own casual endings, as in 친구야 (“it’s a friend”).',
    reading: 'mwo hae',
  },
  h18: {
    idea: 'Imagine stepping outside on a hot day with someone else. You expect them to agree about the heat. Korean can build that expectation into the question ending.',
    build: '오늘 정말 means “today, really.” 덥다 means “to be hot.” Keep 덥 and add 지요, often shortened to 죠. 덥죠? invites agreement. If you simply want to find out whether someone feels hot, 더워요? leaves the answer open.',
    reading: 'o-neul jeong-mal deop-jjyo',
  },
  h19: {
    idea: 'Imagine tasting a dish and reacting as you discover how good it is. An ending can tell the listener that you have just noticed something.',
    build: '비가 names rain as the subject. 오다 (“come”) is the action used for falling rain. Attach 네요 to 오 and you get 오네요. 비가 오네요 is what you might say on looking out the window and noticing rain. 비가 와요 simply reports the weather.',
    reading: 'bi-ga o-ne-yo', example: 3,
  },
  i01: {
    idea: 'Imagine repeating a conversation to someone who missed it. Keep the speaker, the message, and the act of telling apart. Korean puts the report marker on the message and finishes with the verb for saying.',
    build: '지수 씨는 names Jisu as the topic. 학생 ends in a consonant, so add 이라고 to report the identity “a student.” 했어요 at the end tells us Jisu spoke earlier. Compare her own words 학생이에요 with the reported form 학생이라고 했어요.',
    reading: 'ji-su ssi-neun hak-ssaeng-i-ra-go hae-sseo-yo', example: 1,
  },
  i02: {
    idea: 'If someone says “Let’s go,” they include themselves in the plan. When you retell it, preserve that invitation. A report that someone told you to go would give them a different role.',
    build: '친구가 identifies the friend who spoke. 같이 means “together.” 가자 is “let’s go.” Attach 고 to carry that suggestion into a report and finish with 했어요 (“said”). For an instruction to sit, the words inside the report change to 앉으라고.',
    reading: 'chin-gu-ga ga-chi ga-ja-go hae-sseo-yo', example: 3,
  },
  i03: {
    idea: 'Two questions can fit inside one another. In “Do you know where the bus leaves from?”, the missing place is one question. Whether your listener knows it is the other.',
    build: '버스가 is the bus, 어디서 means “from where,” and 출발하다 means “depart.” Attach 는지 to 출발하 to mark the information being sought. 아세요? on the outside asks “do you know?” Say the full sentence with one question ending.',
    reading: 'beo-seu-ga eo-di-seo chul-bal-ha-neun-ji a-se-yo',
  },
  i04: {
    idea: 'When comparing apartments, one observation can pull your decision in each direction. Korean can connect the two sides of a comparison inside one sentence.',
    build: '이 방은 introduces “this room.” 넓다 (“be spacious”) becomes 넓은 before 반면에 (“on the other hand”). 창문이 작아요 supplies the other observation, “the window is small.” The first description prepares the listener to weigh the second.',
    reading: 'i bang-eun neol-beun ban-myeo-ne chang-mu-ni ja-ga-yo',
  },
  i05: {
    idea: 'Picture telling a friend what you found when you visited a café. Your wording can show that you experienced the situation yourself and are recalling it now.',
    build: '어제 가 보니까 sets up the visit, “when I went yesterday.” 사람이 많다 means “there are many people.” Attach 더라고요 to the stem 많. The crowd was something you personally noticed. This ending tells your friend how you came to know it.',
    reading: 'eo-je ga bo-ni-kka sa-ra-mi man-teo-ra-go-yo', example: 1,
  },
  i06: {
    idea: 'Separate what you can see from what you infer. Wet ground is visible now. Rain overnight is one explanation for it. Korean marks that explanation as a guess.',
    build: '바닥이 젖어 있어요 gives the clue, “the ground is wet.” 밤에 is “at night.” 비가 왔어요 would state that it rained. Keep the past part 왔, attach 나 and add 봐요. Now 비가 왔나 봐요 says the rain is what you think happened.',
    reading: 'ba-da-gi jeo-jeo i-sseo-yo. ba-me bi-ga wan-na bwa-yo',
  },
  i07: {
    idea: 'Imagine checking the forecast before meeting someone. Rain is possible, but the meeting will go ahead either way. The first part of the sentence introduces the obstacle you have considered.',
    build: '비가 와요 says “it rains.” Take the stem 오 from 오다 and attach 더라도 to get 오더라도 (“even if it rains”). 역에서 names the station as the meeting place and 만날 거예요 gives the plan that still holds.',
    reading: 'bi-ga o-deo-ra-do yeo-ge-seo man-nal kkeo-ye-yo', example: 1,
  },
  i08: {
    idea: 'Suppose you need to tell a colleague about a delay that is still only possible. Korean can name the uncertain event first, then finish with 몰라요 (“I don’t know”).',
    build: '회의가 names the meeting. 길어지다 means “get longer.” Add final ㄹ to 지 and attach 지도, giving 길어질지도. The following word 몰라요 leaves the outcome open. Together they mean the meeting might run long.',
    reading: 'hoe-ui-ga gi-reo-jil-jji-do mol-la-yo',
  },
  i09: {
    idea: 'When writing to an organizer, you may want to ask a question gently enough to leave them room to respond. You can present the missing information as an inquiry and finish politely.',
    build: '다음 달 수업에 locates the question in next month’s class. 아직 means “still,” and 자리가 있다 means “there is a place.” Attach 는지 to 있 and finish with 요. The message asks whether a place is still available.',
    reading: 'da-eum ttal su-eo-be a-jik ja-ri-ga in-neun-ji-yo',
  },
}
