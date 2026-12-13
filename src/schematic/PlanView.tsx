import { useRef, useState } from 'react'
import type { Distribution } from '../model/types'
import type { PlanMode } from './layout'
import { PLAN_TITLES } from './labels'
import { Schematic } from './Schematic'

interface Props {
  dist: Distribution
  mode: PlanMode
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export function PlanView({ dist, mode, selectedId, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [date] = useState(() => new Date().toLocaleDateString('de-DE'))

  const saveSvg = () => {
    const svg = svgRef.current
    if (!svg) return
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(svg)}`
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${dist.name || 'verteiler'} - ${PLAN_TITLES[mode]}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="plan" onClick={(e) => e.target === e.currentTarget && onSelect(null)}>
      <div className="plan-toolbar">
        <span className="hint">Wird automatisch aus dem Verteiler erzeugt. Gerät anklicken, um Einspeisung und Phase zu ändern.</span>
        <div className="spacer" />
        <button type="button" onClick={saveSvg}>
          Als SVG speichern
        </button>
        <button type="button" onClick={() => window.print()}>
          Drucken / PDF
        </button>
      </div>
      <div className="plan-sheet">
        <Schematic ref={svgRef} dist={dist} mode={mode} selectedId={selectedId} onSelect={onSelect} date={date} />
      </div>
    </main>
  )
}
