# Verteilerplanung

Herstellerneutrale Web-App zur Planung von Elektro-Verteilern. Grundlage sind die
Normen (DIN VDE 0100 ff., DIN 43880 für das TE-Raster), nicht ein Herstellerkatalog.

## Stand

- Verteiler mit Feldern und Reihen (Hutschienen); Reihenbreite je Reihe frei wählbar, nach oben unbegrenzt (Start: 12 TE)
- Generischer Gerätekatalog: Hauptschalter, LS, RCD, RCBO, SPD, Schütze, Klemmen, Leerfelder
- Bestückung per Drag-and-drop (oder Doppelklick = erste freie Stelle), Geräte verschiebbar
- Kollisionsprüfung im TE-Raster, automatische BMK (`-Q1`, `-F1`, `-X1` …)
- Stromkreisdaten je Gerät (Bezeichnung, Querschnitt, Länge) als Basis für spätere VDE-Prüfungen
- Automatisches Speichern im Browser, Export/Import als JSON
- **Übersichtsschaltplan (einpolig)** und **Stromlaufplan (allpolig)**, live aus dem Verteiler erzeugt
  (Schaltzeichen nach DIN EN 60617, Darstellung nach DIN EN 61082-1), mit Schriftfeld, Druck/PDF und SVG-Export.
  LS werden automatisch dem davorliegenden RCD zugeordnet, einphasige Abgänge reihum auf L1/L2/L3 verteilt;
  beides ist je Gerät änderbar.

VDE-Prüfregeln folgen in einem eigenen Schritt (Schnittstelle: `src/rules/types.ts`).

## Starten

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev      # Entwicklungsserver, http://localhost:5173
npm test         # Tests
npm run build    # Produktions-Build nach dist/
```

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/model/types.ts` | Datenmodell (Verteiler → Felder → Reihen → Geräte) |
| `src/model/catalog.ts` | Herstellerneutraler Gerätekatalog |
| `src/model/layout.ts` | TE-Raster: Platzprüfung, freie Plätze, Belegung |
| `src/model/distribution.ts` | Reducer für alle Änderungen am Plan |
| `src/model/topology.ts` | Elektrische Struktur: Einspeisung, Zuordnung, Phasenlage |
| `src/schematic/` | Einpoliger und allpoliger Schaltplan (SVG) |
| `src/rules/` | Schnittstelle für Prüfregeln (VDE) |
| `src/components/` | Oberfläche (Katalog, Verteileransicht, Eigenschaften) |
