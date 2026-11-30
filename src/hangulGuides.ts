import lesson from '../content/hangul.json'
import deck from '../content/decks/hangul.json'

export interface HangulGuide {
  id: string
  unit: 'h1' | 'h2' | 'h3'
  title: string
  idea: string
  steps: string
  check: string
  answer: string
  letters?: string
  soundRule?: string
}

export const hangulGuides: HangulGuide[] = [
  {
    id: 'a1', unit: 'h1', title: 'Read a syllable block',
    idea: 'Say “mama” slowly. You can tap twice, once for each “ma.” Each tap is a syllable. In English you write m and a side by side. In Hangul you fit the letters for one syllable into a block, then move right to the next block.',
    steps: 'Find ㅁ, the closed-lip m sound, and ㅏ, an open a like the vowel in “father.” Place ㅏ to the right of ㅁ and you get 마 (ma). Read 마마 as two beats. For 아, the circle holds the first position silently. The only sound in that block is the vowel.',
    check: 'Say 마 and 아. What changes when you replace ㅁ with ㅇ at the start?',
    answer: 'Your lips close for m in 마. In 아 you start straight on the vowel. Each still takes one beat.',
  },
  {
    id: 'a2', unit: 'h1', title: 'Find the beginning consonant', letters: 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ',
    idea: 'A consonant starts with a particular action of the lips or tongue. To learn its letter, keep the vowel steady and listen for what changes at the beginning.',
    steps: 'Say 마 (ma) with your lips together, then open them for ㅏ. In 나 (na), your tongue touches behind your upper teeth for ㄴ. In 가 (ga), the back of your tongue makes contact. In each block, the shape on the left is the consonant.',
    check: 'Read 나, 마, 나. Which block needs both lips to touch?',
    answer: '마. The square on the left, ㅁ, stands for m. Keep the same open vowel each time.',
  },
  {
    id: 'a4', unit: 'h1', title: 'Read and shape the basic vowels', letters: 'ㅏㅓㅗㅜㅡㅣ',
    idea: 'A vowel is the open, sustained part of a syllable. Korean spells these sounds with lines. A small stroke pointing right, left, up, or down changes which vowel you read.',
    steps: 'Compare 아 (a) and 오 (o). The silent circle comes first in both. A tall vowel sits to its right, as in 아. A wide vowel sits underneath, as in 오. Keep your lips relaxed and open for 아, then round them for 오 without sliding into an English w.',
    check: 'The Roman spelling eo has two letters. How many beats are in 어?',
    answer: 'One. The two Roman letters are a cue for the single vowel ㅓ. Start directly on the vowel and keep your lips unrounded.',
  },
  {
    id: 'a3', unit: 'h2', title: 'Distinguish plain, aspirated, and tense sounds', letters: 'ㄲㄸㅃㅉㅆ',
    idea: 'English releases more air in “pin” than in “spin,” yet spells both sounds with p. In Korean, differences in how you start a consonant can distinguish whole words.',
    steps: 'Listen to 달 (moon), 탈 (mask), and 딸 (daughter). Keep the rest of the syllable still. For 탈, release a puff of air. For 딸, set the tongue firmly before releasing into the vowel. The doubled ㄸ begins a single beat. Compare the recordings as well as the air you feel.',
    check: 'If you double ㄷ in 달, do you hold the consonant for two beats?',
    answer: 'Say 딸 in one beat. The doubled letter signals a tense start. Listen again to 달 and 딸 and notice how each vowel begins.',
  },
  {
    id: 'a5', unit: 'h2', title: 'Slide into a vowel with y', letters: 'ㅑㅕㅛㅠ',
    idea: 'Say the beginning of “yes.” Your tongue glides quickly into the vowel. Four Hangul vowels use an extra short stroke to show that kind of y onset.',
    steps: 'Compare 아 (a) with 야 (ya). The second short stroke in ㅑ tells you to glide into a. The circle is silent in both. Now rotate your attention to 우 (u) and 유 (yu), where the extra stroke is below the horizontal line.',
    check: 'How would you change 오 (o) into 요 (yo) on paper?',
    answer: 'Give ㅗ a second short upright stroke to make ㅛ. Say 요 in one beat.',
  },
  {
    id: 'a6', unit: 'h2', title: 'Recognize the spellings ㅐ and ㅔ', letters: 'ㅐㅔㅒㅖ',
    idea: 'Two different spellings can sound alike. In contemporary Seoul speech, many speakers pronounce ㅐ and ㅔ alike. Spelling and context tell you which word you see.',
    steps: 'Follow the small stroke with your eye. In ㅐ it lies between the two upright lines. In ㅔ it extends to the left. Compare 개 (“dog”) with 게 (“crab”). Keep ㄱ fixed and copy just the vowel beside it.',
    check: 'Cover the English in the table. Which spelling names the dog?',
    answer: '개 uses ㅐ. Remember the whole word with its meaning, then compare it with 게.',
  },
  {
    id: 'a7', unit: 'h2', title: 'Fit a compound vowel into one block', letters: 'ㅘㅙㅚㅝㅞㅟㅢ',
    idea: 'Sometimes two written vowel shapes share the vowel position of one syllable. Start by tracing their pieces, then listen to the single beat they make together.',
    steps: 'In 와, the circle is silent. Below it sits ㅗ and on the right sits ㅏ. Together ㅘ sounds like wa. Start with rounded lips and open them as you glide into a. Now compare 워, which combines ㅜ with ㅓ. Use the recording for the exact vowel.',
    check: 'Compare 와 with 오아. Which spelling occupies two beats?',
    answer: '오아 has two complete blocks. 와 fits its glide and vowel into one block and takes one beat.',
  },
  {
    id: 'a8', unit: 'h2', title: 'Hear similar vowels and consonants',
    idea: 'When two sounds blur together, practise one physical difference at a time. Use the same beginning consonant so your attention stays on the vowel.',
    steps: 'Alternate 우 (u) and 으 (eu). For 우, push your rounded lips forward. For 으, draw the corners back toward a neutral position while keeping your tongue high. Replay the pair, look away, then imitate the sound you just heard.',
    check: 'Which starts with visibly rounded lips, 우 or 으?',
    answer: '우. Try changing only your lips as you move toward 으, then match your vowel to the recording.',
  },
  {
    id: 'a9', unit: 'h3', title: 'Close a syllable with batchim',
    idea: 'Say “am” and notice your lips close after the vowel. Hangul writes a final consonant underneath the other letters. This bottom position is called 받침 (batchim).',
    steps: 'Build 바 (ba), then put ㅁ underneath to make 밤 (bam, night). Read the beginning and vowel first, then close your lips for m. In 앞 (front), the bottom ㅍ closes the lips for a final p sound. Stop there and keep the word to one beat.',
    check: 'Read 밤, then 바. Which part of the block tells you when to close your lips?',
    answer: 'The ㅁ at the bottom of 밤. 바 has no bottom consonant, so it ends with the open vowel.',
  },
  {
    id: 'linking', unit: 'h3', title: 'Link a final sound to a vowel', soundRule: 'Linking',
    idea: 'A space inside the written shape does not force your voice to stop. When the next block begins with silent ㅇ, a final consonant can flow into that vowel.',
    steps: 'Read 음 and 악 separately, then listen to 음악 (“music”). Keep the spelling in view. The ㅁ under 음 is heard as the beginning of the second beat: 으막 (eu-mak). Brackets around [으막] show what you hear. The word you write is 음악.',
    check: 'In 옷이, where will you hear the written ㅅ?',
    answer: 'At the beginning of the second beat, before 이. Say [오시] and write 옷이.',
  },
  {
    id: 'nasal', unit: 'h3', title: 'Let air through the nose', soundRule: 'Nasalization',
    idea: 'Hum m and you can feel air passing through your nose. Korean can anticipate a nasal sound in the next block, changing the way the consonant just before it is heard.',
    steps: 'In 입니다, find the bottom ㅂ in 입 and the ㄴ that starts 니. Your lips are already together for ㅂ. Air flows through the nose as you approach ㄴ, so you hear ㅁ in [임니다] (im-ni-da). Keep the original ㅂ when writing.',
    check: 'In 한국말, ㄱ meets ㅁ. Which nasal sound do you hear at the end of the middle block?',
    answer: 'ㅇ, the ng sound in [한궁말]. The tongue stays in the back of the mouth as the air starts flowing through the nose.',
  },
  {
    id: 'tensing', unit: 'h3', title: 'Hear a tense start after a final stop', soundRule: 'Tensing',
    idea: 'A stop is a sound that briefly blocks the air. After a final k, t, or p stop, a following plain stop or ㅅ often starts with extra tension.',
    steps: 'Look at 학교 (“school”). The first block ends in ㄱ. Keep that closure short and begin 교 firmly. You hear [학꾜] (hak-kkyo). The second ㄱ sounds tense even though the spelling uses a single letter.',
    check: 'Read 입다 and listen. Which consonant starts the second beat?',
    answer: 'The written ㄷ sounds like tense ㄸ after the final ㅂ, giving [입따]. Write 입다.',
  },
  {
    id: 'aspiration', unit: 'h3', title: 'Combine ㅎ with a neighboring consonant', soundRule: 'Aspiration',
    idea: 'Aspiration is the puff of air you can feel in front of your mouth. A written ㅎ can pass its air to a neighboring stop so you hear one aspirated consonant.',
    steps: 'In 좋다 (“to be good”), spot ㅎ under the first vowel and ㄷ at the start of 다. Say the two beats together. The pair sounds like ㅌ in [조타] (jo-ta). Touch your palm to the air in front of your mouth on the second beat.',
    check: 'In 축하해요, what happens where ㄱ touches ㅎ?',
    answer: 'You hear ㅋ in [추카해요]. The air and closure are released together.',
  },
  {
    id: 'weak-h', unit: 'h3', title: 'Hear when final ㅎ drops out', soundRule: 'Weak ㅎ',
    idea: 'The final consonant in a written verb stem can behave differently depending on the sound that follows. Before a vowel ending, a stem-final ㅎ can disappear in speech.',
    steps: '좋아요 means “is good.” Find the ㅎ at the bottom of 좋 and the silent ㅇ before 아. Listen for [조아요] (jo-a-yo). Keep both vowels and move smoothly between them. You still write the stem 좋.',
    check: 'Compare the spelling 많이 (“a lot”) with what you hear. What happens to ㄴ and ㅎ?',
    answer: 'The ㅎ drops out and ㄴ runs into 이, giving [마니]. Keep both consonants in the spelling.',
  },
  {
    id: 'palatal', unit: 'h3', title: 'Hear ㄷ or ㅌ before the ending 이', soundRule: 'Palatalization',
    idea: 'Try saying an ee vowel slowly and feel the front of your tongue rise. In certain combinations, that position affects the consonant just before it.',
    steps: 'In 같이 (“together”), the bottom ㅌ of 같 meets the ending 이. The result sounds like 치. Listen for [가치] (ga-chi) while looking at 같이. A final ㄷ before this ending can similarly sound like ㅈ.',
    check: 'If 굳이 sounds like [구지], which part of the spelling accounts for 지?',
    answer: 'The final ㄷ followed by 이. The two pieces come together in speech.',
  },
  {
    id: 'liquid', unit: 'h3', title: 'Place the tongue for ㄹ', soundRule: 'ㄹ rule',
    idea: 'The single Korean letter ㄹ can sound different depending on where your tongue goes next. Between vowels it often uses one brief tap. At the end of a word it sounds closer to l.',
    steps: 'Compare 사람 (sa-ram, person) with 물 (mul, water). Tap once in 사람. Hold the tongue against the ridge behind your teeth at the end of 물. In 설날, a neighboring ㄴ can take on that l sound too, giving [설랄].',
    check: 'Compare the spelling 신라 with the sound [실라]. Which two letters meet?',
    answer: 'ㄴ at the end of 신 meets ㄹ at the start of 라. In this word both are heard with the tongue in the l position.',
  },
  {
    id: 'voicing', unit: 'h3', title: 'Listen to plain consonants between vowels', soundRule: 'Voicing',
    idea: 'Rest a fingertip gently on your throat and hum. The buzzing is your vocal folds vibrating. The sounds on either side of a consonant can affect whether that vibration continues.',
    steps: 'Say 고기 (“meat”) and listen to the two written ㄱ sounds. The second falls between vowels and often sounds closer to an English g. Keep both spellings as ㄱ. The Roman cue go-gi cannot capture all of the difference you hear.',
    check: 'Why does 바보 (“fool”) use ㅂ twice even if the second sounds more like b?',
    answer: 'It is the same plain consonant in two positions. Vibration can continue across the second ㅂ between the vowels.',
  },
]

export const hangulSections = lesson.sections
export const hangulCards = deck

// Legacy reading cards identify a specific rule, sometimes using a shorter English name.
const soundRuleDetails = new Map(lesson.sections.flatMap(s => s.rules ?? []).map(rule => [rule.name, rule]))
const soundTitles: Record<string, string> = {
  Linking: 'Linking (연음)', Nasalization: 'Nasalization (비음화)', Tensing: 'Tensing (경음화)',
  Aspiration: 'Aspiration with ㅎ (격음화)', 'Weak ㅎ': 'Weak ㅎ (ㅎ 탈락)',
  Palatalization: 'Palatalization (구개음화)', 'ㄹ rule': 'ㄹ rules (유음화)', Voicing: 'Voicing between vowels',
}
export function hangulSoundRule(guide: HangulGuide) {
  return guide.soundRule ? soundRuleDetails.get(soundTitles[guide.soundRule]) : undefined
}
