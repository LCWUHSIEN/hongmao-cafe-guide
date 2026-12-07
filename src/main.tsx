import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { assetKeys, brew, entranceFrames, initialStatus, preload, scenes, sceneSize, threshold, urls } from './assets'
import type { Asset, EntranceFrame, Scene, Status } from './assets'
import { defaultCamera, enterShop, enterShop3D, moveToBrew, resetTransition } from './transition'
import type { EntranceSpace } from './entrance-space.js'
import { roastIntro, roastTiming } from './roast'
import { getStop, isQuestion, TourPanel } from './tour-panel'
import type { Travel } from './tour-panel'
import { getQuestion, nextUnansweredStep, previousStep, selectAnswer, stopCopy } from './coffee-tour'
import type { Answers, Preference, Stop, TourStep } from './coffee-tour'
import { GuideCat } from './guide-cat'

import './style.css'
import './tour.css'

const welcome = '歡迎來到烘貓咖啡。今天，讓我陪你找一款適合自己的咖啡吧。'
const question = '今天有特別想找的咖啡豆嗎？'
const purchaseCopy = '已經選好想買的咖啡豆了嗎？\n你可以到購買頁面下單，也可以到櫃台購買喔！'
type Interaction = {
  scene: Scene
  phase: 'entrance' | 'transition' | 'interior'
  purchase?: boolean
  roast?: 'approach' | 'explanation' | 'selection'
}
const initialInteraction: Interaction = { scene: 'closed', phase: 'entrance' }
const interiorInteraction: Interaction = { scene: 'interior', phase: 'interior' }
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const params = new URLSearchParams(window.location.search)
const legacyMode = params.has('v1')
const motionPreview = params.get('preview') === 'motion'
const brewMotionPreview = params.get('preview') === 'brew-motion'
const blinkPreview = params.get('blink') === '1'
const showDev = import.meta.env.DEV && new URLSearchParams(window.location.search).has('dev')
const liftDelays = [280, 330, 380, 430, 480, 535]
const arrivalStep: Record<Stop, TourStep> = { shelf: 'shelf', brew: 'milk', window: 'window' }

function App() {
  const [status, setStatus] = useState(initialStatus)
  const [loadQueue, setLoadQueue] = useState<Asset[]>(assetKeys)
  const [brewAttempt, setBrewAttempt] = useState(0)
  const [interaction, setInteraction] = useState(initialInteraction)
  const { scene, phase, roast } = interaction
  const [exited, setExited] = useState(false)
  const [tourStep, setTourStep] = useState<TourStep>('roast')
  const [answers, setAnswers] = useState<Answers>({})
  const [travel, setTravel] = useState<Travel | null>(null)
  const [brewVisible, setBrewVisible] = useState(false)
  const [round, setRound] = useState(0)
  const [camera, setCamera] = useState(defaultCamera)
  const [lessMotion, setLessMotion] = useState(reducedMotion.matches)
  const allowBrewMotion = !lessMotion || brewMotionPreview
  const [entrancePose, setEntrancePose] = useState<EntranceFrame>('idle')
  const [spatialStatus, setSpatialStatus] = useState<'loading' | 'ready' | 'fallback'>(legacyMode ? 'fallback' : 'loading')
  const spatialHost = useRef<HTMLDivElement>(null)
  const spatial = useRef<EntranceSpace | null>(null)
  const exterior = useRef<HTMLDivElement>(null)
  const thresholdLayer = useRef<HTMLDivElement>(null)
  const interior = useRef<HTMLDivElement>(null)
  const brewStill = useRef<HTMLImageElement>(null)
  const guide = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLParagraphElement>(null)
  const dialogueLayer = useRef<HTMLDivElement>(null)
  const start = useRef<HTMLButtonElement>(null)
  const timeline = useRef<ReturnType<typeof enterShop> | null>(null)
  const locked = useRef(false)
  const moveFocus = useRef(false)

  const readLayers = useCallback(() => ({
    exterior: exterior.current!,
    threshold: thresholdLayer.current!,
    interior: interior.current!,
    guide: guide.current!,
  }), [])

  const finishEntry = useCallback(() => {
    timeline.current = null
    locked.current = false
    resetTransition(readLayers())
    moveFocus.current = true
    setInteraction(interiorInteraction)
  }, [readLayers])

  useEffect(() => {
    let active = true
    for (const key of loadQueue) {
      if (key === 'brew') continue
      const report = (value: Status) => {
        if (active) setStatus(current => ({ ...current, [key]: value }))
      }
      void preload(key).then(() => report('ready'), () => report('error'))
    }
    return () => { active = false }
  }, [loadQueue])

  useEffect(() => {
    let active = true
    const image = brewStill.current!
    const report = (value: Status) => {
      if (active) setStatus(current => ({ ...current, brew: value }))
    }
    void image.decode().then(() => report('ready'), () => report('error'))
    return () => { active = false }
  }, [brewAttempt])

  useEffect(() => () => { timeline.current?.kill() }, [])
  useEffect(() => {
    const visibility = () => {
      const active = timeline.current
      if (!active || !locked.current) return
      if (document.hidden) active.pause()
      else active.resume()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useEffect(() => {
    if (legacyMode) return
    const controller = new AbortController()
    const fallback = () => {
      if (controller.signal.aborted) return
      setSpatialStatus('fallback')
      if (!locked.current) return
      timeline.current?.kill()
      finishEntry()
    }
    void import('./entrance-space.js')
      .then(({ makeEntranceSpace }) => makeEntranceSpace(spatialHost.current!, scenes.closed, fallback, controller.signal))
      .then(space => {
        if (controller.signal.aborted) { space.dispose(); return }
        spatial.current = space
        setSpatialStatus('ready')
      }, error => { console.warn('Entrance 3D fallback', error); fallback() })
    return () => { controller.abort(); spatial.current = null }
  }, [finishEntry])

  const closedReady = status.closed === 'ready'
  const framesReady = entranceFrames.every(frame => status[frame] === 'ready')
  const entranceFailed = entranceFrames.some(frame => status[frame] === 'error')
  useEffect(() => {
    if (exited || phase !== 'entrance' || !closedReady || !framesReady || lessMotion) return
    const timers = liftDelays.map((delay, index) =>
      window.setTimeout(() => setEntrancePose(entranceFrames[index + 1]), delay))
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [exited, phase, closedReady, framesReady, lessMotion, round])

  const roastDelay = roast === 'approach' ? (lessMotion ? 0 : roastTiming.approach) : roastTiming.reading
  useEffect(() => {
    if (!roast || roast === 'selection') return
    const timer = window.setTimeout(() => setInteraction(current => current.roast === roast
      ? { ...current, roast: roast === 'approach' ? 'explanation' : 'selection' } : current), roastDelay)
    return () => window.clearTimeout(timer)
  }, [roast, roastDelay])

  const finishTravel = useCallback(() => {
    if (!travel) return
    setTourStep(arrivalStep[travel.to])
    setTravel(null)
    setBrewVisible(false)
  }, [travel])

  useEffect(() => {
    if (!travel) return
    if (travel.to === 'brew') {
      const space = spatial.current
      const layer = dialogueLayer.current
      if (!allowBrewMotion || spatialStatus !== 'ready' || !space || !layer) {
        finishTravel()
        return
      }
      const animation = moveToBrew(space, layer, () => setBrewVisible(true), finishTravel)
      return () => {
        animation.kill()
        layer.style.removeProperty('opacity')
      }
    }
    const timer = window.setTimeout(finishTravel, travel.duration)
    return () => window.clearTimeout(timer)
  }, [travel, finishTravel, allowBrewMotion, spatialStatus])

  const dialogueStep = roast === 'selection' ? tourStep : roast === 'explanation' ? 'roast' : null
  useEffect(() => {
    if (dialogueStep && !travel) {
      dialog.current?.focus({ preventScroll: true })
    }
  }, [dialogueStep, travel])

  useEffect(() => {
    const handleMotion = () => setLessMotion(reducedMotion.matches)
    reducedMotion.addEventListener('change', handleMotion)
    return () => reducedMotion.removeEventListener('change', handleMotion)
  }, [])

  useEffect(() => {
    if (!moveFocus.current) return
    if (interaction.phase === 'interior') dialog.current?.focus({ preventScroll: true })
    if (interaction.phase === 'entrance') start.current?.focus({ preventScroll: true })
    moveFocus.current = false
  }, [interaction.phase, round])

  function stop() {
    timeline.current?.kill()
    timeline.current = null
    resetTransition(readLayers())
    locked.current = false
  }

  function jump(next: Scene, focus = false) {
    if (status[next] !== 'ready') return
    stop()
    moveFocus.current = focus
    spatial.current?.tick(next === 'interior' ? 1 : next === 'open' ? .32 : 0, camera.zoom, camera.focusX, camera.focusY)
    setInteraction(next === 'interior' ? interiorInteraction : { ...initialInteraction, scene: next })
    setTravel(null)
    setBrewVisible(false)
    setTourStep('roast')
    setAnswers({})
    setEntrancePose('idle')
    setRound(current => current + 1)
  }

  const readyToEnter = status.closed === 'ready' && status.open === 'ready' && status.interior === 'ready'
  const showSpace = spatialStatus === 'ready' &&
    (scene !== 'interior' && (phase === 'transition' || motionPreview) || brewVisible && travel?.to === 'brew')
  const canEnter = status.interior === 'ready' && (spatialStatus === 'ready' || (spatialStatus === 'fallback' && readyToEnter))
  const transitioning = interaction.phase === 'transition'
  const inside = interaction.phase === 'interior'
  const damaged = assetKeys.filter(key => status[key] === 'error')

  function enter() {
    if (locked.current) return
    if (!canEnter) return
    locked.current = true
    setInteraction(current => ({ ...current, phase: 'transition' }))
    function switchInterior() {
      setInteraction({ ...interiorInteraction, phase: 'transition' })
    }
    const space = spatial.current
    timeline.current = spatialStatus === 'ready' && space
      ? enterShop3D(readLayers(), camera, space, switchInterior, finishEntry)
      : enterShop(readLayers(), camera,
        () => setInteraction(current => ({ ...current, scene: 'open' })), switchInterior, finishEntry,
        status.threshold === 'ready')
  }

  function move(to: Stop) {
    if (travel || (to === 'brew' && status.brew !== 'ready')) return
    const duration = to === 'shelf' ? 180 : to === 'brew' ? 1950 : 820
    const animate = to === 'brew'
      ? allowBrewMotion && spatialStatus === 'ready'
      : !lessMotion
    if (!animate) setTourStep(arrivalStep[to])
    else setTravel({ to, duration })
  }

  function choose(step: Preference, answer: string) {
    if (step !== tourStep || travel) return
    const updated = selectAnswer(answers, step, answer)
    setAnswers(updated)
    const next = nextUnansweredStep(step, updated)
    if (next === 'shelf') move('shelf')
    else setTourStep(next)
  }

  function back() {
    if (travel) return
    const target = previousStep[tourStep]
    if (target) setTourStep(target)
    else {
      setInteraction(interiorInteraction)
      requestAnimationFrame(() => dialog.current?.focus({ preventScroll: true }))
    }
  }

  function startExploration(reset = false) {
    if (reset) setAnswers({})
    setTravel(null)
    setBrewVisible(false)
    setTourStep('roast')
    setInteraction({ ...interiorInteraction, roast: 'approach' })
  }

  function leaveGuide() {
    jump('closed')
    setExited(true)
    if (window.opener || window.history.length === 1) window.close()
  }

  const onTour = roast === 'selection'
  const brewDeparture = travel?.to === 'brew' && !brewVisible
  const currentStop = onTour ? travel?.to === 'brew' ? 'shelf' : travel?.to ?? getStop(tourStep) : undefined
  const showRoastPrompt = Boolean(roast) && tourStep === 'roast'
  const copy = scene === 'interior'
    ? showRoastPrompt ? roastIntro : roast === 'selection'
      ? isQuestion(tourStep) ? getQuestion(tourStep, answers.roast).title : stopCopy[tourStep]
      : interaction.purchase ? purchaseCopy : question
    : welcome
  const pose = scene === 'interior'
    ? onTour && tourStep === 'window' && status.smile === 'ready' ? 'smile' : 'talking'
    : lessMotion || entranceFailed ? 'greeting' : entrancePose
  const previousPose = !lessMotion && !entranceFailed && scene !== 'interior'
    ? entranceFrames[entranceFrames.indexOf(entrancePose) - 1]
    : undefined
  const canBlink = (!lessMotion || blinkPreview) && !transitioning && (scene === 'interior' || pose === 'greeting') &&
    status[scene === 'interior' ? 'talkingBlinkEyes' : 'blinkEyes'] === 'ready'
  const hideBubble = roast === 'approach' || Boolean(travel && travel.to !== 'shelf' && !brewDeparture)
  const compactBubble = scene === 'interior'
  const sentenceEnd = scene === 'interior' ? copy.match(/[^，。？！\s][嗎吧喔][。？！]$/u)?.[0] : undefined

  useLayoutEffect(() => {
    const bubble = dialog.current
    if (!bubble || hideBubble) return

    const align = () => {
      const text = document.createRange()
      text.selectNodeContents(bubble)
      const lines = new Set(Array.from(text.getClientRects())
        .filter(rect => rect.width > 0)
        .map(rect => Math.round(rect.top)))
      bubble.toggleAttribute('data-single-line', lines.size === 1)
    }

    align()
    const observer = new ResizeObserver(align)
    observer.observe(bubble)
    return () => observer.disconnect()
  }, [copy, hideBubble])

  return (
    <main className="experience" aria-label="烘貓咖啡互動導覽">
      <div className="stage" data-scene={scene} data-phase={phase} data-roast={roast} data-stop={currentStop} data-tour-step={onTour ? tourStep : undefined} data-travel={travel?.to} data-renderer={showSpace ? 'three' : 'image'} data-spatial-status={spatialStatus} data-motion-preference={lessMotion ? 'reduce' : 'full'} data-brew-motion={allowBrewMotion ? 'enabled' : 'reduced'}>
        <div className="scene-layer" ref={exterior} aria-hidden="true">
          {(['closed', 'open'] as const).map(key => status[key] === 'ready' && (
            <img key={key} className="scenery" src={scenes[key]} {...sceneSize} alt="" hidden={scene !== key} />
          ))}
        </div>
        <div className="scene-layer threshold" ref={thresholdLayer} aria-hidden="true">
          {status.threshold === 'ready' && <img className="scenery" src={threshold} {...sceneSize} alt="" />}
        </div>
        <div className="scene-layer" ref={interior} aria-hidden="true" hidden={scene !== 'interior'}>
          {status.interior === 'ready' && <>
            <img className="scenery" src={scenes.interior} {...sceneSize} alt="" />
            <img className="scenery roast-shelf" src={scenes.interior} {...sceneSize} alt="" />
            <img className="scenery tour-view window-view" src={urls.windowTasting} {...sceneSize} alt=""
              hidden={currentStop !== 'window' || status.windowTasting !== 'ready'} />
          </>}
        </div>
        <div className="scene-layer brew-background" aria-hidden="true"
          data-visible={status.brew === 'ready' && (currentStop === 'brew' || (brewVisible && travel?.to === 'brew'))}>
          <img ref={brewStill} className="scenery" src={brewAttempt ? `${brew}?retry=${brewAttempt}` : brew}
            width={941} height={1673} alt="" />
        </div>
        <div className="space-3d" ref={spatialHost} aria-hidden="true" data-visible={showSpace} />
        {!showSpace && status[scene] !== 'ready' && <p className="scene-message" role="status">
          {status[scene] === 'error' ? '場景載入失敗，請重新載入素材。' : '咖啡店準備中…'}
        </p>}
        <div className="guide" ref={guide} data-pose={pose} hidden={exited}>
          {!exited && status[pose] === 'ready' && <GuideCat pose={pose} previousPose={previousPose} canBlink={canBlink} />}
          <div className="conversation" ref={dialogueLayer} inert={brewDeparture}>
            <p className="bubble" ref={dialog} tabIndex={-1} hidden={hideBubble} data-compact={compactBubble || undefined}
              data-grow-up={showRoastPrompt || undefined}>
              {sentenceEnd ? <>{copy.slice(0, -sentenceEnd.length)}<span className="bubble-ending">{sentenceEnd}</span></> : copy}
            </p>
            {onTour ? <TourPanel step={tourStep} answers={answers} travel={brewDeparture ? null : travel} choose={choose}
              goBack={back} move={move} brewStatus={status.brew} restart={() => startExploration(true)} leave={leaveGuide} />
            : roast ? null
            : interaction.purchase ? <div className="choices" aria-label="購買指引操作">
              <button className="choice" type="button" onClick={leaveGuide}>離開導覽</button>
            </div>
            : scene === 'interior' ? <div className="choices" aria-label="咖啡豆選項">
              <button className="choice" type="button" disabled={transitioning}
                onClick={() => {
                  setInteraction({ ...interiorInteraction, purchase: true })
                  requestAnimationFrame(() => dialog.current?.focus({ preventScroll: true }))
                }}>
                <span>我已經有想購買的<span className="choice-word">咖啡豆</span></span>
              </button>
              <button className="choice" type="button" disabled={transitioning}
                onClick={() => startExploration()}>
                <span>想探索適合自己的<span className="choice-word">咖啡豆</span></span>
              </button>
            </div> : <>
              <button type="button" className="enter" ref={start} onClick={enter}
                disabled={transitioning || !canEnter}
              >{lessMotion || motionPreview ? '播放開門動畫' : '走進咖啡店'}</button>
              {lessMotion && !transitioning && status.interior === 'ready' &&
                <button type="button" className="choice skip-motion" onClick={() => jump('interior', true)}>
                  直接進店
                </button>}
              {spatialStatus === 'fallback' && !legacyMode && !transitioning &&
                <p className="visually-hidden" role="status">3D 場景未能啟動，目前使用原圖過場。</p>}
            </>}
          </div>
        </div>
        {exited && <section className="exit-screen" aria-label="導覽已結束">
          <div>
            <h1>已離開導覽</h1>
            <button type="button" autoFocus onClick={() => { setExited(false); jump('closed', true) }}>返回入口</button>
          </div>
        </section>}
        {!transitioning && !inside && !lessMotion && damaged.includes('open') && status.interior === 'ready' &&
          <button key="direct-entry" className="utility" type="button" onClick={() => jump('interior', true)}>直接進店</button>}
        {inside && !roast && !interaction.purchase &&
          <button key="replay" className="utility" type="button" onClick={() => jump('closed', true)}>重新播放</button>}
        {damaged.length > 0 && <div className="notice" role="status">
          <span>部分素材載入失敗</span>
          <button type="button" disabled={assetKeys.some(key => status[key] === 'loading')} onClick={() => {
            setStatus(current => {
              const next = { ...current }
              damaged.forEach(key => { next[key] = 'loading' })
              return next
            })
            setLoadQueue(damaged)
            if (damaged.includes('brew')) setBrewAttempt(attempt => attempt + 1)
          }}>重新載入素材</button>
        </div>}
      </div>
      {showDev && <details className="dev">
        <summary>開發者測試</summary>
        <div className="dev-body">
          <button type="button" disabled={!closedReady || !canEnter} onClick={() => {
            jump('closed')
            enter()
          }}>重新播放入口動畫</button>
          <button type="button" disabled={status.open !== 'ready'} onClick={() => jump('open')}>直接切換至開門狀態</button>
          <button type="button" disabled={status.interior !== 'ready'} onClick={() => jump('interior')}>直接切換至室內場景</button>
          {([
            ['speed', '動畫速度', 0.25, 2, 0.05],
            ['zoom', '鏡頭推進倍率', 1.2, 5, 0.05],
            ['focusX', '鏡頭焦點 X（%）', 25, 85, 0.5],
            ['focusY', '鏡頭焦點 Y（%）', 25, 85, 0.5],
          ] as const).map(([key, label, min, max, step]) => <label key={key}>
            {label} <output>{camera[key]}</output>
            <input type="range" min={min} max={max} step={step} value={camera[key]}
              onChange={event => setCamera(current => ({ ...current, [key]: Number(event.target.value) }))} />
          </label>)}
          <p>互動狀態 {interaction.phase} / {scene}</p>
          <ul>
            {assetKeys.map(key => <li key={key}>{key} {status[key]}</li>)}
            <li>入口繪製：{showSpace ? 'Three.js' : '原圖備援'}</li>
          </ul>
        </div>
      </details>}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
