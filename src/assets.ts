import closed from '../assets/scenes/entrance-closed.png'
import open from '../assets/scenes/entrance-open.png.png'
import threshold from '../assets/scenes/entrance-interior.png'
import interior from '../assets/scenes/shop-interior-settled.png'
import windowTasting from '../assets/scenes/shop-window-tasting.png'
import greeting from '../assets/character/crayon-cat/greeting-registered.png'
import idle from '../assets/character/crayon-cat/idle.png'
import pawLow from '../assets/character/crayon-cat/lowering-before-idle.png'
import pawLower from '../assets/character/crayon-cat/lowering-end.png'
import pawMiddle from '../assets/character/crayon-cat/lowering-between.png'
import pawHigher from '../assets/character/crayon-cat/lowering-start.png'
import pawHigh from '../assets/character/crayon-cat/lowering-before-start.png'
import lift01 from '../assets/character/crayon-cat/lifting/01.webp'
import lift02 from '../assets/character/crayon-cat/lifting/02.webp'
import lift03 from '../assets/character/crayon-cat/lifting/03.webp'
import lift04 from '../assets/character/crayon-cat/lifting/04.webp'
import lift05 from '../assets/character/crayon-cat/lifting/05.webp'
import lift06 from '../assets/character/crayon-cat/lifting/06.webp'
import lift07 from '../assets/character/crayon-cat/lifting/07.webp'
import lift08 from '../assets/character/crayon-cat/lifting/08.webp'
import lift09 from '../assets/character/crayon-cat/lifting/09.webp'
import lift10 from '../assets/character/crayon-cat/lifting/10.webp'
import lift11 from '../assets/character/crayon-cat/lifting/11.webp'
import lift12 from '../assets/character/crayon-cat/lifting/12.webp'
import talking from '../assets/character/crayon-cat/talking.png'
import smile from '../assets/character/crayon-cat/recommendation-smile.png'
import blinkEyes from '../assets/character/crayon-cat/blink-eyes.png'
import talkingBlinkEyes from '../assets/character/crayon-cat/talking-blink-eyes.png'

export const sceneSize = { width: 941, height: 1672 }
export const scenes = { closed, open, interior }
export { threshold }
export type Scene = keyof typeof scenes

// Coordinates are in source pixels. Height measures the visible silhouette.
// X anchors the feet, keeping variations in transparent padding out of the layout.
export const sprite = { url: greeting, width: 1024, height: 1536, footX: 550, footY: 1290, bodyHeight: 1207 }

// Keep the original poses and add two motion-interpolated frames between each pair.
export const entranceFrames = [
  'idle', 'lift01', 'lift02', 'pawLow',
  'lift03', 'lift04', 'pawLower', 'lift05', 'lift06', 'pawMiddle',
  'lift07', 'lift08', 'pawHigher', 'lift09', 'lift10', 'pawHigh',
  'lift11', 'lift12', 'greeting',
] as const
export type EntranceFrame = typeof entranceFrames[number]
export const urls = {
  ...scenes, windowTasting, threshold, greeting, idle, pawLow, pawLower, pawMiddle, pawHigher, pawHigh,
  lift01, lift02, lift03, lift04, lift05, lift06, lift07, lift08, lift09, lift10, lift11, lift12,
  talking, smile, blinkEyes, talkingBlinkEyes,
}
export type Asset = keyof typeof urls
export type Status = 'loading' | 'ready' | 'error'
export const assetKeys = Object.keys(urls) as Asset[]
export const initialStatus = Object.fromEntries(assetKeys.map(key => [key, 'loading'])) as Record<Asset, Status>

export async function preload(key: Asset) {
  const image = new Image()
  image.src = urls[key]
  await image.decode()
}
