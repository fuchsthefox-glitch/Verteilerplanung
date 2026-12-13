import { useState } from 'react'
import { shortLabel } from '../model/catalog'
import { canPlace } from '../model/layout'
import type { Row, SlotRef } from '../model/types'
import { TE_PX, type DragPayload } from './drag'

interface Props {
  fieldId: string
  row: Row
  index: number
  drag: DragPayload | null
  selectedId: string | null
  onSelect: (deviceId: string) => void
  onDragStart: (payload: DragPayload) => void
  onDragEnd: () => void
  onDrop: (target: SlotRef) => void
}

export function RowView({ fieldId, row, index, drag, selectedId, onSelect, onDragStart, onDragEnd, onDrop }: Props) {
  const [preview, setPreview] = useState<{ startTE: number; valid: boolean } | null>(null)

  const targetStart = (clientX: number, rect: DOMRect): number =>
    Math.max(0, Math.floor((clientX - rect.left) / TE_PX) - (drag?.grabTE ?? 0))

  const dragWidth = drag ? (drag.kind === 'template' ? drag.template.widthTE : drag.widthTE) : 0
  const ignoreId = drag?.kind === 'device' ? drag.deviceId : undefined

  return (
    <div className="row-wrap">
      <span className="row-label">R{index + 1}</span>
      <div
        className="row"
        data-testid={`row-${index}`}
        style={{ width: row.widthTE * TE_PX }}
        onDragOver={(e) => {
          if (!drag) return
          const start = targetStart(e.clientX, e.currentTarget.getBoundingClientRect())
          const valid = canPlace(row, start, dragWidth, ignoreId)
          if (valid) e.preventDefault()
          if (preview?.startTE !== start || preview.valid !== valid) setPreview({ startTE: start, valid })
        }}
        onDragLeave={() => setPreview(null)}
        onDrop={(e) => {
          e.preventDefault()
          setPreview(null)
          if (!drag) return
          const start = targetStart(e.clientX, e.currentTarget.getBoundingClientRect())
          onDrop({ fieldId, rowId: row.id, startTE: start })
        }}
      >
        {preview && drag && (
          <div
            className={`drop-preview ${preview.valid ? 'ok' : 'blocked'}`}
            style={{ left: preview.startTE * TE_PX, width: Math.min(dragWidth, row.widthTE - preview.startTE) * TE_PX }}
          />
        )}
        {row.devices.map((d) => (
          <button
            type="button"
            key={d.id}
            className={`device cat-${d.spec.category}${d.id === selectedId ? ' selected' : ''}`}
            style={{ left: d.startTE * TE_PX, width: d.spec.widthTE * TE_PX }}
            title={`${d.designation} ${d.spec.label}${d.circuit.description ? ` – ${d.circuit.description}` : ''}`}
            draggable
            onClick={() => onSelect(d.id)}
            onDragStart={(e) => {
              e.dataTransfer?.setData('text/plain', d.id)
              if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
              const rect = e.currentTarget.getBoundingClientRect()
              const grabTE = Math.max(0, Math.min(d.spec.widthTE - 1, Math.floor((e.clientX - rect.left) / TE_PX)))
              onDragStart({ kind: 'device', deviceId: d.id, widthTE: d.spec.widthTE, grabTE })
            }}
            onDragEnd={onDragEnd}
          >
            <span className="bmk">{d.designation}</span>
            <span className="short">{shortLabel(d.spec)}</span>
          </button>
        ))}
      </div>
      <span className="row-usage">
        {row.devices.reduce((s, d) => s + d.spec.widthTE, 0)}/{row.widthTE}
      </span>
    </div>
  )
}
