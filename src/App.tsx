import { useEffect, useReducer, useRef, useState } from 'react'
import { Board } from './components/Board'
import { DeviceLibrary } from './components/DeviceLibrary'
import type { DragPayload } from './components/drag'
import { PropertiesPanel } from './components/PropertiesPanel'
import { createDistribution, isDistribution, reducer } from './model/distribution'
import { findFreeStart } from './model/layout'
import type { Distribution } from './model/types'
import { loadDistribution, saveDistribution } from './storage'

interface Props {
  initial?: Distribution
}

export default function App({ initial }: Props) {
  const [dist, dispatch] = useReducer(reducer, initial, (init) => init ?? loadDistribution())
  const [drag, setDrag] = useState<DragPayload | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => saveDistribution(dist), [dist])

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(dist, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${dist.name || 'verteiler'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importJson = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!isDistribution(parsed)) throw new Error('Format')
      dispatch({ type: 'load', distribution: parsed })
      setSelectedId(null)
      setMessage(`„${parsed.name}“ geladen.`)
    } catch {
      setMessage('Datei ist kein gültiger Verteilerplan.')
    }
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>Verteilerplanung</h1>
        <span className="dist-name">{dist.name}</span>
        <div className="spacer" />
        {message && (
          <span className="message" role="status">
            {message}
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            if (confirm('Neuen, leeren Verteiler anlegen? Der aktuelle Plan wird ersetzt.')) {
              dispatch({ type: 'load', distribution: createDistribution() })
              setSelectedId(null)
            }
          }}
        >
          Neu
        </button>
        <button type="button" onClick={() => fileInput.current?.click()}>
          Öffnen…
        </button>
        <button type="button" onClick={exportJson}>
          Speichern als JSON
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importJson(f)
            e.target.value = ''
          }}
        />
      </header>
      <div className="workspace">
        <DeviceLibrary
          onDragStart={setDrag}
          onDragEnd={() => setDrag(null)}
          onQuickAdd={(template) => {
            const hasSpace = dist.fields.some((f) => f.rows.some((r) => findFreeStart(r, template.widthTE) !== null))
            dispatch({ type: 'addDeviceAnywhere', template })
            setMessage(hasSpace ? null : 'Kein Platz mehr frei.')
          }}
        />
        <Board
          dist={dist}
          drag={drag}
          selectedId={selectedId}
          dispatch={dispatch}
          onSelect={setSelectedId}
          onDragStart={setDrag}
          onDragEnd={() => setDrag(null)}
        />
        <PropertiesPanel dist={dist} selectedId={selectedId} dispatch={dispatch} onDeselect={() => setSelectedId(null)} />
      </div>
    </div>
  )
}
