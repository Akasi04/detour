# Mossway

A phone web app (PWA) that makes fresh loop walks from wherever you are, on real streets and footpaths, with safety built in. Live at https://akasi04.github.io/detour/ (GitHub Pages, `main` branch, root). Product plan: `PRD.md`. Legal status: `LAUNCH-CHECKLIST.md`.

## Principles (in priority order)

1. **Safety first.** Lit streets after dark, Head home, Get help (999 UK / 911 US and Canada / 112 elsewhere) and Tell someone are always free and never behind a setting. Wording never promises more than the map data can back: say "as far as the map knows".
2. **Privacy.** No accounts, analytics, ads, cookies or third-party SDKs today. Walks stay on the phone. Coordinates sent to services are rounded. Any new network call or stored item needs a line in `privacy.html`.
3. **Works for everyone.** WCAG 2.2 AA (axe clean in light and dark), 44-point targets, iPhone text sizes, VoiceOver, Reduce Motion, iOS 15+ and Android Chrome 90+.

## Layout

- `index.html`, `app.css` — one page, three tabs (Walk, Your walks, You).
- `js/app.js` — UI, planning, walking, sheets, region and units, back button, resume.
- `js/osm.js` — Overpass fetch (with backup servers), street graph, loop planning, routing, directions.
- `js/services.js` — storage, weather (Open-Meteo), heights, search (Nominatim), photos (IndexedDB), cached map areas.
- `js/basemap.js` — OpenFreeMap vector map via MapLibre inside Leaflet, Apple-style colours, OSM raster fallback.
- `js/extras.js` — badges, share card, quick picks, haptics, celebration.
- `sw.js` — offline service worker. **Bump `V` on every release**, or phones keep the old version.
- `privacy.html`, `terms.html`, `legal.css` — legal pages. `vendor/` — Leaflet, MapLibre, Nunito (with licences).

## Conventions

- No build step: plain ES modules. Keep vendor libraries in `vendor/` with their licence files.
- Storage keys use the `detour.` prefix on purpose (the app was renamed); don't change it or users lose their walks.
- Colours: forest green brand, lake-blue route. Dark mode is a `prefers-color-scheme` media query (not `light-dark()`, which breaks older iPhones).
- Motion respects `prefers-reduced-motion` everywhere.
- Plain, friendly British English in the UI; US units and 12-hour time are chosen by region.

## Before pushing

Run the app locally (`python3 -m http.server`) and check: a loop plans, a preview walk finishes, Head home works, light and dark mode, airplane mode shows the offline banner, and axe reports no issues. Commit to `main`; GitHub Pages deploys in about a minute.
