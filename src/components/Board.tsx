import type { Action } from '../model/distribution'
import type { Distribution, SlotRef } from '../model/types'
import type { Severity } from '../rules/types'
import type { DragPayload } from './drag'
import { RowView } from './RowView'

interface Props {
  dist: Distribution
  drag: DragPayload | null
  selectedId: string | null
  dispatch: (a: Action) => void
  onSelect: (id: string | null) => void
  onDragStart: (p: DragPayload) => void
  onDragEnd: () => void
  flags?: Map<string, Severity>
}

export function Board({ dist, drag, selectedId, dispatch, onSelect, onDragStart, onDragEnd, flags }: Props) {
  const handleDrop = (target: SlotRef) => {
    if (!drag) return
    if (drag.kind === 'template') dispatch({ type: 'addDevice', template: drag.template, target })
    else dispatch({ type: 'moveDevice', deviceId: drag.deviceId, target })
    onDragEnd()
  }

  return (
    <main className="board" onClick={(e) => e.target === e.currentTarget && onSelect(null)}>
      <div className="fields">
        {dist.fields.map((field) => (
          <section key={field.id} className="field" aria-label={field.name}>
            <header>
              <h3>{field.name}</h3>
              <div className="field-actions">
                <button type="button" onClick={() => dispatch({ type: 'addRow', fieldId: field.id })}>
                  + Reihe
                </button>
                <button
                  type="button"
                  disabled={dist.fields.length <= 1 || field.rows.some((r) => r.devices.length > 0)}
                  title="Nur leere Felder können entfernt werden"
                  onClick={() => dispatch({ type: 'removeField', fieldId: field.id })}
                >
                  Feld entfernen
                </button>
              </div>
            </header>
            {field.rows.map((row, i) => (
              <div key={row.id} className="row-line">
                <RowView
                  fieldId={field.id}
                  row={row}
                  index={i}
                  drag={drag}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onDrop={handleDrop}
                  flags={flags}
                  onWidthChange={(widthTE) => dispatch({ type: 'setRowWidth', fieldId: field.id, rowId: row.id, widthTE })}
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={`Reihe ${i + 1} entfernen`}
                  disabled={row.devices.length > 0 || field.rows.length <= 1}
                  onClick={() => dispatch({ type: 'removeRow', fieldId: field.id, rowId: row.id })}
                >
                  ×
                </button>
              </div>
            ))}
          </section>
        ))}
        <button type="button" className="add-field" onClick={() => dispatch({ type: 'addField' })}>
          + Feld
        </button>
      </div>
    </main>
  )
}
