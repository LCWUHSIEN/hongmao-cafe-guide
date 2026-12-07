import { getQuestion, questions, questionProgress, rankDirections, recommendationReason, stopTitles } from './coffee-tour'
import type { Answers, Preference, Stop, TourStep } from './coffee-tour'
import type { Status } from './assets'

export type Travel = { to: Stop, duration: number }
export const isQuestion = (step: TourStep): step is Preference => Object.hasOwn(questions, step)
export const getStop = (step: TourStep): Stop => step === 'window' ? 'window'
  : step === 'brew' || step === 'milk' || step === 'review' ? 'brew' : 'shelf'

export function TourPanel({ step, answers, travel, choose, goBack, move, finish, brewStatus, restart, leave }: {
  step: TourStep
  answers: Answers
  travel: Travel | null
  choose: (step: Preference, answer: string) => void
  goBack: () => void
  move: (place: Stop) => void
  finish: () => void
  brewStatus: Status
  restart: () => void
  leave: () => void
}) {
  if (travel && travel.to !== 'shelf') return <div className="travel-action">
    <span role="status">前往{stopTitles[travel.to]}…</span>
    <button type="button" autoFocus onClick={finish}>跳過過場</button>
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
      <button className="tour-back" type="button" onClick={goBack}>{question === 'roast' ? '返回店內' : question === 'brew' ? '返回展示架' : '返回上一題'}</button>
    </section>)
    if (!flavor) return questionPanel(step, step === 'roast' ? 'roast-options' : 'tour-options')
    return <div className="flavor-card-anchor">
      {questionPanel(step, 'roast-options flavor-card')}
      {questionPanel('roast', 'roast-options flavor-card-size', true)}
    </div>
  }

  if (step === 'shelf') {
    const { top, runnerUp } = rankDirections(answers, false)
    return <section className="tour-card shelf-card" aria-label="展示架上的風味方向">
      <p className="tour-kicker">後方展示架 · 初步風味</p>
      {[top, runnerUp].filter((item): item is typeof top => Boolean(item)).map(({ direction }) =>
        <div className="shelf-pick" key={direction.name}><strong>{direction.name}</strong><p>{direction.notes}</p></div>)}
      <button type="button" className="tour-primary" disabled={brewStatus !== 'ready'} onClick={() => move('brew')}>
        {brewStatus === 'loading' ? '沖煮區載入中…' : '前往沖煮區'}
      </button>
      <button type="button" className="tour-back" onClick={goBack}>返回上一題</button>
    </section>
  }

  if (step === 'review') return <section className="tour-card" aria-label="確認沖煮習慣">
    <p className="tour-kicker">右側沖煮區</p>
    <dl className="tour-summary">
      <div><dt>常用沖煮方式</dt><dd>{answers.brew}</dd></div>
      <div><dt>加奶習慣</dt><dd>{answers.milk}</dd></div>
    </dl>
    <button type="button" className="tour-primary" onClick={() => move('window')}>看我的推薦</button>
    <button type="button" className="tour-back" onClick={goBack}>返回上一題</button>
  </section>

  const { top } = rankDirections(answers, true)
  const { name, notes, roast } = top.direction
  const [flavor, character] = name.split('・')
  const noteList = notes.split('、')
  return <section className="tour-card result-card" aria-label="窗邊推薦結果" tabIndex={0}>
    <p className="tour-kicker">窗邊推薦桌 · 風味示意</p>
    <h2><span>{flavor}・</span><wbr /><span>{character}</span></h2>
    <p className="result-notes">{roast}參考<span aria-hidden="true"> · </span><wbr />{noteList.map((note, index) =>
      <span key={note}><wbr />{note}{index < noteList.length - 1 && '、'}</span>)}</p>
    <p className="result-reason">{recommendationReason(answers)}</p>
    <p className="result-disclaimer">這是試喝方向，並非商品或庫存資訊。</p>
    <button type="button" className="tour-primary" onClick={restart}>重新探索</button>
    <button type="button" className="result-leave" onClick={leave}>離開</button>
  </section>
}
