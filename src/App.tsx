import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Board } from './components/Board'
import { CheckView } from './components/CheckView'
import { checkDistribution } from './rules/vde'
import type { Severity } from './rules/types'
import { DeviceLibrary } from './components/DeviceLibrary'
import type { DragPayload } from './components/drag'
import { PropertiesPanel } from './components/PropertiesPanel'
import type { PlanMode } from './schematic/layout'
import { PlanView } from './schematic/PlanView'
import { createDistribution, isDistribution, reducer } from './model/distribution'
import { findFreeStart } from './model/layout'
import type { Distribution } from './model/types'
import { loadDistribution, saveDistribution } from './storage'

type View = 'aufbau' | PlanMode | 'pruefung'

const VIEWS: { id: View; label: string }[] = [
  { id: 'aufbau', label: 'Aufbau' },
  { id: 'einpolig', label: 'Übersicht einpolig' },
  { id: 'allpolig', label: 'Stromlauf allpolig' },
  { id: 'pruefung', label: 'Prüfung' },
]

interface Props {
  initial?: Distribution
}

export default function App({ initial }: Props) {
  const [dist, dispatch] = useReducer(reducer, initial, (init) => init ?? loadDistribution())
  const [drag, setDrag] = useState<DragPayload | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [view, setView] = useState<View>('aufbau')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => saveDistribution(dist), [dist])

  const findings = useMemo(() => checkDistribution(dist), [dist])
  const flags = useMemo(() => {
    const m = new Map<string, Severity>()
    for (const f of findings) {
      if (f.severity === 'info') continue
      for (const id of f.deviceIds) if (m.get(id) !== 'fehler') m.set(id, f.severity)
    }
    return m
  }, [findings])
  const errorCount = findings.filter((f) => f.severity === 'fehler').length
  const warnCount = findings.filter((f) => f.severity === 'warnung').length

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
        <nav className="tabs" role="tablist" aria-label="Ansicht">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              className={view === v.id ? 'active' : ''}
              onClick={() => setView(v.id)}
            >
              {v.label}
              {v.id === 'pruefung' && errorCount + warnCount > 0 && (
                <span className={`tab-badge${errorCount ? '' : ' warnung'}`}>{errorCount + warnCount}</span>
              )}
            </button>
          ))}
        </nav>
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
      <div className={`workspace view-${view}`}>
        {view === 'aufbau' && (
        <DeviceLibrary
          onDragStart={setDrag}
          onDragEnd={() => setDrag(null)}
          onQuickAdd={(template) => {
            const hasSpace = dist.fields.some((f) => f.rows.some((r) => findFreeStart(r, template.widthTE) !== null))
            dispatch({ type: 'addDeviceAnywhere', template })
            setMessage(hasSpace ? null : 'Kein Platz mehr frei.')
          }}
        />
        )}
        {view === 'aufbau' ? (
          <Board
            dist={dist}
            drag={drag}
            selectedId={selectedId}
            dispatch={dispatch}
            onSelect={setSelectedId}
            onDragStart={setDrag}
            onDragEnd={() => setDrag(null)}
            flags={flags}
          />
        ) : view === 'pruefung' ? (
          <CheckView dist={dist} findings={findings} onSelect={setSelectedId} />
        ) : (
          <PlanView dist={dist} mode={view} selectedId={selectedId} onSelect={setSelectedId} />
        )}
        <PropertiesPanel dist={dist} selectedId={selectedId} dispatch={dispatch} onDeselect={() => setSelectedId(null)} />
      </div>
    </div>
  )
}
