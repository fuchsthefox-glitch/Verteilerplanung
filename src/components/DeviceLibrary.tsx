import { useState } from 'react'
import { CATALOG, CATEGORY_LABELS, VENDOR_CATALOGS } from '../model/catalog'
import type { CustomDeviceInput } from '../model/project'
import type { DeviceCategory, DeviceTemplate } from '../model/types'
import { CustomDeviceForm } from './CustomDeviceForm'
import type { DragPayload } from './drag'

interface Props {
  customDevices: DeviceTemplate[]
  hiddenVendors: string[]
  onToggleVendor: (vendor: string) => void
  onDragStart: (payload: DragPayload) => void
  onDragEnd: () => void
  onQuickAdd: (template: DeviceTemplate) => void
  onAddCustom: (device: CustomDeviceInput) => void
  onUpdateCustom: (device: DeviceTemplate) => void
  onRemoveCustom: (id: string) => void
}

const categories = Object.keys(CATEGORY_LABELS) as DeviceCategory[]

export function DeviceLibrary({ customDevices, hiddenVendors, onToggleVendor, onDragStart, onDragEnd, onQuickAdd, onAddCustom, onUpdateCustom, onRemoveCustom }: Props) {
  const [editing, setEditing] = useState<DeviceTemplate | 'new' | null>(null)
  const [filter, setFilter] = useState('')

  const item = (t: DeviceTemplate, custom: boolean) => (
    <li
      key={t.id}
      className={`library-item cat-${t.category}`}
      draggable
      title="Ziehen oder doppelklicken"
      onDragStart={(e) => {
        e.dataTransfer?.setData('text/plain', t.id)
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
        onDragStart({ kind: 'template', template: t, grabTE: 0 })
      }}
      onDragEnd={onDragEnd}
      onDoubleClick={() => onQuickAdd(t)}
    >
      <span>{t.label}</span>
      <span className="te">{t.widthTE} TE</span>
      {custom && (
        <span className="item-actions">
          <button type="button" className="icon" aria-label={`${t.label} bearbeiten`} onClick={() => setEditing(t)}>
            ✎
          </button>
          <button type="button" className="icon" aria-label={`${t.label} löschen`} onClick={() => onRemoveCustom(t.id)}>
            ×
          </button>
        </span>
      )}
    </li>
  )

  const searching = filter.trim() !== ''
  const match = (t: DeviceTemplate) => t.label.toLowerCase().includes(filter.trim().toLowerCase())

  return (
    <aside className="panel library" aria-label="Gerätekatalog">
      <h2>Geräte</h2>
      <p className="hint">Auf eine Reihe ziehen oder doppelklicken (erste freie Stelle).</p>
      <input className="search" type="search" placeholder="Suchen …" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Geräte suchen" />
      {editing ? (
        <CustomDeviceForm
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={(d) => {
            if (editing === 'new') onAddCustom(d)
            else onUpdateCustom({ ...d, id: editing.id })
            setEditing(null)
          }}
        />
      ) : (
        <button type="button" className="add-custom" onClick={() => setEditing('new')}>
          + Eigenes Gerät
        </button>
      )}
      {customDevices.filter(match).length > 0 && (
        <section>
          <h3>Eigene Geräte</h3>
          <ul>{customDevices.filter(match).map((t) => item(t, true))}</ul>
        </section>
      )}
      {categories.map((cat) => {
        const list = CATALOG.filter((t) => t.category === cat && match(t))
        if (list.length === 0) return null
        // Hauptgruppen aufklappbar; beim Suchen sind alle Treffer offen
        return (
          <details key={`${cat}-${searching}`} open={searching}>
            <summary>
              {CATEGORY_LABELS[cat]}
              <span className="count">({list.length})</span>
            </summary>
            <ul>{list.map((t) => item(t, false))}</ul>
          </details>
        )
      })}

      {VENDOR_CATALOGS.map(({ vendor, devices }) => {
        const shown = !hiddenVendors.includes(vendor)
        const list = devices.filter(match)
        return (
          <section key={vendor} className="vendor">
            <h3>
              <label className="vendor-toggle">
                <input type="checkbox" checked={shown} onChange={() => onToggleVendor(vendor)} />
                Herstellerkatalog {vendor}
              </label>
            </h3>
            {shown && list.length > 0 && <ul>{list.map((t) => item(t, false))}</ul>}
          </section>
        )
      })}
    </aside>
  )
}
