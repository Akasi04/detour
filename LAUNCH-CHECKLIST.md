# Launch checklist: UK, Canada and the US

What's already built into Detour, and what still needs a person (and, before a public launch, a lawyer). This is a practical checklist, not legal advice.

## Already done in the app

- **Privacy by design.** No accounts, analytics, adverts or cookies. Walks, photos and settings stay on the phone. Coordinates sent to the weather and map-data services are rounded (about 1 km and 100 m). The font is served from the site itself, so Google sees no visitors.
- **Honest privacy wording** in the app, plus a full [privacy notice](privacy.html) covering UK GDPR and PECR, Canada's PIPEDA and Québec's Law 25, and US state laws including California's CCPA/CPRA and CalOPPA.
- **User control.** Choose how long history is kept, download everything as a file, delete everything.
- **[Terms and safety](terms.html)**, with consumer rights kept and no attempt to exclude liability for death or injury caused by negligence.
- **Emergency numbers by country**: 999 in the UK (with the silent-call 55 tip), 911 in the US and Canada, 112 elsewhere.
- **Units by country**: miles, feet and °F in the US by default; kilometres and °C in the UK and Canada; changeable in You.
- **Accessibility** aimed at WCAG 2.2 AA (relevant to the UK Equality Act, the ADA in the US and the AODA in Ontario): VoiceOver and TalkBack, iPhone text sizes, 44-point controls, reduced motion, dark mode.
- **Children.** Nothing collected, so COPPA (US) has nothing to apply to, and the UK Age Appropriate Design Code's high-privacy defaults are met. Terms say under-13s should use it with a parent or carer.
- **Licences and credits** for OpenStreetMap (ODbL), OpenMapTiles, OpenFreeMap, Open-Meteo, Leaflet, MapLibre and Nunito.

## Needs you before a public launch

1. **Fill in the placeholders** in `privacy.html` and `terms.html`: your name or company, a postal address, a contact email (use a dedicated one, not a personal address), the date, and which country's law governs the terms.
2. **Decide who runs Detour.** A sole trader or a limited company. A company limits your personal liability, which matters for a safety-related app.
3. **UK ICO data protection fee.** Probably not needed while the app collects nothing on a server, but check the ICO's self-assessment at ico.org.uk. You will need it once accounts or community features arrive.
4. **Weather service licence.** Open-Meteo's free plan is for non-commercial use only. If Detour makes money (ads, subscriptions, a paid app), switch to their commercial plan.
5. **Map and search fair use.** OpenFreeMap, the Overpass servers and Nominatim are free services with fair-use rules. At thousands of users, pay for, or host, your own map data, search and tiles.
6. **Insurance.** Consider public liability or professional indemnity insurance, because people follow the routes.
7. **App stores** (if you package it later): Apple and Google both require a privacy policy link and a privacy "nutrition label". "Data not collected" is accurate today.

## Needs a fresh look when features change

- **Accounts, group walks, comments or live location sharing** bring in: a lawful basis for storing personal data on a server, the UK Online Safety Act (user-to-user content: risk assessments, reporting tools, protecting children), age checks, moderation, data-processing agreements with any hosting provider, breach-notification duties (72 hours in the UK; similar duties in Canada and US states), and Québec's requirement to name a person in charge of privacy.
- **Email or push marketing** brings in PECR (UK), CASL (Canada, which is strict on consent) and CAN-SPAM (US).
- **Payments** bring in consumer-contract rules: clear pricing, cancellation rights and, in the UK, the 14-day cooling-off period for digital services.
- **Health or fitness tracking claims**: keep wording to general wellbeing. Medical claims bring in medical-device rules.
