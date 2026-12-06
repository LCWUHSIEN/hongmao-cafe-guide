import gsap from 'gsap'
import type { EntranceSpace } from './entrance-space.js'

export function moveToBrew(
  space: EntranceSpace,
  dialogue: HTMLElement,
  reveal: () => void,
  done: () => void,
) {
  const motion = { progress: 0 }
  space.tickBrew(0)
  return gsap.timeline()
    .to(dialogue, { opacity: 0, duration: .2 })
    .call(reveal)
    .to(dialogue, { opacity: 1, duration: .12 })
    .to(motion, {
      progress: 1, duration: 1.7, ease: 'power2.inOut',
      onUpdate: () => space.tickBrew(motion.progress),
    }, .25)
    .call(done, [], '+=0.09')
}

export const timing = {
  fadeOut: 0.3, door: 1, push: 1.5, settle: 0.4, fadeIn: 0.3,
  doorReveal: 0.28, thresholdLead: 0.24, roomBlend: 0.18, cameraHold: 0.1,
}

export const defaultCamera = { speed: 1, zoom: 3.45, focusX: 72.5, focusY: 55 }
export type Camera = typeof defaultCamera
type Layers = { exterior: HTMLElement; threshold: HTMLElement; interior: HTMLElement; guide: HTMLElement }

export function enterShop(
  layers: Layers,
  camera: Camera,
  showOpen: () => void,
  showInterior: () => void,
  done: () => void,
  thresholdReady: boolean,
) {
  const origin = `${camera.focusX}% ${camera.focusY}%`
  const panX = panToCenter(camera.focusX, camera.zoom)
  const panY = panToCenter(camera.focusY, camera.zoom)
  const pushStart = timing.fadeOut + timing.door
  const pushEnd = pushStart + timing.push
  const roomReveal = pushEnd + timing.settle - timing.roomBlend
  const timeline = gsap.timeline({ paused: true, onComplete: done })
  timeline
    .set(layers.exterior, { transformOrigin: origin })
    .to(layers.guide, { autoAlpha: 0, duration: timing.fadeOut, ease: 'power1.out' })
    .call(showOpen, [], timing.fadeOut + timing.door * timing.doorReveal)
    .to(layers.exterior, {
      scale: camera.zoom,
      xPercent: panX,
      yPercent: panY,
      duration: timing.push,
      ease: 'power2.in',
    }, pushStart)
  if (thresholdReady) {
    const thresholdStart = pushEnd - timing.thresholdLead
    timeline
      .set(layers.threshold, { scale: 1.26, transformOrigin: '46% 54%' }, thresholdStart)
      .to(layers.threshold, { autoAlpha: 1, duration: timing.thresholdLead }, thresholdStart)
      .to(layers.threshold, {
        scale: 1.96, duration: roomReveal - thresholdStart, ease: 'power1.out',
      }, thresholdStart)
      .set(layers.interior, { opacity: 0 }, roomReveal)
      .call(showInterior, [], roomReveal)
      .to(layers.interior, { opacity: 1, duration: timing.roomBlend }, roomReveal)
  } else {
    timeline.call(showInterior, [], pushEnd + timing.settle)
  }
  timeline
    .to(layers.guide, { autoAlpha: 1, duration: timing.fadeIn, ease: 'power1.out' })
  return timeline.timeScale(camera.speed).play()
}

export function enterShop3D(
  layers: Layers, camera: Camera, space: EntranceSpace, showInterior: () => void, done: () => void,
) {
  const state = { value: 0 }
  const render = () => space.tick(state.value, camera.zoom, camera.focusX, camera.focusY)
  render()
  return gsap.timeline({ onComplete: done })
    .timeScale(camera.speed)
    .to(layers.guide, { autoAlpha: 0, duration: timing.fadeOut, ease: 'power1.out' })
    .to(state, { value: .34, duration: timing.door, ease: 'none', onUpdate: render })
    .to(state, { value: 1, duration: timing.push + timing.settle - timing.cameraHold, ease: 'none', onUpdate: render })
    .call(showInterior, [], `+=${timing.cameraHold}`)
    .to(layers.guide, { autoAlpha: 1, duration: timing.fadeIn, ease: 'power1.out' })
}

function panToCenter(focus: number, scale: number) {
  const expansion = scale - 1
  return gsap.utils.clamp(-(100 - focus) * expansion, focus * expansion, 50 - focus)
}

export function resetTransition(layers: Layers) {
  gsap.set([layers.exterior, layers.threshold, layers.interior, layers.guide], { clearProps: 'all' })
}
