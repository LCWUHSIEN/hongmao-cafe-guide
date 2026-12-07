import { roastChoices, roastQuestion } from './roast'
import type { RoastChoice } from './roast'

export const unknown = '還不確定'
export type Preference = 'roast' | 'acid' | 'aroma' | 'body' | 'milk'
export type Answers = Partial<Record<Preference, string>>
export type Stop = 'shelf' | 'brew' | 'window'
export type TourStep = Preference | Exclude<Stop, 'brew'> | 'review'
type Option = readonly [value: string, hint: string, label?: string]
type RoastDependent = 'acid' | 'aroma' | 'body'
type KnownRoast = Exclude<RoastChoice, typeof unknown>
type Bean = { roast: KnownRoast, aroma: string, name: string, notes: string }

const beans: readonly Bean[] = [
  { roast: '淺焙', aroma: '果香', name: '衣索比亞 古吉 金鳳凰 水洗', notes: '柑橘與白桃的果香，帶一點茉莉花香和蜂蜜甜感。' },
  { roast: '淺焙', aroma: '花香', name: '衣索比亞 古吉 水風鈴 紅蜜', notes: '花香中帶著水蜜桃、檸檬和佛手柑，尾韻有烏龍茶香。' },
  { roast: '中焙', aroma: '果香', name: '衣索比亞 耶加雪菲 哈洛巴 日曬', notes: '草莓和藍莓的莓果香，帶著杏桃的甜香。' },
  { roast: '中焙', aroma: '堅果香', name: '瓜地馬拉 安提瓜 花神 水洗', notes: '堅果與巧克力香交織，帶有太妃糖甜感和一點柑橘香。' },
  { roast: '深焙', aroma: '堅果香', name: '哥斯大黎加 征服者 水洗', notes: '堅果香中帶著奶油和可可香氣。' },
  { roast: '深焙', aroma: '巧克力香', name: '印尼 黃金曼特寧', notes: '黑巧克力香氣搭配焦糖甜感，帶有雪松的木質香。' },
]

export function recommendedBean({ roast, aroma }: Pick<Answers, 'roast' | 'aroma'>) {
  return beans.find(bean => bean.roast === roast && bean.aroma === aroma)
}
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
    ['巧克力香', '可可、黑巧克力'], [unknown, '先略過香氣偏好'],
  ] },
  body: { title: '你喜歡咖啡喝起來有多厚實？', options: [
    ['清爽輕盈', '入口輕，尾韻乾淨'], ['圓潤適中', '入口滑順，厚薄適中'],
    ['醇厚飽滿', '入口有份量，口感厚實'], [unknown, '先略過口感偏好'],
  ] },
  milk: { title: '你平常喝咖啡會加奶嗎？', options: [
    ['偏好黑咖啡', '通常不加奶'], ['黑咖啡、奶咖都喜歡', '看當天想喝哪一種'],
    ['偏好奶咖', '像是拿鐵或加鮮奶的咖啡'],
  ] },
}

const roastOptions: Record<KnownRoast, Record<'acid' | 'body', readonly string[]>> = {
  淺焙: {
    acid: ['明亮果酸', '柔和微酸'],
    body: ['清爽輕盈', '圓潤適中'],
  },
  中焙: {
    acid: ['柔和微酸', lowAcid],
    body: ['圓潤適中', '醇厚飽滿'],
  },
  深焙: {
    acid: [lowAcid],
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
  return {
    ...question,
    options: question.options.filter(([value]) => value === unknown ||
      (step === 'aroma' ? Boolean(recommendedBean({ roast, aroma: value })) : roastOptions[roast][step].includes(value))),
  }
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
  roast: 'acid', acid: 'aroma', aroma: 'body', body: 'shelf', milk: 'review',
}

export function nextUnansweredStep(step: Preference, answers: Answers): TourStep {
  let next = nextStep[step]
  while ((next === 'acid' || next === 'aroma' || next === 'body') && answers[next] !== undefined) {
    next = nextStep[next]
  }
  return next
}
export const previousStep: Partial<Record<TourStep, TourStep>> = {
  acid: 'roast', aroma: 'acid', body: 'aroma', shelf: 'body', milk: 'shelf', review: 'milk', window: 'review',
}
export const questionProgress: Record<Preference, string> = {
  roast: '風味探索 1／4・焙度', acid: '風味探索 2／4・酸感',
  aroma: '風味探索 3／4・香氣', body: '風味探索 4／4・口感',
  milk: '加奶習慣',
}
export const stopTitles: Record<Stop, string> = {
  shelf: '後方展示架', brew: '右側沖煮區', window: '窗邊推薦桌',
}
export const stopCopy: Record<Exclude<TourStep, Preference>, string> = {
  shelf: '來看看你喜歡的風味。',
  review: '確認一下你的沖煮偏好，再去窗邊聊聊吧。',
  window: '來看看你的豆款推薦與沖煮偏好。',
}
