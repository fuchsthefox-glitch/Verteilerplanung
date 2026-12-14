import { createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { createDistribution } from './model/distribution'

describe('App', () => {
  beforeEach(() => localStorage.clear())

  it('zeigt Katalog und leeren Verteiler', () => {
    render(<App initial={createDistribution({ fields: 2, rowsPerField: 3 })} />)
    expect(screen.getByRole('heading', { name: 'Verteilerplanung' })).toBeInTheDocument()
    expect(screen.getByText('LS 1-polig B16')).toBeInTheDocument()
    expect(screen.getByLabelText('Feld 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Feld 2')).toBeInTheDocument()
  })

  it('zeigt die Gerätegruppen aufklappbar und öffnet sie beim Suchen', () => {
    render(<App initial={createDistribution({ fields: 1, rowsPerField: 1 })} />)
    const group = screen.getByText('Zwischenzähler').closest('details')!
    expect(group.open).toBe(false)
    fireEvent.change(screen.getByLabelText('Geräte suchen'), { target: { value: 'wandler' } })
    expect(screen.getByText('Zwischenzähler').closest('details')!.open).toBe(true)
    fireEvent.doubleClick(screen.getByText('Zwischenzähler Drehstrom Wandler …/5 A'))
    expect(screen.getByRole('button', { name: /-P1/ })).toBeInTheDocument()
  })

  it('zeigt den Klemmenplan und bearbeitet Klemmen und Brücken', () => {
    render(<App initial={createDistribution({ fields: 1, rowsPerField: 2 })} />)
    for (const name of ['Hauptschalter 4-polig 63 A', 'RCD 4-polig 40 A 30 mA Typ A', 'LS 1-polig B16', 'LS 1-polig B10'])
      fireEvent.doubleClick(screen.getByText(name))
    fireEvent.click(screen.getByRole('tab', { name: 'Klemmenplan' }))
    expect(screen.getByRole('img', { name: 'Klemmenplan' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Klemme -X1:1' }))
    fireEvent.change(screen.getByLabelText('Ziel außen'), { target: { value: 'Küche' } })
    expect(screen.getAllByText('Küche').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Klemme -X1:2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Klemme -X1:5' }), { ctrlKey: true })
    fireEvent.click(screen.getByRole('button', { name: 'Brücke setzen' }))
    expect(screen.getByRole('button', { name: 'Brücke -X1 2-5' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Klemme -X1:6' }))
    fireEvent.click(screen.getByRole('button', { name: 'Klemme entfernen' }))
    expect(screen.queryByRole('button', { name: 'Klemme -X1:6' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Im Aufbau setzen' }))
    expect(screen.getByText('im Aufbau gesetzt')).toBeInTheDocument()
  })

  it('setzt ein Gerät per Drag-and-drop auf eine Reihe', () => {
    render(<App initial={createDistribution({ fields: 1, rowsPerField: 2 })} />)
    fireEvent.dragStart(screen.getByText('LS 1-polig B16'))
    const row = screen.getByTestId('row-0')
    // jsdom kennt kein DragEvent mit Koordinaten, daher clientX nachträglich setzen
    for (const create of [createEvent.dragOver, createEvent.drop]) {
      const event = create(row)
      Object.defineProperty(event, 'clientX', { value: 40 })
      fireEvent(row, event)
    }
    const placed = within(row).getByRole('button', { name: /-F1/ })
    expect(placed).toBeInTheDocument()
    expect(placed.style.left).toBe('36px') // TE 2
  })

  it('fügt per Doppelklick ein und zeigt Eigenschaften', () => {
    render(<App initial={createDistribution({ fields: 1, rowsPerField: 1 })} />)
    fireEvent.doubleClick(screen.getByText('RCD 4-polig 40 A 30 mA Typ A'))
    fireEvent.click(screen.getByRole('button', { name: /-F1/ }))
    expect(screen.getByText('30 mA')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Stromkreis / Verbraucher'), { target: { value: 'Küche' } })
    expect(screen.getByDisplayValue('Küche')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Gerät entfernen' }))
    expect(screen.queryByRole('button', { name: /-F1/ })).not.toBeInTheDocument()
  })
  it('ändert die Reihenbreite frei', () => {
    render(<App initial={createDistribution({ fields: 1, rowsPerField: 1 })} />)
    const input = screen.getByLabelText('Breite Reihe 1 in TE')
    fireEvent.change(input, { target: { value: '40' } })
    fireEvent.blur(input)
    expect(screen.getByTestId('row-0').style.width).toBe(`${40 * 36}px`)
    fireEvent.change(screen.getByLabelText('Breite Reihe 1 in TE'), { target: { value: '0' } })
    fireEvent.blur(screen.getByLabelText('Breite Reihe 1 in TE'))
    expect(screen.getByLabelText('Breite Reihe 1 in TE')).toHaveValue(40)
  })
  it('verwaltet mehrere Verteiler und eigene Geräte', () => {
    render(<App initial={createDistribution({ name: 'HV', fields: 1, rowsPerField: 1 })} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Verteiler' }))
    expect(screen.getByLabelText('Verteiler')).toHaveDisplayValue('Unterverteilung')
    fireEvent.click(screen.getByRole('button', { name: '+ Eigenes Gerät' }))
    fireEvent.change(screen.getByLabelText('Bezeichnung'), { target: { value: 'LS 1-polig B13' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    fireEvent.doubleClick(screen.getByText('LS 1-polig B13'))
    expect(screen.getByRole('button', { name: /-F1/ })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Verteiler'), { target: { value: screen.getByRole('option', { name: 'HV' }).getAttribute('value') } })
    expect(screen.queryByRole('button', { name: /-F1/ })).not.toBeInTheDocument()
  })

  it('zeigt Stromkreisliste und Prüfung', () => {
    render(<App initial={createDistribution({ fields: 1, rowsPerField: 1 })} />)
    fireEvent.doubleClick(screen.getByText('LS 1-polig B16'))
    fireEvent.click(screen.getByRole('tab', { name: 'Stromkreisliste' }))
    expect(screen.getByRole('cell', { name: '-F1' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /Prüfung/ }))
    expect(screen.getByText(/Ohne RCD ≤ 30 mA: -F1/)).toBeInTheDocument()
  })
})
