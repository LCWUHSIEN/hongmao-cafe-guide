import { getQuestion, questions, questionProgress, recommendedBean, unknown, stopTitles } from './coffee-tour'
import type { Answers, Preference, Stop, TourStep } from './coffee-tour'
import type { Status } from './assets'

export type Travel = { to: Stop, duration: number }
export const isQuestion = (step: TourStep): step is Preference => Object.hasOwn(questions, step)
export const getStop = (step: TourStep): Stop => step === 'window' ? 'window'
  : step === 'milk' || step === 'review' ? 'brew' : 'shelf'

export function TourPanel({ step, answers, travel, choose, goBack, move, brewStatus, restart, leave }: {
  step: TourStep
  answers: Answers
  travel: Travel | null
  choose: (step: Preference, answer: string) => void
  goBack: () => void
  move: (place: Stop) => void
  brewStatus: Status
  restart: () => void
  leave: () => void
}) {
  if (travel && travel.to !== 'shelf') return <div className="travel-action">
    <span role="status">前往{stopTitles[travel.to]}…</span>
  </div>

  if (isQuestion(step)) {
    const flavor = step === 'acid' || step === 'aroma' || step === 'body'
    const questionPanel = (question: Preference, layout: string, sizing = false) => (
      <section className={`tour-questions ${layout} ${travel && !sizing ? 'leaving' : ''}`}
        aria-label={questionProgress[question]} aria-hidden={sizing || undefined} inert={sizing || Boolean(travel)}>
      <p className="tour-kicker">{questionProgress[question]}</p>
      <div className="tour-option-list">
        {getQuestion(question, answers.roast).options.map(([value, hint, label = value]) => <button key={value} type="button" aria-pressed={answers[question] === value}
          onClick={() => choose(question, value)}>
          {label}<span>{hint}</span>
        </button>)}
      </div>
      <button className="tour-back" type="button" onClick={goBack}>{question === 'roast' ? '返回店內' : question === 'milk' ? '返回展示架' : '返回上一題'}</button>
    </section>)
    if (!flavor) return questionPanel(step, step === 'roast' ? 'roast-options' : 'tour-options')
    return <div className="flavor-card-anchor">
      {questionPanel(step, 'roast-options flavor-card')}
      {questionPanel('roast', 'roast-options flavor-card-size', true)}
    </div>
  }

  const bean = recommendedBean(answers)
  const beanGuidance = answers.roast === unknown || answers.aroma === unknown
    ? '可以請門市夥伴一起確認焙度與香氣，再挑選豆款。'
    : '目前豆單沒有符合這組焙度與香氣的豆款，可以請門市夥伴協助挑選。'

  if (step === 'shelf') {
    return <section className="tour-card shelf-card" aria-label="展示架上的豆款推薦">
      <p className="tour-kicker">後方展示架 · 豆款推薦</p>
      <div className="shelf-pick">
        {bean && <strong>{bean.name}</strong>}
        <p>{bean?.notes ?? beanGuidance}</p>
      </div>
      <button type="button" className="tour-primary" disabled={brewStatus !== 'ready'} onClick={() => move('brew')}>
        {brewStatus === 'loading' ? '沖煮區載入中…' : '前往沖煮區'}
      </button>
      <button type="button" className="tour-back" onClick={goBack}>返回上一題</button>
    </section>
  }

  if (step === 'review') return <section className="tour-card" aria-label="確認加奶習慣">
    <p className="tour-kicker">右側沖煮區</p>
    <dl className="tour-summary">
      <div><dt>加奶習慣</dt><dd>{answers.milk}</dd></div>
    </dl>
    <button type="button" className="tour-primary" onClick={() => move('window')}>看我的推薦</button>
    <button type="button" className="tour-back" onClick={goBack}>返回上一題</button>
  </section>

  return <section className="tour-card result-card" aria-label="窗邊推薦結果" tabIndex={0}>
    <p className="tour-kicker">窗邊推薦桌</p>
    <h2>{bean?.name ?? '請門市協助選豆'}</h2>
    {bean && <p className="result-notes">{bean.roast} · {bean.aroma}</p>}
    <p>{bean?.notes ?? beanGuidance}</p>
    <p className="tour-kicker result-reason">門市沖煮參考</p>
    <dl className="tour-summary">
      <div><dt>酸感偏好</dt><dd>{answers.acid ?? unknown}</dd></div>
      <div><dt>口感偏好</dt><dd>{answers.body ?? unknown}</dd></div>
      <div><dt>加奶習慣</dt><dd>{answers.milk ?? unknown}</dd></div>
    </dl>
    <button type="button" className="tour-primary" onClick={restart}>重新探索</button>
    <button type="button" className="result-leave" onClick={leave}>離開</button>
  </section>
}
