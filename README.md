<div align="center">

# 💪 MamadOS

**A pixel-art Tamagotchi that lives off my real life — and a PostHog-first product I built end to end.**

Sleep, workouts, meals and water drive a little guy named Beto from *sick* to *Beast Mode*.
Every action is a PostHog event. Every Strava activity changes his body.

[**Live demo**](https://mamados-rouge.vercel.app) · [Event schema](#-the-posthog-event-model) · [Architecture](#-architecture)

![React](https://img.shields.io/badge/React_19-20232a?logo=react) ![Vite](https://img.shields.io/badge/Vite_8-646CFF?logo=vite&logoColor=white) ![PostHog](https://img.shields.io/badge/PostHog-F54E00?logo=posthog&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000?logo=vercel) ![Swift](https://img.shields.io/badge/SwiftUI_+_WidgetKit-F05138?logo=swift&logoColor=white) ![Strava](https://img.shields.io/badge/Strava-FC4C02?logo=strava&logoColor=white)

<img src="docs/desktop.png" alt="MamadOS desktop UI: a retro OS desktop with Beto, stats, a PostHog chart and an event log" width="900">

</div>

---

## ✨ What it is

Beto is a pixel-art guy with four stats — **rest, strength, diet, water** — that decay in real time (~2 points per hour, computed from the last visit). Take care of him and he evolves through **7 stages** (sick → skinny → chubby → fine → buff → ultra → **Beast**), his shirt tears as he grows, and if you neglect him for a month, **he dies**.

It's deliberately a toy. The point is the system underneath: a tiny product with real state, real integrations and a clean, intentional analytics layer.

| | |
|---|---|
| 🛌 **Actions** | Sleep, train, eat healthy, junk food, water — each with its own stat deltas |
| 🍽️ **Meals** | 6 food types (fit, normal, greasy, sugary, training, processed) × 5 portions (snack, breakfast, lunch, dinner, extra) |
| 🏃 **Strava** | Every activity adds strength; a drop in weekly rhythm vs. last week subtracts it |
| 📱 **iOS widgets** | Native interactive WidgetKit widgets: +1 water in one tap, log a meal, see Beto on the lock screen |
| 🔥 **Streaks & Beast Mode** | 14 days with every stat above 70 unlocks the final form |
| ☠️ **Permadeath** | 30 straight days in a bad state and Beto dies (with a tombstone and a "New Beto") |

## 📊 The PostHog event model

I treated analytics as a first-class design problem, not an afterthought. A few decisions I'm happy with:

- **One user, one fixed `distinct_id`** (`beto`) — no identify/alias juggling, so every surface (web, PWA, iOS widgets, Strava webhook) lands on the same person.
- **Server-side capture only.** No autocapture, no session recording, no keys in the client bundle. The API sends everything through PostHog's `/batch/` endpoint, so events fire even when the actual trigger is a widget tap or a Strava webhook with no browser open.
- **Behavioural events + a state snapshot.** Each action emits a semantic event *and then* a `wey_estado` snapshot — always last in the batch, so "latest state" is trivially queryable.
- **A stable contract.** The `wey_estado` property names are frozen, because a downstream widget reads them. Renaming a property is a breaking change.

```text
Actions          wey_durmio · wey_entreno · wey_comio_sano · wey_comio_chatarra · wey_tomo_agua {vaso}
Meals            wey_comio {tipo, porcion}
Integrations     wey_actividad_strava {tipo, minutos} · wey_ritmo_bajo
Lifecycle        wey_cambio_etapa {de, a} · wey_perdio_playera · wey_modo_bestia · wey_murio · wey_nuevo_beto
Snapshot         wey_estado { descanso, fuerza, dieta, agua, chatarra, etapa, playera, racha, nivel }
```

That model makes questions like these a single insight away: *funnel from "sick" to "Beast Mode"*, *does training frequency predict stage?*, *how does junk food correlate with the next 3 days of strength?*, *which weekday do streaks die on?*

## 🏗 Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Web / PWA<br/>React + Vite]
    I[iOS app + widgets<br/>SwiftUI · WidgetKit · App Intents]
    S[Strava<br/>OAuth + webhooks]
  end
  subgraph Vercel
    API[Serverless API<br/>/api/*]
    L[(Pure game logic<br/>src/game/logic.js)]
  end
  R[(Upstash Redis<br/>state + lock)]
  P[PostHog<br/>/batch]
  W -- x-app-token --> API
  I -- x-app-token --> API
  S -- webhook --> API
  API --- L
  API <--> R
  API -- events + wey_estado --> P
```

**Design choices worth calling out**

- **One rules engine, shared everywhere.** `src/game/logic.js` is pure JS with no I/O. The browser runs it for optimistic UI; the server runs the same code as the source of truth. No drift between what you see and what's recorded.
- **Time is a first-class input.** Decay is computed from timestamps, the game loops through every midnight it missed (streaks, weekly resets, Monday rhythm check), and the time zone is pinned (`America/Mexico_City`), tested under both the local zone and `TZ=UTC`.
- **Concurrency-safe writes.** State mutations happen under a Redis lock (`SET NX PX`), so a widget tap and a Strava webhook can't clobber each other.
- **Idempotent integrations.** Strava activities are credited by activity id, so re-syncs and webhook retries never double-count.
- **Native where it matters.** The iOS widgets are real interactive WidgetKit widgets (App Intents, no app launch), talking to the same API. Sprites for the widgets are generated from the web sprite source of truth, so the art never forks.
- **Honest failure modes.** A failed water tap says so and does *not* auto-retry (the endpoint isn't idempotent, and a retry would count twice).

## 🧪 Quality

`npm test` runs three suites: game logic (stages, shirt tearing, streaks, weekly junk reset, death, Strava rhythm), the same logic under `TZ=UTC`, and API tests with mocked Redis, PostHog and Strava (auth, concurrency, webhook validation, prod-only routes).

## 🚀 Run it

```bash
npm install
cp .env.example .env     # everything is optional locally
npm run dev              # http://localhost:5173 — /api is served in-memory, events log to the console
npm test
```

<details>
<summary><b>Environment variables</b></summary>

| Variable | Purpose |
|---|---|
| `APP_TOKEN` | Shared secret sent as `x-app-token` (required in production) |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Upstash Redis (required in production) |
| `POSTHOG_KEY` / `POSTHOG_HOST` | Server-side capture |
| `STRAVA_CLIENT_ID` / `STRAVA_CLIENT_SECRET` / `STRAVA_VERIFY_TOKEN` | Strava OAuth + webhook |

No keys live in the repo. See `.env.example`.
</details>

<details>
<summary><b>iOS widgets</b></summary>

`ios/` is a SwiftUI app + WidgetKit extension (water, food, status) generated with XcodeGen.
Needs Xcode, `brew install xcodegen`, and `ios/Secrets.xcconfig` (copy `Secrets.xcconfig.example`; git-ignored).

```bash
ios/install.sh   # builds, signs with your Apple ID and installs on a cabled iPhone
```

With a free Apple account the build expires after 7 days — rerun the script to renew.
Widget sprites are regenerated with `node scripts/make-sprites.mjs`.
</details>

## 🎯 Why I built this

I wanted a project where the analytics *is* the design — where you can't separate the product from the events it emits. Beto is a silly excuse to practise the real thing: modelling behaviour as events, keeping a stable schema, capturing from the server, and wiring several surfaces (web, native, third-party webhooks) into one coherent picture of a single user.

---

<div align="center"><sub>Built with React, Vite, Vercel, Upstash, SwiftUI and a lot of pixels.</sub></div>
