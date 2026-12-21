# Detour

Fresh loop walks from wherever you are, on real streets and footpaths, with safety built in. Detour is a web app: you open it in your phone's browser and add it to your home screen, and from then on it behaves like an app.

## What it does

- **Real maps and routes.** Loads the streets and footpaths around you from OpenStreetMap and plans a loop of the distance or time you choose. Options: scenic, new streets, well-lit, quiet, flat with no steps, mystery. You can add up to two stops on the way.
- **Your GPS.** Follows you as you walk, shows each turn on screen and speaks it out loud, keeps your screen on, and tells you when you've gone off the route.
- **Safety.** Head home now (the quickest, best-lit way back from wherever you are), Get help (call 999, send your location), Tell someone (send your route and the time you'll be back), warnings for unlit paths, steps and reported problems, and Well-lit turned on automatically after dark.
- **Real weather and daylight.** Sunset time, ice, heavy rain and strong wind for your exact location. Bad weather changes the route and suggests a better time to go.
- **Hills.** Real heights along the route, a height profile, and steep sections marked.
- **Yours.** Saved walks, history, a weekly goal and streak, streets you've explored on a map, a photo diary pinned to where you took each photo, GPX download for a watch or another map app, and your data as a download.

Everything stays on the phone. Nothing about you is uploaded.

## Put it online (free, about 10 minutes)

The app has to be on the web for your phone to open it. GitHub Pages hosts it for free.

1. Make a free account at github.com.
2. Tap **+** then **New repository**. Name it `detour`, set it to **Public**, and tap **Create repository**.
3. On the new repository page, tap **uploading an existing file**. Upload everything in this folder, keeping the folders (`js`, `vendor`, `icons`) as they are. This is easiest from a computer: unzip `detour-app.zip` and drag the files in. Tap **Commit changes**.
4. Go to **Settings**, then **Pages**. Under **Branch** pick `main` and `/ (root)`, then **Save**.
5. After a minute or two the page shows your link, like `https://your-name.github.io/detour/`.
6. Open the link on your phone. On iPhone, tap Share, then **Add to Home Screen**. On Android, tap the menu, then **Install app** or **Add to Home screen**.

Or tell Claude the repository's name and it can upload the files and switch Pages on for you.

Location only works on a secure (https) address, and GitHub Pages is one.

## Good to know

- **Lighting data.** Street lighting comes from OpenStreetMap. Town streets with no lighting information count as lit; footpaths with no lighting information count as unlit. It can be wrong, so the app says so.
- **Walking with the screen off.** Phone browsers pause GPS when the screen is locked, so Detour keeps the screen on during a walk. A future native app could track you with the screen off.
- **Free services and their limits.** The map itself comes from OpenFreeMap (free, no key, styled in the app to look like Apple Maps), map data and search from OpenStreetMap's free servers (Overpass and Nominatim), and weather and heights from Open-Meteo. They're fine for you and some friends. Before releasing it to the public you'd need to pay for, or run, your own map, search and weather services, because the free ones have fair-use limits and Open-Meteo's free plan is for non-commercial use only.
- **Not in this version yet.** Group walks, comments, shared walks, a shared heatmap and live location sharing all need accounts and a server. They're the next step.

## Files

- `index.html`, `app.css`: the screens and styles
- `js/app.js`: the app itself
- `js/osm.js`: street data, loop planning, Head home routing and turn-by-turn directions
- `js/services.js`: weather, heights, place search, saving on the phone, GPX
- `sw.js`, `manifest.webmanifest`, `icons/`: what makes it installable
- `vendor/leaflet/`: the map library (Leaflet 1.9.4)
