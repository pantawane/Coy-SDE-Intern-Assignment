# Coy Discover

A mobile-first discovery app for the Coy SDE intern assignment. Browse 30 fictional profiles, pass or like each person once, and see a match only when both people have liked each other. Home is a blank tab. The app opens directly in Discover.

[Part A product recommendations](PART_A.md) · [Part B architecture](PART-B-ARCHITECTURE.md) · [Workflow diagram](Coy-Discover-workflow.svg)

## Run locally

Use Node.js 24 LTS and npm. From the project directory, run:

```sh
npm ci
npm run dev
```

Open [Discover on localhost](http://localhost:3000/discover). Startup creates a SQLite database at `data/demo.db`, seeds the profiles, and privately selects eight accounts that have already liked the viewer. Running the app again preserves the original seed and every saved decision. Fonts and profile illustrations ship with the repo. The demo assumes one viewer and requires no credentials or API keys.

### Open the demo on your phone

Connect the laptop and phone to the same Wi-Fi network. On Windows, run `ipconfig` and find **IPv4 Address** under the Wi-Fi adapter. In the project directory, run `npm run build`, then `npm start -- --hostname YOUR_WIFI_IP`, replacing `YOUR_WIFI_IP` with that address. Open `http://YOUR_WIFI_IP:3000/discover` in the phone’s browser. Keep the laptop awake and the server running while you use the demo.

## Try the feature

1. Open a profile and browse its photos. On mobile, use the expand button next to the name for the bio and interests.
2. Drag the photo right to like or left to pass. A short drag returns the card to its starting position. The labeled buttons work on both desktop and mobile. On desktop, the arrow keys also work while the deck has focus.
3. Like a few profiles. A reciprocal like opens **It’s a match!**. Choose **View matches** to see mutual connections, or **Keep discovering** to continue. Incoming likes remain private until then.
4. Reload the page. Saved decisions stay out of the feed. After the final decision, the empty state links back to Matches.

To repeat the manual demo, stop the server, close the old demo tab, run `npm run db:reset`, then restart the app. Reset recreates the local demo database and its SQLite sidecars. For a deterministic match demonstration, use the isolated browser walkthrough below.

## Backend

The Next.js route handlers run in Node.js and return uncached JSON. SQLite stores the viewer, profiles, directed swipes, and mutual matches. A unique viewer/target constraint enforces one decision per profile. An immediate transaction saves the swipe and any match together. Exact retries use the original request ID and return the committed outcome.

| Route | Example | Result |
| --- | --- | --- |
| `GET /feed` | Open `/feed` | `{"profiles":[…]}` with public profile fields and no incoming-like data |
| `POST /swipe` | `{"profileId":"p1","decision":"like","requestId":"2761ed70-8274-4ca7-aa94-81f574343735"}` | `{"createdMatch":false}` or `{"createdMatch":true,"match":{…}}` |
| `GET /matches` | Open `/matches` | `{"matches":[…]}` ordered newest first |

Generate a fresh UUID for each new decision. Reuse it when retrying that exact decision. A conflicting decision returns HTTP 409. A temporary database lock returns HTTP 503. Following a lost response, the browser retains the pending payload in the current tab and resolves it before fetching the deck again.

## Verify the submission

```sh
npm test
npm run build
npm run typecheck
npm run check:privacy
npx playwright install chromium
npm run test:demo
```

The browser suite uses installed Chrome at its standard Windows path when available. Set `COY_CHROME_PATH` to select another Chromium executable. Run `npm start` after the build to serve the production app locally.

The two service tests cover validation, feed privacy, replay, transaction rollback, and persistence after reopening SQLite. Three browser tests run against the production app and a fresh temporary database per test. They exercise the desktop deck, 360 × 640 layout, emulated touch gestures, conflicting decisions, lost requests and responses, and a final-card match. The walkthrough saves desktop and mobile screenshots under `test-results/`. Mobile verification used Chromium touch emulation. Physical-device testing remains unverified.

## Project layout

- `app/` contains navigation routes, pages, styles and HTTP handlers.
- `features/` contains the gesture surface, swipe controller, network client and match dialog.
- `lib/server/` owns SQLite initialization, queries and atomic writes.
- `scripts/` contains seeding, local reset, the browser bundle privacy check and the optional illustration generator.
- `public/profiles/` contains original illustrated placeholders. `tests/` contains service and browser coverage.
