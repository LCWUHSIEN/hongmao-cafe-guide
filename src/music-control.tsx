import { useState } from 'react'
import type { RefObject } from 'react'
import backgroundMusic from '../assets/audio/Afternoon_Pour_Over.m4a?url'

export function MusicControl({ audio, toggle }: {
  audio: RefObject<HTMLAudioElement | null>
  toggle: () => void
}) {
  const [playing, setPlaying] = useState(false)

  return <>
    <audio ref={audio} src={backgroundMusic} loop preload="none"
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onError={() => setPlaying(false)} />
    <button type="button" className="utility music-toggle" aria-label="背景音樂" aria-pressed={playing} onClick={toggle}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9v6h4l5 4V5L7 9H3Z" />
        {playing ? <path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" /> : <path d="m16 9 5 6m0-6-5 6" />}
      </svg>
      <span aria-hidden="true">{playing ? '音樂開啟' : '已靜音'}</span>
    </button>
  </>
}
