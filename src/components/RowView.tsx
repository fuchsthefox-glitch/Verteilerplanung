import { useState } from 'react'
import { shortLabel } from '../model/catalog'
import { canPlace, minRowWidth } from '../model/layout'
import type { Row, SlotRef } from '../model/types'
import type { Severity } from '../rules/types'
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
  onWidthChange: (widthTE: number) => void
  flags?: Map<string, Severity>
}

export function RowView({ fieldId, row, index, drag, selectedId, onSelect, onDragStart, onDragEnd, onDrop, onWidthChange, flags }: Props) {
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
            className={`device cat-${d.spec.category}${d.id === selectedId ? ' selected' : ''}${flags?.get(d.id) ? ` flag-${flags.get(d.id)}` : ''}`}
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
      <span className="row-usage">{row.devices.reduce((s, d) => s + d.spec.widthTE, 0)}/</span>
      <WidthInput
        key={row.widthTE}
        label={`Breite Reihe ${index + 1} in TE`}
        value={row.widthTE}
        min={minRowWidth(row)}
        onCommit={onWidthChange}
      />
      <span className="row-unit">TE</span>
    </div>
  )
}

/** Zahlenfeld, das erst bei Enter oder Verlassen übernimmt, damit Zwischenwerte beim Tippen nicht abgelehnt werden. */
function WidthInput({ label, value, min, onCommit }: { label: string; value: number; min: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value))
  const commit = () => {
    const v = Number(draft)
    if (Number.isInteger(v) && v >= min && v !== value) onCommit(v)
    else setDraft(String(value))
  }
  return (
    <input
      className="row-width"
      type="number"
      min={min}
      step={1}
      aria-label={label}
      title={`Reihenbreite in TE, mindestens ${min}, nach oben unbegrenzt`}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}
