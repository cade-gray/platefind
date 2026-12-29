# PlateFind.app

## License Plate Hunting Game

On a road trip, the game is to spot a license plate from every US state before
the trip ends. PlateFind is the scorecard for all of North America: the fifty
states plus D.C., Canada's ten provinces and three territories, and Mexico's 31
states plus Mexico City -- what is printed on each plate, and how far you have
got. A USA / Canada / Mexico / All switch picks what the map shows. On a desktop
the map sits on the Play tab and that one switch sets the list too; a phone has a
Map tab, sized to fit the screen, and the list keeps its own switch.

- React 19 + Vite, styled with Tailwind CSS v4
- Plate data comes from the Go API at `api.platefind.app`

```bash
npm install
npm run dev      # dev server
npm run build    # type-check and build
npm run lint
```

### How it hangs together

- **Theme** lives on `<html data-theme>`. Tailwind utilities compile to
  `var(--color-*)`, so `src/index.css` swaps the whole palette by redefining
  those variables under `[data-theme="dark"]`. The system setting is followed
  until someone flicks the headlight switch in Settings, and `index.html` sets the attribute
  before first paint so a dark reload never flashes white.
- **Offline.** The plate list is cached in IndexedDB (it is too big for
  `localStorage`) and rendered as soon as it is read, before and without any
  network. On a first load with nothing cached, plates appear on the map as they
  stream in, under a progress ring. After that, a background refresh sends the
  saved list's version (`GET /plates?version=`) and downloads the list again only
  if it has changed, with a small ring in the header. A failed refresh never
  clears what is already there. `public/sw.js` caches the app shell and the webfonts so the app
  can also be *opened* with no signal. `src/hooks/usePlates.ts` reports which of
  six connection states you are in, and the header says so.
- **Progress** is trips and sightings under `platefind:trips` and
  `platefind:sightings` (the old `checkedPlates` list is migrated on first
  load). The device is always the working copy.
- **Sync** is optional. Signing in goes through
  [login.cadegray.dev](https://github.com/cade-gray/login-site) with a PKCE code
  (`src/lib/account.ts`), since platefind.app can't share that site's cookie.
  `src/hooks/useSync.ts` records each change as it happens, then pushes it to
  platefind-api's `POST /sync` and folds in changes from other devices
  (`src/lib/syncJournal.ts`, last write wins per record). The first sign-in on
  a device merges what is already there into the account. Signing out sends any
  unsent changes, then clears the trips and passport from the device (the plate
  list in IndexedDB is the same for everyone and stays); if they can't be sent
  it asks first. A token the API rejects signs out but leaves the plates.
  A signed-out player with plates in their passport gets a reminder to sign in
  (`src/components/SignInReminder.tsx`); "Not now" hides it for two weeks.
  Endpoints come from `VITE_LOGIN_URL`,
  `VITE_AUTH_API_URL` and `VITE_API_URL`, defaulting to production.
- **Nearby** (`src/hooks/useNearby.ts`) watches the device's location, works out
  which state or province you are in by point-in-polygon against coarse
  outlines, and lists it plus everything it borders, across both of the US's
  land borders. While it shows a single country, the map switches to whichever one
  you are in, and on a desktop the list goes with it. It runs entirely on-device, so it keeps working out of signal too.

### Generated map data

`src/data/usMap.ts`, `canadaMap.ts`, `mexicoMap.ts` and `northAmericaMap.ts`
(the boards) and `src/data/geo.ts` (the outlines and shared-border adjacency
behind Nearby) are generated from three bundled, public-domain boundary files
and should not be hand-edited: the US Census state topology
(`scripts/states-10m.json`), Natural Earth's 1:50m provinces filtered to Canada
(`scripts/canada-provinces-50m.json`), and Natural Earth's 1:10m states filtered
to Mexico (`scripts/mexico-states-10m.json`; the 1:50m file has no Mexican
states). To regenerate:

```bash
npm run build:map
```

The Canada board uses a Lambert conformal conic projection with standard
parallels 49° and 77°, as Statistics Canada does for national maps. Its islands
are filtered by absolute ring area: Natural Earth winds its rings the opposite
way to us-atlas, and the stock signed-area filter silently drops every island,
which empties most of Nunavut. The Mexico board uses INEGI's Lambert conformal
conic (standard parallels 17.5° and 29.5°), with tags for the six states too
small to tap. Mexican states are keyed by their three-letter ISO 3166-2 codes
(`CMX`, `NLE`, …) because Natural Earth's two-letter codes collide with US and
Canadian ones. Nearby knows the land crossings between the countries, so being
in Ontario also lists Michigan, Minnesota and New York, and being in Texas lists
Chihuahua, Coahuila, Nuevo León and Tamaulipas.

The board is simplified at the topology level so neighbouring states shed the
same points and no seams open between them, then projected with Albers USA,
which is what puts Alaska and Hawaii in their insets. Alaska is simplified far
harder on its own — it borders nothing, so it cannot open a seam.

### Logo and app icons

The logo is a plate with a check mark ("plate found") on a green tile, in
`src/assets/plate-mark.svg`. The header imports it directly (Vite inlines it,
so it draws offline), and every other icon is generated from that one file:

```bash
npm run build:icons
```

This writes `public/favicon.svg`, `apple-touch-icon.png` (180px), `icon-192.png`,
`icon-512.png` and `icon-maskable-512.png`, which keeps the mark inside
Android's safe zone so a circle or squircle mask never clips it. The PNGs are
rendered with resvg in pure Node, so they come out identical on any machine.
Edit the SVG and rerun; don't edit the generated files.

### Design

`design/` holds the multi-artboard design canvas the redesign came from, plus
the `.dc.html` sources it is seeded from.
