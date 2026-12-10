import { useState } from 'react'
import { getQuestion, questions, questionProgress, recommendBean, preferenceTags } from './coffee-tour'
import type { Answers, BeanRecommendation, Preference, TourStep } from './coffee-tour'

export const isQuestion = (step: TourStep): step is Preference => Object.hasOwn(questions, step)

type PurchaseReceipt = { ok: true } | { ok: false; message: string }
type ShopWindow = Window & {
  addHongmaoGuideBean?: (guide: Window, productId: string) => PurchaseReceipt
}

export function TourPanel({ step, answers, headingToSeat, choose, goBack, showRecommendation, featuredBean, restart, leave, closeAfterPurchase }: {
  step: TourStep
  answers: Answers
  headingToSeat: boolean
  choose: (step: Preference, answer: string) => void
  goBack: () => void
  showRecommendation: () => void
  featuredBean?: BeanRecommendation
  restart: () => void
  leave: () => void
  closeAfterPurchase: () => void
}) {
  const [purchase, setPurchase] = useState<PurchaseReceipt>()

  if (headingToSeat) return null

  if (isQuestion(step)) {
    const flavor = step === 'acid' || step === 'aroma' || step === 'body'
    const questionPanel = (question: Preference, layout: string, sizing = false) => (
      <section key={question} className={`tour-questions ${layout}`}
        aria-label={questionProgress[question]} aria-hidden={sizing || undefined} inert={sizing}>
      <p className="tour-kicker">{questionProgress[question]}</p>
      <div className="tour-option-list">
        {getQuestion(question, answers.roast).options.map(([value, hint, label = value]) => <button key={value} type="button" aria-pressed={answers[question] === value}
          onClick={() => choose(question, value)}>
          {label}<span>{hint}</span>
        </button>)}
      </div>
      <button className="tour-back" type="button" onClick={goBack}>{question === 'roast' ? '返回店內' : '返回上一題'}</button>
    </section>)
    if (!flavor) return questionPanel(step, 'roast-options roast-entry')
    return <div className="flavor-card-anchor">
      {questionPanel(step, 'roast-options flavor-card')}
      {questionPanel('roast', 'roast-options flavor-card-size', true)}
    </div>
  }

  if (step === 'seat') return <section className="tour-card seat-card" aria-label="窗邊座位區">
    <p className="tour-kicker">窗邊座位區</p>
    <button type="button" className="tour-primary" onClick={showRecommendation}>查看我的推薦</button>
    <button type="button" className="tour-back" onClick={goBack}>返回上一題</button>
  </section>

  const bean = featuredBean ?? recommendBean(answers)
  const fromShop = new URLSearchParams(window.location.search).get('from') === 'order-shop'

  function buyRecommendation(productId: string) {
    if (import.meta.env.MODE === 'layout-preview') {
      setPurchase({ ok: false, message: '這是版面預覽，購買按鈕僅供試按。' })
      return
    }
    if (!fromShop) {
      window.location.assign('/hongmao-order-shop/?catalog=retail')
      return
    }

    let receipt: PurchaseReceipt | undefined
    try {
      const shop = window.opener as ShopWindow | null
      if (shop && !shop.closed) receipt = shop.addHongmaoGuideBean?.(window, productId)
    } catch {
      // The original tab can navigate away while the tour is open.
    }
    setPurchase(receipt ?? { ok: false, message: '購物頁未連線。請重新整理購物頁，再開啟導覽。' })
    if (receipt?.ok) closeAfterPurchase()
  }

  const tags = preferenceTags(answers)
  const beanName = bean?.name.split(' ') ?? []
  return <section className="tour-card result-card" aria-label="窗邊推薦結果" tabIndex={0}>
    <div className="result-content" tabIndex={0}>
      {bean ? <>
        <div className="bean-heading">
          <h2><span>{beanName.slice(0, 2).join(' ')}</span>{' '}<span>{beanName.slice(2).join(' ')}</span></h2>
          <p className="bean-price">NT$ {bean.price}<small>／200 g</small></p>
        </div>
        <p className="bean-description">{bean.description}</p>
        {tags.length > 0 && <p className="result-tags">
          <span className="tag-label">你的偏好</span>
          {tags.map(tag => <span className="flavor-tag" key={tag}>{tag}</span>)}
        </p>}
      </> : <>
        <h2>這組偏好暫無對應豆款</h2>
        <p>可以重新探索，試試另一組焙度和香氣。</p>
      </>}
    </div>
    <div className="result-actions">
      {purchase && <p className="purchase-status" role="status">
        {purchase.ok ? '已加入購物車。請切回原本的購物頁。' : purchase.message}
      </p>}
      {bean && <button type="button" className="tour-primary buy-recommendation"
        disabled={purchase?.ok} onClick={() => buyRecommendation(bean.productId)}>購買這款</button>}
      <button type="button" className={bean ? 'result-secondary' : 'tour-primary'} onClick={() => {
        setPurchase(undefined)
        restart()
      }}>重新探索</button>
      <button type="button" className="result-secondary" onClick={leave}>離開</button>
    </div>
  </section>
}
