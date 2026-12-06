import closed from '../assets/scenes/entrance-closed.png'
import open from '../assets/scenes/entrance-open.png.png'
import threshold from '../assets/scenes/entrance-interior.png'
import interior from '../assets/scenes/shop-interior-settled.png'
import brew from '../assets/scenes/shop-brew-settled.png'
import windowTasting from '../assets/scenes/shop-window-tasting.png'
import greeting from '../assets/character/crayon-cat/greeting-registered.png'
import idle from '../assets/character/crayon-cat/idle.png'
import pawLow from '../assets/character/crayon-cat/lowering-before-idle.png'
import pawLower from '../assets/character/crayon-cat/lowering-end.png'
import pawMiddle from '../assets/character/crayon-cat/lowering-between.png'
import pawHigher from '../assets/character/crayon-cat/lowering-start.png'
import pawHigh from '../assets/character/crayon-cat/lowering-before-start.png'
import talking from '../assets/character/crayon-cat/talking.png'
import smile from '../assets/character/crayon-cat/recommendation-smile.png'
import blinkEyes from '../assets/character/crayon-cat/blink-eyes.png'
import talkingBlinkEyes from '../assets/character/crayon-cat/talking-blink-eyes.png'

export const sceneSize = { width: 941, height: 1672 }
export const scenes = { closed, open, interior }
export { brew, threshold }
export type Scene = keyof typeof scenes

// Coordinates are in source pixels. Height measures the visible silhouette.
// X anchors the feet, keeping variations in transparent padding out of the layout.
export const sprite = { url: greeting, width: 1024, height: 1536, footX: 550, footY: 1290, bodyHeight: 1207 }

export const entranceFrames = ['idle', 'pawLow', 'pawLower', 'pawMiddle', 'pawHigher', 'pawHigh', 'greeting'] as const
export type EntranceFrame = typeof entranceFrames[number]
export const urls = { ...scenes, brew, windowTasting, threshold, greeting, idle, pawLow, pawLower, pawMiddle, pawHigher, pawHigh, talking, smile, blinkEyes, talkingBlinkEyes }
export type Asset = keyof typeof urls
export type Status = 'loading' | 'ready' | 'error'
export const assetKeys = Object.keys(urls) as Asset[]
export const initialStatus = Object.fromEntries(assetKeys.map(key => [key, 'loading'])) as Record<Asset, Status>

export async function preload(key: Asset) {
  const image = new Image()
  image.src = urls[key]
  await image.decode()
}
