import Hangul from 'hangul-js'
import { useEffect, useRef, useState } from 'react'
import { KEYMAP, ROWS, SHIFTABLE } from '../ime'

function loadMode(): 'ko' | 'en' {
  try {
    return (localStorage.getItem('imeMode') as 'ko' | 'en') ?? 'ko'
  } catch {
    return 'ko'
  }
}

interface Props {
  value: string
  onChange: (v: string) => void
  onEnter?: () => void
  placeholder?: string
  showKeyboard?: boolean
  autoFocus?: boolean
}

/**
 * Text input that types Hangul from a normal keyboard using the standard Korean 2-set layout,
 * with no OS setup. If the Windows Korean IME (or a phone keyboard) is active, native input also works.
 * Toggle Korean/English with the 한/A button, Shift+Space or Right Alt.
 */
export function KoreanInput({ value, onChange, onEnter, placeholder, showKeyboard = true, autoFocus }: Props) {
  const [mode, setMode] = useState<'ko' | 'en'>(loadMode)
  const [shift, setShift] = useState(false)
  const [lastKey, setLastKey] = useState('')
  const [kbOpen, setKbOpen] = useState(showKeyboard)
  const ref = useRef<HTMLInputElement>(null)
  const tokens = useRef<string[]>(Hangul.disassemble(value))

  useEffect(() => {
    if (Hangul.assemble(tokens.current) !== value) tokens.current = Hangul.disassemble(value)
  }, [value])

  useEffect(() => {
    try {
      localStorage.setItem('imeMode', mode)
    } catch {
      /* ignore */
    }
  }, [mode])

  const push = (t: string) => {
    tokens.current = [...tokens.current, t]
    onChange(Hangul.assemble(tokens.current))
  }
  const pop = () => {
    tokens.current = tokens.current.slice(0, -1)
    onChange(Hangul.assemble(tokens.current))
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.key === 'Process') return // OS IME is handling it
    if ((e.key === ' ' && e.shiftKey) || e.code === 'AltRight' || e.key === 'HangulMode') {
      e.preventDefault()
      setMode((m) => (m === 'ko' ? 'en' : 'ko'))
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      onEnter?.()
      return
    }
    if (mode !== 'ko' || e.ctrlKey || e.metaKey || e.altKey) return
    const el = ref.current
    if (el && el.selectionStart !== el.selectionEnd) {
      // text selected: let the browser delete it; for a typed key, remove the selection first
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key.length !== 1) return
      const v = el.value.slice(0, el.selectionStart ?? 0) + el.value.slice(el.selectionEnd ?? 0)
      tokens.current = Hangul.disassemble(v)
    } else if (el && el.selectionStart !== el.value.length) {
      // cursor in the middle: keep it simple, type at the end
      el.setSelectionRange(el.value.length, el.value.length)
    }
    if (e.key === 'Backspace') {
      e.preventDefault()
      pop()
      return
    }
    const k = e.key.length === 1 ? e.key : ''
    if (!k) return
    const lower = k.toLowerCase()
    const j = KEYMAP[e.shiftKey && SHIFTABLE.has(lower) ? lower.toUpperCase() : lower]
    e.preventDefault()
    setLastKey(lower)
    push(j ?? k)
  }

  const clickKey = (k: string) => {
    const j = KEYMAP[shift && SHIFTABLE.has(k) ? k.toUpperCase() : k]
    if (j) push(j)
    setShift(false)
    setLastKey(k)
    ref.current?.focus()
  }

  return (
    <div className="ko-input">
      <div className="ko-input-row">
        <input
          ref={ref}
          lang="ko"
          className="input"
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            tokens.current = Hangul.disassemble(e.target.value)
            onChange(e.target.value)
          }}
        />
        <button type="button" className={`btn small ${mode === 'ko' ? 'primary' : ''}`} title="Shift+Space" onClick={() => setMode(mode === 'ko' ? 'en' : 'ko')}>
          {mode === 'ko' ? '한' : 'A'}
        </button>
        <button type="button" className="btn small ghost" title="On-screen keyboard" onClick={() => setKbOpen(!kbOpen)}>
          ⌨
        </button>
      </div>
      {kbOpen && (
        <div className="osk" aria-label="Korean keyboard layout">
          {ROWS.map((row, ri) => (
            <div className="osk-row" key={ri}>
              {ri === 2 && (
                <button type="button" className={`osk-key wide ${shift ? 'on' : ''}`} onClick={() => setShift(!shift)}>
                  ⇧
                </button>
              )}
              {[...row].map((k) => {
                const j = KEYMAP[shift && SHIFTABLE.has(k) ? k.toUpperCase() : k]
                return (
                  <button type="button" key={k} className={`osk-key ${lastKey === k ? 'hit' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => clickKey(k)}>
                    <span className="osk-ko">{j}</span>
                    <span className="osk-en">{k}</span>
                  </button>
                )
              })}
              {ri === 2 && (
                <button type="button" className="osk-key wide" onMouseDown={(e) => e.preventDefault()} onClick={() => pop()}>
                  ⌫
                </button>
              )}
            </div>
          ))}
          <div className="osk-row">
            <button type="button" className="osk-key space" onMouseDown={(e) => e.preventDefault()} onClick={() => push(' ')}>
              space
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
