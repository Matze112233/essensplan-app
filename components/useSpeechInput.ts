'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

// Minimale Typen für die Web Speech API (nicht in allen TS-DOM-Versionen enthalten)
interface SpeechResult {
  isFinal: boolean
  0: { transcript: string }
}
interface SpeechEvent {
  resultIndex: number
  results: ArrayLike<SpeechResult>
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SpeechEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionCtor = new () => Recognition

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': 'Mikrofon-Zugriff wurde nicht erlaubt.',
  'service-not-allowed': 'Spracheingabe ist hier nicht erlaubt.',
  'no-speech': 'Nichts gehört – bitte nochmal versuchen.',
  'audio-capture': 'Kein Mikrofon gefunden.',
  network: 'Spracheingabe braucht eine Internetverbindung.',
}

/**
 * Spracheingabe auf Deutsch. `onText` wird mit jedem fertig erkannten Satzstück aufgerufen.
 */
export function useSpeechInput(onText: (text: string) => void) {
  // Auf dem Server immer false, im Browser je nach Unterstützung
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => getRecognitionCtor() !== null,
    () => false
  )
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<Recognition | null>(null)
  const onTextRef = useRef(onText)

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  useEffect(() => () => recRef.current?.stop(), [])

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor()
    if (!Ctor) return
    setError(null)
    const rec = new Ctor()
    rec.lang = 'de-DE'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = e => {
      let pending = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) onTextRef.current(r[0].transcript.trim())
        else pending += r[0].transcript
      }
      setInterim(pending)
    }
    rec.onerror = e => {
      if (e.error !== 'aborted') setError(ERROR_TEXT[e.error] ?? 'Spracheingabe fehlgeschlagen.')
    }
    rec.onend = () => {
      setListening(false)
      setInterim('')
      recRef.current = null
    }
    recRef.current = rec
    rec.start()
    setListening(true)
  }, [])

  const stop = useCallback(() => recRef.current?.stop(), [])

  const toggle = useCallback(() => (listening ? stop() : start()), [listening, start, stop])

  return { supported, listening, interim, error, toggle, stop }
}
