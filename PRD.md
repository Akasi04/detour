# Mossway: product requirements

Full plan with market research, stack and money: the "Mossway product plan" doc in Claude.

## What it is

Mossway makes a fresh loop walk from wherever you are, on real streets and footpaths, at the distance or time you choose, and guides you round it with safety built in.

## Who it's for

- **People who walk after dark**, especially women in winter, who want a route on lit streets and a quick way home. (A 2026 YouGov poll: 88% of UK women have felt unsafe walking at night; 71% change their route in winter.)
- **Dog walkers** who want variety, water and bins on the way, and warnings about cattle grids, stiles and lead-only paths.
- **Everyday walkers** bored of the same streets.

## Core promise

Open the app, tap Start walk, and get somewhere new safely, in under 30 seconds.

## Core features (built)

1. Fresh loops by distance or time, from your location, home or a chosen place, with up to two stops.
2. Safety: lit-street routing after dark, Head home, Get help, Tell someone, weather, sunset and hill warnings.
3. Turn-by-turn guidance with spoken directions and a direction arrow.
4. Dog walking mode.
5. Progress: explored-streets map, weekly goal, badges, photo diary, share card.

## Non-goals for now

Social feeds, leaderboards, AI chat, hiking trail libraries.

## Launch version (MVP)

Everything above, tested by 20 to 50 local walkers for four weeks. Later: live location sharing (first), accounts, group walks and comments, widgets (native app). Never: charging for safety features.

## Success measures

Weekly active walkers, the share who walk again within 7 days, walks after dark, and Head home taps per 100 walks.

## Path to the stores

Wrap the web app with Capacitor (not a rewrite), add background location, publish via TestFlight and Google Play testing, then launch. Backend only when a feature needs one (Supabase, EU region); anonymous cookie-free analytics (PostHog EU) for testing; RevenueCat for a later Plus tier (about £2.99 a month or £19.99 a year).
