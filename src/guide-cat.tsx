import { useEffect, useState } from 'react'
import { sprite, urls } from './assets'
import type { EntranceFrame } from './assets'

export function GuideCat({ pose, previousPose, canBlink }: {
  pose: EntranceFrame | 'talking' | 'smile'
  previousPose?: EntranceFrame
  canBlink: boolean
}) {
  const [blinking, setBlinking] = useState(false)

  useEffect(() => {
    setBlinking(false)
    if (!canBlink) return

    let timer: number
    const schedule = () => {
      timer = window.setTimeout(() => {
        setBlinking(true)
        timer = window.setTimeout(() => {
          setBlinking(false)
          schedule()
        }, 145)
      }, 2900 + Math.random() * 2900)
    }
    const updateVisibility = () => {
      window.clearTimeout(timer)
      setBlinking(false)
      if (!document.hidden) schedule()
    }
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', updateVisibility)
    }
  }, [canBlink])

  const interiorPose = pose === 'talking' || pose === 'smile'
  const entrancePlacement = interiorPose ? undefined : {
    width: `${sprite.width / sprite.bodyHeight * 100}%`,
    left: `${-sprite.footX / sprite.bodyHeight * 100}%`,
    bottom: `${(sprite.footY - sprite.height) / sprite.bodyHeight * 100}%`,
  }
  const eyeImage = interiorPose ? urls.talkingBlinkEyes : urls.blinkEyes
  return <div className="cat" aria-hidden="true">
    {previousPose && <img key={`outgoing-${previousPose}`} className="cat-lift-out"
      src={urls[previousPose]} width={sprite.width} height={sprite.height} alt="" style={entrancePlacement} />}
    <img key={pose} className={previousPose ? 'cat-lift-in' : undefined} src={urls[pose]} width={sprite.width} height={sprite.height} alt="" style={entrancePlacement} />
    <div className="cat-eyes" hidden={!canBlink || !blinking}
      style={{ ...entrancePlacement, backgroundImage: canBlink ? `url(${eyeImage})` : undefined }} />
  </div>
}
