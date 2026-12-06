export const roastQuestion = '哪種風味比較吸引你？'
export const roastIntro = `焙度就是咖啡豆烘烤的深淺。\n${roastQuestion}`
export const roastTiming = { approach: 340, reading: 1500 }
export const roastChoices = [
  ['淺焙', '明亮酸香，常帶花果香'],
  ['中焙', '酸感較柔和，常帶堅果或焦糖香'],
  ['深焙', '酸感較低，烘烤香和苦甜更明顯'],
  ['還不確定', '先從我喜歡的味道選'],
] as const
export type RoastChoice = typeof roastChoices[number][0]

export function RoastOptions({ value, choose }: {
  value?: RoastChoice
  choose: (choice: RoastChoice) => void
}) {
  return <section className="roast-options" aria-labelledby="roast-question">
    <h2 id="roast-question">{roastQuestion}</h2>
    {roastChoices.map(([label, hint]) => (
      <button key={label} type="button" aria-pressed={value === label} onClick={() => choose(label)}>
        {label}<span>{hint}</span>
      </button>
    ))}
    <p className="roast-result" role="status">
      {value === '還不確定' ? '已選擇先從喜歡的味道開始。' : value ? `已選擇${value}。` : null}
    </p>
  </section>
}
