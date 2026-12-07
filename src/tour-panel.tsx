import { getQuestion, questions, questionProgress, recommendBean, preferenceTags } from './coffee-tour'
import type { Answers, Preference, TourStep } from './coffee-tour'

export const isQuestion = (step: TourStep): step is Preference => Object.hasOwn(questions, step)

export function TourPanel({ step, answers, headingToSeat, choose, goBack, finishTravel, showRecommendation, restart, leave }: {
  step: TourStep
  answers: Answers
  headingToSeat: boolean
  choose: (step: Preference, answer: string) => void
  goBack: () => void
  finishTravel: () => void
  showRecommendation: () => void
  restart: () => void
  leave: () => void
}) {
  if (headingToSeat) return <div className="travel-action">
    <span role="status">前往窗邊座位…</span>
    <button type="button" autoFocus onClick={finishTravel}>跳過過場</button>
  </div>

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
    if (!flavor) return questionPanel(step, 'roast-options')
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

  const bean = recommendBean(answers)
  const tags = preferenceTags(answers)
  return <section className="tour-card result-card" aria-label="窗邊推薦結果" tabIndex={0}>
    {bean ? <>
      <h2>{bean.name}</h2>
      <p className="bean-description">{bean.description}</p>
      {tags.length > 0 && <p className="result-tags">
        <span className="tag-label">你的偏好</span>
        {tags.map(tag => <span className="flavor-tag" key={tag}>{tag}</span>)}
      </p>}
    </> : <>
      <h2>這組偏好暫無對應豆款</h2>
      <p>可以重新探索，試試另一組焙度和香氣。</p>
    </>}
    <div className="result-actions">
      <button type="button" className="tour-primary" onClick={restart}>重新探索</button>
      <button type="button" className="result-leave" onClick={leave}>離開</button>
    </div>
  </section>
}
