'use client'

import { Note } from '@/types'
import { useTheme } from '@/components/ThemeProvider'
import { useSpeechInput } from '@/components/useSpeechInput'
import Link from 'next/link'
import { useEffect, useState } from 'react'

const inputClass =
  'w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-400'

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  )
}

interface EditorProps {
  initial?: string
  placeholder: string
  saveLabel: string
  autoFocus?: boolean
  onSave: (text: string) => Promise<void>
  onCancel?: () => void
}

function NoteEditor({ initial = '', placeholder, saveLabel, autoFocus, onSave, onCancel }: EditorProps) {
  const [text, setText] = useState(initial)
  const [saving, setSaving] = useState(false)
  const speech = useSpeechInput(spoken => {
    if (!spoken) return
    setText(prev => (prev && !/\s$/.test(prev) ? `${prev} ${spoken}` : prev + spoken))
  })

  const handleSave = async () => {
    if (!text.trim()) return
    speech.stop()
    setSaving(true)
    try {
      await onSave(text)
      setText('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2">
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={placeholder}
        rows={4}
        autoFocus={autoFocus}
        className={inputClass}
      />

      {speech.listening && (
        <div className="text-xs text-red-500 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          {speech.interim ? <span className="italic text-gray-500 dark:text-gray-400">{speech.interim}</span> : 'Ich höre zu …'}
        </div>
      )}
      {speech.error && <div className="text-xs text-red-500">{speech.error}</div>}

      <div className="flex gap-2">
        {speech.supported && (
          <button
            type="button"
            onClick={speech.toggle}
            aria-label={speech.listening ? 'Spracheingabe stoppen' : 'Spracheingabe starten'}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-black uppercase tracking-wide transition-colors ${
              speech.listening
                ? 'bg-red-600 text-white animate-pulse'
                : 'border border-blue-900 text-blue-900 dark:border-blue-400 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-gray-700'
            }`}
          >
            <MicIcon />
            {speech.listening ? 'Stopp' : 'Sprechen'}
          </button>
        )}
        <div className="flex-1" />
        {onCancel && (
          <button
            type="button"
            onClick={() => { speech.stop(); onCancel() }}
            className="border dark:border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            Abbrechen
          </button>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !text.trim()}
          className="bg-red-600 hover:bg-red-700 text-white rounded-xl px-4 py-2 text-sm font-black uppercase tracking-wide disabled:opacity-50 transition-colors"
        >
          {saving ? 'Speichern...' : saveLabel}
        </button>
      </div>
    </div>
  )
}

export default function NotizenPage() {
  const { dark, toggle } = useTheme()
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/notes')
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(setNotes)
      .catch(() => setError('Notizen konnten nicht geladen werden.'))
      .finally(() => setLoading(false))
  }, [])

  const createNote = async (content: string) => {
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })
    if (!res.ok) {
      setError('Notiz konnte nicht gespeichert werden.')
      throw new Error('save failed')
    }
    setError(null)
    const note: Note = await res.json()
    setNotes(prev => [note, ...prev])
  }

  const updateNote = async (id: string, content: string) => {
    const res = await fetch(`/api/notes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })
    if (!res.ok) {
      setError('Notiz konnte nicht gespeichert werden.')
      throw new Error('save failed')
    }
    setError(null)
    const note: Note = await res.json()
    setNotes(prev => prev.map(n => (n.id === id ? note : n)))
    setEditingId(null)
  }

  const deleteNote = async (id: string) => {
    if (!confirm('Notiz wirklich löschen?')) return
    const res = await fetch(`/api/notes/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      setError('Notiz konnte nicht gelöscht werden.')
      return
    }
    setNotes(prev => prev.filter(n => n.id !== id))
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <header className="bg-gradient-to-r from-blue-950 to-blue-900 text-white px-4 py-4 flex items-center gap-3 sticky top-0 z-10 shadow-lg">
        <Link href="/" className="text-blue-300 hover:text-white text-lg font-black">←</Link>
        <h1 className="text-xl font-black uppercase tracking-tight flex-1">Notizen</h1>
        <button onClick={toggle} className="text-lg px-2 py-1 rounded-lg border border-blue-500 text-blue-300 hover:bg-blue-800 hover:text-white transition-colors">
          {dark ? '☀' : '☾'}
        </button>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-3">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-4">
          <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Neue Idee</div>
          <NoteEditor placeholder="z.B. Mal wieder Linsensuppe, Kinder wollen Pizza am Freitag …" saveLabel="Speichern" onSave={createNote} />
        </div>

        {error && <div className="text-sm text-red-500 text-center">{error}</div>}

        {loading ? (
          <div className="text-center py-12 text-gray-400">Laden...</div>
        ) : notes.length === 0 ? (
          <div className="text-center py-12 text-gray-400">Noch keine Notizen. Schreib oder sprich deine erste Idee oben rein.</div>
        ) : (
          notes.map(note => (
            <div key={note.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-4">
              {editingId === note.id ? (
                <NoteEditor
                  initial={note.content}
                  placeholder="Notiz"
                  saveLabel="Speichern"
                  autoFocus
                  onSave={text => updateNote(note.id, text)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <>
                  <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-wrap leading-relaxed">{note.content}</p>
                  <div className="flex items-center gap-3 mt-3">
                    <span className="text-xs text-gray-400 flex-1">{formatDate(note.updated_at ?? note.created_at)}</span>
                    <button onClick={() => setEditingId(note.id)} className="text-sm text-green-600 hover:text-green-700">Bearbeiten</button>
                    <button onClick={() => deleteNote(note.id)} className="text-sm text-red-400 hover:text-red-500">Löschen</button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </main>
    </div>
  )
}
