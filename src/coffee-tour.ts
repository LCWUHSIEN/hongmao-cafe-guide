import { roastChoices, roastQuestion } from './roast'
import type { RoastChoice } from './roast'

export const unknown = '還不確定'
export type Preference = 'roast' | 'acid' | 'aroma' | 'body' | 'brew' | 'milk'
export type Answers = Partial<Record<Preference, string>>
export type Stop = 'shelf' | 'brew' | 'window'
export type TourStep = Preference | Stop | 'review'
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
    ['巧克力香', '可可、黑巧克力'], [unknown, '先略過香氣偏好'],
  ] },
  body: { title: '你喜歡咖啡喝起來有多厚實？', options: [
    ['清爽輕盈', '入口輕，尾韻乾淨'], ['圓潤適中', '入口滑順，厚薄適中'],
    ['醇厚飽滿', '入口有份量，口感厚實'], [unknown, '先略過口感偏好'],
  ] },
  brew: { title: '你平常最常用什麼方式煮咖啡？', options: [
    ['手沖', '用濾杯慢慢沖煮'], ['義式咖啡機', '用機器萃取濃縮'],
    ['摩卡壺', '用爐火煮出濃咖啡'], ['法式濾壓壺', '浸泡後再壓濾'],
    ['其他方式', '像是聰明濾杯或冷萃'], ['沒有固定方式', '依當天想喝的方式決定'],
  ] },
  milk: { title: '你平常喝咖啡會加奶嗎？', options: [
    ['大多喝黑咖啡', '通常不加奶'], ['黑咖啡和奶咖都喝', '看當天想喝哪一種'],
    ['大多會加奶', '像是拿鐵或加鮮奶的咖啡'],
  ] },
}

const roastOptions: Record<Exclude<RoastChoice, typeof unknown>, Record<RoastDependent, readonly string[]>> = {
  淺焙: {
    acid: ['明亮果酸', '柔和微酸'],
    aroma: ['花香', '果香'],
    body: ['清爽輕盈', '圓潤適中'],
  },
  中焙: {
    acid: ['柔和微酸', lowAcid],
    aroma: ['果香', '堅果香', '巧克力香'],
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
  roast: 'acid', acid: 'aroma', aroma: 'body', body: 'shelf', brew: 'milk', milk: 'review',
}

export function nextUnansweredStep(step: Preference, answers: Answers): TourStep {
  let next = nextStep[step]
  while ((next === 'acid' || next === 'aroma' || next === 'body') && answers[next] !== undefined) {
    next = nextStep[next]
  }
  return next
}
export const previousStep: Partial<Record<TourStep, TourStep>> = {
  acid: 'roast', aroma: 'acid', body: 'aroma', shelf: 'body', brew: 'shelf', milk: 'brew', review: 'milk', window: 'review',
}
export const questionProgress: Record<Preference, string> = {
  roast: '風味探索 1／4・焙度', acid: '風味探索 2／4・酸感',
  aroma: '風味探索 3／4・香氣', body: '風味探索 4／4・口感',
  brew: '沖煮習慣 1／2・沖煮方式', milk: '沖煮習慣 2／2・加奶習慣',
}
export const stopTitles: Record<Stop, string> = {
  shelf: '後方展示架', brew: '右側沖煮區', window: '窗邊推薦桌',
}
export const stopCopy: Record<Stop | 'review', string> = {
  shelf: '來看看你喜歡的風味。',
  brew: '我們到右側沖煮區。',
  review: '我想好推薦了，去窗邊聊聊吧。',
  window: '這是我為你挑的風味方向。',
}

type Flavor = 'roast' | 'acid' | 'aroma' | 'body'
type Direction = Record<Flavor, string> & {
  name: string, notes: string, methods: string[], milk: 'black' | 'both' | 'milk',
}

const directions: readonly Direction[] = [
  { name:'榛果焦糖・圓潤順口', notes:'烤榛果、焦糖', roast:'中焙', acid:'柔和微酸', aroma:'堅果香', body:'圓潤適中', methods:['手沖','義式咖啡機','摩卡壺','法式濾壓壺'], milk:'both' },
  { name:'花香柑橘・清爽輕盈', notes:'茉莉、橙花、柑橘', roast:'淺焙', acid:'明亮果酸', aroma:'花香', body:'清爽輕盈', methods:['手沖'], milk:'black' },
  { name:'莓果柑橘・明亮果酸', notes:'紅莓、柑橘', roast:'淺焙', acid:'明亮果酸', aroma:'果香', body:'清爽輕盈', methods:['手沖','法式濾壓壺'], milk:'black' },
  { name:'橙花蜂蜜・柔和微酸', notes:'橙花、蜂蜜', roast:'淺焙', acid:'柔和微酸', aroma:'花香', body:'圓潤適中', methods:['手沖'], milk:'black' },
  { name:'熟果甜香・圓潤多汁', notes:'熟莓果、果乾', roast:'中焙', acid:'柔和微酸', aroma:'果香', body:'圓潤適中', methods:['手沖','法式濾壓壺'], milk:'both' },
  { name:'可可焦糖・低酸圓潤', notes:'可可、焦糖', roast:'中焙', acid:'酸感越低越好', aroma:'巧克力香', body:'圓潤適中', methods:['義式咖啡機','摩卡壺','手沖'], milk:'both' },
  { name:'烤杏仁・低酸厚實', notes:'烤杏仁、焦糖', roast:'深焙', acid:'酸感越低越好', aroma:'堅果香', body:'醇厚飽滿', methods:['法式濾壓壺','摩卡壺','義式咖啡機'], milk:'milk' },
  { name:'黑巧可可・低酸醇厚', notes:'黑巧克力、深焙可可', roast:'深焙', acid:'酸感越低越好', aroma:'巧克力香', body:'醇厚飽滿', methods:['義式咖啡機','摩卡壺','法式濾壓壺'], milk:'milk' },
]

const flavorKeys: Flavor[] = ['roast', 'acid', 'aroma', 'body']
const relative = {
  roast: ['淺焙','中焙','深焙'],
  acid: ['明亮果酸','柔和微酸','酸感越低越好'],
  body: ['清爽輕盈','圓潤適中','醇厚飽滿'],
}
const weights: Record<Flavor, number> = { roast: 4, acid: 6, aroma: 7, body: 5 }
const milkPref: Record<string, Direction['milk']> = {
  '大多喝黑咖啡': 'black', '黑咖啡和奶咖都喝': 'both', '大多會加奶': 'milk',
}
const reasonLabel: Record<string, string> = { '酸感越低越好': '低酸感' }
const matchedValue = (answers: Answers, key: Flavor) => {
  const value = answers[key]
  return value !== unknown && questions[key].options.some(([option]) => option === value) &&
    getQuestion(key, answers.roast).options.some(([option]) => option === value) ? value : undefined
}

export function rankDirections(answers: Answers, preparation: boolean) {
  const roast = matchedValue(answers, 'roast')
  const requested = flavorKeys.filter(key => matchedValue(answers, key))
  const candidates = roast ? directions.filter(direction => direction.roast === roast) : directions
  const ranked = candidates.map(direction => {
    let score = 0
    const matched: string[] = []
    for (const key of requested) {
      const want = matchedValue(answers, key)!
      if (direction[key] === want) {
        score += weights[key]
        matched.push(reasonLabel[want] ?? want)
      } else if (key !== 'aroma') {
        const scale = relative[key]
        score += Math.abs(scale.indexOf(want) - scale.indexOf(direction[key])) === 1 ? 1 : 0
      }
    }
    const methodFits = !!answers.brew && direction.methods.includes(answers.brew)
    const milkFits = !!answers.milk && direction.milk === milkPref[answers.milk]
    const context = preparation ? Number(methodFits) + Number(milkFits) : 0
    return { direction, score, matched, methodFits, milkFits, context }
  }).sort((a,b) => b.score-a.score || b.context-a.context)
  const top = ranked[0]
  const runnerUp = ranked.find(candidate => candidate !== top && candidate.direction.aroma !== top.direction.aroma &&
    candidate.matched.length > 0 && top.score - candidate.score <= 6)
  return { top, runnerUp, hasFlavor: requested.length > 0 }
}

export function recommendationReason(answers: Answers) {
  const { top, hasFlavor } = rankDirections(answers, true)
  const { direction, matched, methodFits, milkFits } = top
  const first = matched.length
    ? `這個方向最貼近你選的${matched.join('、')}。`
    : hasFlavor ? '目前沒有完全吻合的方向，可以先從這款風味組合試喝。'
      : '你的風味偏好還沒定下來，可以先從這個方向試喝。'
  const context = [
    methodFits ? `可用你常用的${answers.brew}沖煮` : '',
    milkFits ? direction.milk === 'milk' ? '加奶後仍保有烘烤香' : direction.milk === 'black'
      ? '不加奶較能喝出細緻香氣' : '黑咖啡或加奶都可試試' : '',
  ].filter(Boolean)
  return first + (context.length ? context.join('，') + '。' : `留意喝起來是否有${direction.notes}的香氣。`)
}
