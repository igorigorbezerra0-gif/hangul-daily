import { useEffect, useRef, useState } from 'react'
import { speakWait, stopSpeech } from './audio'

export function usePassageAudio() {
  const run = useRef(0)
  const [line, setLine] = useState(-1)

  function stop() {
    run.current++
    stopSpeech()
    setLine(-1)
  }

  useEffect(() => () => {
    run.current++
    stopSpeech()
  }, [])

  async function play(lines: readonly string[], rate?: number) {
    const id = ++run.current
    for (let i = 0; i < lines.length; i++) {
      if (id !== run.current) return
      setLine(i)
      await speakWait(lines[i], { rate })
    }
    if (id === run.current) setLine(-1)
  }

  return { line, play, stop }
}
