import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { assetKeys, entranceFrames, initialStatus, preload, scenes, sceneSize, threshold, urls } from './assets'
import type { Asset, EntranceFrame, Scene, Status } from './assets'
import { defaultCamera, enterShop, enterShop3D, resetTransition } from './transition'
import type { EntranceSpace } from './entrance-space.js'
import { roastIntro, roastTiming } from './roast'
import { isQuestion, TourPanel } from './tour-panel'
import { getBodyFeedback, getQuestion, nextStep, pickFeaturedBean, previousStep, selectAnswer, stopCopy } from './coffee-tour'
import type { Answers, BeanRecommendation, Preference, TourStep } from './coffee-tour'
import { GuideCat } from './guide-cat'
import { MusicControl } from './music-control'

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
const blinkPreview = params.get('blink') === '1'
const showDev = import.meta.env.DEV && new URLSearchParams(window.location.search).has('dev')
const liftStartDelay = 350
const liftDuration = 420

function App() {
  const [status, setStatus] = useState(initialStatus)
  const [loadQueue, setLoadQueue] = useState<Asset[]>(assetKeys)
  const [interaction, setInteraction] = useState(initialInteraction)
  const { scene, phase, roast } = interaction
  const [exited, setExited] = useState(false)
  const [tourStep, setTourStep] = useState<TourStep>('roast')
  const [answers, setAnswers] = useState<Answers>({})
  const [featuredBean, setFeaturedBean] = useState<BeanRecommendation>()
  const [headingToSeat, setHeadingToSeat] = useState(false)
  const [round, setRound] = useState(0)
  const [camera, setCamera] = useState(defaultCamera)
  const [lessMotion, setLessMotion] = useState(reducedMotion.matches)
  const [entrancePose, setEntrancePose] = useState<EntranceFrame>('idle')
  const [spatialStatus, setSpatialStatus] = useState<'loading' | 'ready' | 'fallback'>(legacyMode ? 'fallback' : 'loading')
  const spatialHost = useRef<HTMLDivElement>(null)
  const spatial = useRef<EntranceSpace | null>(null)
  const exterior = useRef<HTMLDivElement>(null)
  const thresholdLayer = useRef<HTMLDivElement>(null)
  const interior = useRef<HTMLDivElement>(null)
  const music = useRef<HTMLAudioElement>(null)
  const musicPreference = useRef<boolean | null>(null)
  const guide = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLParagraphElement>(null)
  const start = useRef<HTMLButtonElement>(null)
  const timeline = useRef<ReturnType<typeof enterShop> | null>(null)
  const locked = useRef(false)
  const moveFocus = useRef(false)
  const touchPress = useRef<{ button: HTMLButtonElement; pointerId: number } | null>(null)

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
      const report = (value: Status) => {
        if (active) setStatus(current => ({ ...current, [key]: value }))
      }
      void preload(key).then(() => report('ready'), () => report('error'))
    }
    return () => { active = false }
  }, [loadQueue])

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
    const interval = liftDuration / (entranceFrames.length - 1)
    const timers = entranceFrames.slice(1).map((frame, index) =>
      window.setTimeout(() => setEntrancePose(frame), liftStartDelay + (index + 1) * interval))
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [exited, phase, closedReady, framesReady, lessMotion, round])

  const roastDelay = roast === 'approach' ? (lessMotion ? 0 : roastTiming.approach) : roastTiming.reading
  useEffect(() => {
    if (!roast || roast === 'selection') return
    const timer = window.setTimeout(() => setInteraction(current => current.roast === roast
      ? { ...current, roast: roast === 'approach' ? 'explanation' : 'selection' } : current), roastDelay)
    return () => window.clearTimeout(timer)
  }, [roast, roastDelay])

  useEffect(() => {
    if (!headingToSeat) return
    const timer = window.setTimeout(() => {
      setTourStep('seat')
      setHeadingToSeat(false)
    }, lessMotion ? 320 : 580)
    return () => window.clearTimeout(timer)
  }, [headingToSeat, lessMotion])

  const dialogueStep = roast === 'selection' ? tourStep : roast === 'explanation' ? 'roast' : null
  useEffect(() => {
    if (dialogueStep && !headingToSeat) {
      dialog.current?.focus({ preventScroll: true })
    }
  }, [dialogueStep, headingToSeat])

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
    setHeadingToSeat(false)
    setTourStep('roast')
    setAnswers({})
    setEntrancePose('idle')
    setRound(current => current + 1)
  }

  const readyToEnter = status.closed === 'ready' && status.open === 'ready' && status.interior === 'ready'
  const showSpace = spatialStatus === 'ready' &&
    scene !== 'interior' && (phase === 'transition' || motionPreview)
  const canEnter = status.interior === 'ready' && (spatialStatus === 'ready' || (spatialStatus === 'fallback' && readyToEnter))
  const transitioning = interaction.phase === 'transition'
  const inside = interaction.phase === 'interior'
  const damaged = assetKeys.filter(key => status[key] === 'error')

  function enter() {
    if (locked.current) return
    if (!canEnter) return
    startMusicOnEntry()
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

  function startMusicOnEntry() {
    if (musicPreference.current !== false) void music.current?.play().catch(() => {})
  }

  function toggleMusic() {
    const audio = music.current!
    musicPreference.current = audio.paused
    if (audio.paused) void audio.play().catch(() => {})
    else audio.pause()
  }

  function choose(step: Preference, answer: string) {
    if (step !== tourStep || headingToSeat) return
    setAnswers(current => selectAnswer(current, step, answer))
    const next = nextStep[step]
    if (next === 'seat') setHeadingToSeat(true)
    else setTourStep(next)
  }

  function showRecommendation() {
    if (tourStep !== 'seat') return
    setFeaturedBean(pickFeaturedBean(answers))
    setTourStep('result')
  }

  function back() {
    if (headingToSeat) return
    const target = previousStep[tourStep]
    if (target) setTourStep(target)
    else {
      setInteraction(interiorInteraction)
      requestAnimationFrame(() => dialog.current?.focus({ preventScroll: true }))
    }
  }

  function startExploration(reset = false) {
    if (reset) setAnswers({})
    setHeadingToSeat(false)
    setTourStep('roast')
    setInteraction({ ...interiorInteraction, roast: 'approach' })
  }

  function leaveGuide() {
    music.current?.pause()

    const opener = window.opener as Window | null
    const hasOpener = Boolean(opener && !opener.closed)
    if (!hasOpener && window.history.length > 1) {
      window.history.back()
      return
    }

    window.close()
    // Browsers can block closing tabs opened directly by the user.
    window.setTimeout(() => {
      if (window.closed) return
      if (!hasOpener && document.referrer) {
        const previous = new URL(document.referrer)
        const isWebPage = previous.protocol === 'https:' || previous.protocol === 'http:'
        const isGuide = previous.origin === window.location.origin && previous.pathname === window.location.pathname
        if (isWebPage && !isGuide) {
          window.location.replace(previous.href)
          return
        }
      }
      jump('closed')
      setExited(true)
    }, 250)
  }

  const onTour = roast === 'selection'
  const atWindow = onTour && (headingToSeat || tourStep === 'seat' || tourStep === 'result')
  const showRoastPrompt = Boolean(roast) && tourStep === 'roast'
  const copy = scene === 'interior'
    ? showRoastPrompt ? roastIntro : roast === 'selection'
      ? tourStep === 'seat' ? getBodyFeedback(answers.body)
        : isQuestion(tourStep) ? getQuestion(tourStep, answers.roast).title
        : tourStep === 'result' && featuredBean ? '依你選的焙度，烘貓挑了一款給你試試。' : stopCopy[tourStep]
      : interaction.purchase ? purchaseCopy : question
    : welcome
  const pose = scene === 'interior'
    ? onTour && tourStep === 'result' && status.smile === 'ready' ? 'smile' : 'talking'
    : lessMotion || entranceFailed ? 'greeting' : entrancePose
  const canBlink = (!lessMotion || blinkPreview) && !transitioning && (scene === 'interior' || pose === 'greeting') &&
    status[scene === 'interior' ? 'talkingBlinkEyes' : 'blinkEyes'] === 'ready'
  const hideBubble = roast === 'approach' || headingToSeat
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

  function showTouchPress(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch' || !event.isPrimary || !(event.target instanceof Element)) return
    const button = event.target.closest('button:enabled')
    if (!(button instanceof HTMLButtonElement)) return
    touchPress.current = { button, pointerId: event.pointerId }
    button.setAttribute('data-pressing', '')
  }

  function clearTouchPress(event: PointerEvent<HTMLElement>) {
    const press = touchPress.current
    if (!press || press.pointerId !== event.pointerId) return
    press.button.removeAttribute('data-pressing')
    touchPress.current = null
  }

  return (
    <main className="experience" aria-label="烘貓咖啡互動導覽"
      onPointerDownCapture={showTouchPress} onPointerUpCapture={clearTouchPress}
      onPointerCancelCapture={clearTouchPress} onLostPointerCapture={clearTouchPress}>
      <div className="stage" data-scene={scene} data-phase={phase} data-roast={roast} data-tour-step={onTour ? tourStep : undefined} data-renderer={showSpace ? 'three' : 'image'} data-spatial-status={spatialStatus} data-motion-preference={lessMotion ? 'reduce' : 'full'}>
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
              hidden={!atWindow || status.windowTasting !== 'ready'} />
          </>}
        </div>
        <div className="space-3d" ref={spatialHost} aria-hidden="true" data-visible={showSpace} />
        {!showSpace && status[scene] !== 'ready' && <p className="scene-message" role="status">
          {status[scene] === 'error' ? '場景載入失敗，請重新載入素材。' : '咖啡店準備中…'}
        </p>}
        <div className="guide" ref={guide} data-pose={pose} hidden={exited}>
          {!exited && status[pose] === 'ready' && <GuideCat pose={pose} canBlink={canBlink} />}
          <div className="conversation">
            <p className="bubble" ref={dialog} tabIndex={-1} hidden={hideBubble} data-compact={compactBubble || undefined}
              data-grow-up={showRoastPrompt || undefined}>
              {sentenceEnd ? <>{copy.slice(0, -sentenceEnd.length)}<span className="bubble-ending">{sentenceEnd}</span></> : copy}
            </p>
            {onTour ? <TourPanel step={tourStep} answers={answers} headingToSeat={headingToSeat} choose={choose}
              goBack={back}
              showRecommendation={showRecommendation} featuredBean={featuredBean}
              restart={() => startExploration(true)} leave={leaveGuide} closeAfterPurchase={() => {
                music.current?.pause()
                window.close()
              }} />
            : roast ? null
            : interaction.purchase ? <div className="choices" aria-label="購買指引操作">
              <button className="choice" type="button" onClick={leaveGuide}>離開導覽</button>
            </div>
            : scene === 'interior' ? <div className="choices bean-choices" role="group" aria-label="咖啡豆選項">
              <button className="choice" type="button" disabled={transitioning}
                onClick={() => startExploration()}>
                <span>想探索適合自己的<span className="choice-word">咖啡豆</span></span>
              </button>
              <button className="choice" type="button" disabled={transitioning}
                onClick={() => {
                  setInteraction({ ...interiorInteraction, purchase: true })
                  requestAnimationFrame(() => dialog.current?.focus({ preventScroll: true }))
                }}>
                <span>我已經有想購買的<span className="choice-word">咖啡豆</span></span>
              </button>
            </div> : <>
              <button type="button" className="enter" ref={start} onClick={enter}
                disabled={transitioning || !canEnter}
              >{lessMotion || motionPreview ? '播放開門動畫' : '走進咖啡店'}</button>
              {lessMotion && !transitioning && status.interior === 'ready' &&
                <button type="button" className="choice skip-motion" onClick={() => { startMusicOnEntry(); jump('interior', true) }}>
                  跳過動畫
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
        <div className="stage-controls">
          {!exited && <>
            {(transitioning || (!inside && damaged.includes('open') && status.interior === 'ready')) &&
              <button key="skip" className="utility" type="button" onClick={() => { startMusicOnEntry(); jump('interior', true) }}>跳過動畫</button>}
            {inside && !roast && !interaction.purchase &&
              <button key="replay" className="utility" type="button" onClick={() => jump('closed', true)}>重新播放</button>}
          </>}
          <MusicControl audio={music} toggle={toggleMusic} />
        </div>
        {damaged.length > 0 && <div className="notice" role="status">
          <span>部分素材載入失敗</span>
          <button type="button" disabled={assetKeys.some(key => status[key] === 'loading')} onClick={() => {
            setStatus(current => {
              const next = { ...current }
              damaged.forEach(key => { next[key] = 'loading' })
              return next
            })
            setLoadQueue(damaged)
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
