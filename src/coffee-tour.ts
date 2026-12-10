import { roastChoices, roastQuestion } from './roast'
import type { RoastChoice } from './roast'

export const unknown = '還不確定'
export type Preference = 'roast' | 'acid' | 'aroma' | 'body'
export type Answers = Partial<Record<Preference, string>>
export type TourStep = Preference | 'seat' | 'result'
type Option = readonly [value: string, hint: string, label?: string]
type RoastDependent = 'acid' | 'aroma' | 'body'
const roastDependentSteps: readonly RoastDependent[] = ['acid', 'aroma', 'body']
const lowAcid = '酸感越低越好'

export const questions: Record<Preference, { title: string, options: readonly Option[] }> = {
  roast: { title: roastQuestion, options: roastChoices },
  acid: { title: '你喜歡咖啡有多少酸感？', options: [
    ['明亮果酸', '一入口就感覺得到的果酸'],
    ['柔和微酸', '有一點酸感，喝起來溫和'],
    [lowAcid, '幾乎感覺不到酸'],
    [unknown, '先略過酸感偏好'],
  ] },
  aroma: { title: '哪一類香氣最吸引你？', options: [
    ['花香', '茉莉、橙花'], ['果香', '柑橘、莓果'], ['堅果香', '烤杏仁、榛果'],
    ['巧克力香', '可可、黑巧克力'], [unknown, '讓烘貓從你選的焙度挑一款'],
  ] },
  body: { title: '你喜歡咖啡喝起來有多厚實？', options: [
    ['清爽輕盈', '入口輕，尾韻乾淨'], ['圓潤適中', '入口滑順，厚薄適中'],
    ['醇厚飽滿', '入口有份量，口感厚實'], [unknown, '先略過口感偏好'],
  ] },
}

const roastOptions: Record<RoastChoice, Record<RoastDependent, readonly string[]>> = {
  淺焙: {
    acid: ['明亮果酸', '柔和微酸'],
    aroma: ['花香', '果香'],
    body: ['清爽輕盈', '圓潤適中'],
  },
  中焙: {
    acid: ['柔和微酸', lowAcid],
    aroma: ['果香', '堅果香'],
    body: ['圓潤適中', '醇厚飽滿'],
  },
  深焙: {
    acid: [lowAcid],
    aroma: ['堅果香', '巧克力香'],
    body: ['圓潤適中', '醇厚飽滿'],
  },
}

export function getQuestion(step: Preference, roast?: string) {
  const question = questions[step]
  if (step !== 'acid' && step !== 'aroma' && step !== 'body') return question
  if (roast !== '淺焙' && roast !== '中焙' && roast !== '深焙') return question

  if (roast === '深焙' && step === 'acid') {
    return { title: '你偏好酸感低一點嗎？', options: [
      [lowAcid, '幾乎感覺不到酸', '喜歡低酸'],
      ['酸感都可以', '不同程度的酸感都願意試試'],
      [unknown, '先略過酸感偏好'],
    ] satisfies readonly Option[] }
  }
  const allowed = roastOptions[roast][step]
  return { ...question, options: question.options.filter(([value]) => value === unknown || allowed.includes(value)) }
}

export function selectAnswer(answers: Answers, step: Preference, value: string): Answers {
  const updated = { ...answers, [step]: value }
  if (step === 'roast') {
    for (const dependent of roastDependentSteps) {
      if (!getQuestion(dependent, value).options.some(([option]) => option === updated[dependent])) {
        delete updated[dependent]
      }
    }
  }
  return updated
}

export const nextStep: Record<Preference, TourStep> = {
  roast: 'acid', acid: 'aroma', aroma: 'body', body: 'seat',
}

export const previousStep: Partial<Record<TourStep, TourStep>> = {
  acid: 'roast', aroma: 'acid', body: 'aroma', seat: 'body',
}
export const questionProgress: Record<Preference, string> = {
  roast: '風味探索 1／4・焙度', acid: '風味探索 2／4・酸感',
  aroma: '風味探索 3／4・香氣', body: '風味探索 4／4・口感',
}
const bodyFeedbackCopy = {
  清爽輕盈: '你喜歡像茶一樣輕盈的口感。試喝時，可以留意咖啡滑過舌面後，嘴裡是不是還很清爽。',
  圓潤適中: '你喜歡滑順、又有一點份量的口感。可以含一小口，感受咖啡在舌面上慢慢鋪開。',
  醇厚飽滿: '你喜歡入口厚實、在嘴裡有包覆感的咖啡。吞下後，可以留意舌面是不是還留著一點綿密的感覺。',
  [unknown]: '還沒決定也沒關係。把同一杯咖啡留幾口，放到溫熱再喝，看看你更喜歡哪個溫度下的口感。',
}

export function getBodyFeedback(answer?: string) {
  if (answer && Object.hasOwn(bodyFeedbackCopy, answer)) {
    return bodyFeedbackCopy[answer as keyof typeof bodyFeedbackCopy]
  }
  return bodyFeedbackCopy[unknown]
}

export const stopCopy = {
  result: '這是我為你挑的風味方向。',
}

export type BeanRecommendation = {
  productId: string
  price: number
  roast: RoastChoice
  aroma: string
  name: string
  description: string
}

const beans: readonly BeanRecommendation[] = [
  {
    productId: 'R211', price: 350,
    roast: '淺焙', aroma: '果香',
    name: '衣索比亞 古吉 金鳳凰 水洗',
    description: '柑橘與白桃的果香，帶一點茉莉花香和蜂蜜甜感。',
  },
  {
    productId: 'R212', price: 550,
    roast: '淺焙', aroma: '花香',
    name: '衣索比亞 古吉 水風鈴 紅蜜',
    description: '花香中帶著水蜜桃、檸檬和佛手柑，尾韻有烏龍茶香。',
  },
  {
    productId: 'R213', price: 430,
    roast: '中焙', aroma: '果香',
    name: '衣索比亞 耶加雪菲 哈洛巴 日曬',
    description: '草莓和藍莓的莓果香，帶著杏桃的甜香。',
  },
  {
    productId: 'R214', price: 400,
    roast: '中焙', aroma: '堅果香',
    name: '瓜地馬拉 安提瓜 花神 水洗',
    description: '堅果與巧克力香交織，帶有太妃糖甜感和一點柑橘香。',
  },
  {
    productId: 'R215', price: 500,
    roast: '深焙', aroma: '堅果香',
    name: '哥斯大黎加 征服者 水洗',
    description: '堅果香中帶著奶油和可可香氣。',
  },
  {
    productId: 'R216', price: 490,
    roast: '深焙', aroma: '巧克力香',
    name: '印尼 黃金曼特寧',
    description: '黑巧克力香氣搭配焦糖甜感，帶有雪松的木質香。',
  },
]

export function recommendBean({ roast, aroma }: Answers) {
  return beans.find(bean => bean.roast === roast && bean.aroma === aroma)
}

export function pickFeaturedBean({ roast, aroma }: Answers) {
  if (aroma !== unknown) return undefined
  const candidates = beans.filter(bean => bean.roast === roast)
  return candidates[Math.floor(Math.random() * candidates.length)]
}

const preferenceTagLabels: Readonly<Record<string, string>> = {
  '明亮果酸': '明亮果酸',
  '柔和微酸': '柔酸',
  [lowAcid]: '低酸',
  '清爽輕盈': '清爽',
  '圓潤適中': '圓潤',
  '醇厚飽滿': '醇厚',
}

export function preferenceTags(answers: Answers) {
  return [answers.acid, answers.body].flatMap(answer => {
    const label = answer && preferenceTagLabels[answer]
    return label ? [label] : []
  })
}
