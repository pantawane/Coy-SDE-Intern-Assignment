# Coy Discover

A mobile-first discovery app for the Coy SDE intern assignment. Browse 30 fictional profiles, pass or like each person once, and see a match only when both people have liked each other. Home is a blank tab. The app opens directly in Discover.

[Part A product recommendations](PART_A.md) · [Part B architecture](PART-B-ARCHITECTURE.md) · [Workflow diagram](Coy-Discover-workflow.svg)

## Recruiter quick start · Open Discover on a phone

Open [the live Discover demo](https://coy-sde-intern-assignment-n9ym.onrender.com/discover) on your phone or laptop. Each browser starts with its own deck and empty Matches list. No login is required. To run locally, follow the steps below.

**1. Start the app on your laptop.** Install Git and Node.js 24 LTS with npm. Clone the repository using a GitHub account with access if prompted. If you already have the project, open its folder and start at `npm ci`.

```sh
git clone https://github.com/pantawane/Coy-SDE-Intern-Assignment.git
cd Coy-SDE-Intern-Assignment
npm ci
npm run build
npm start -- --hostname 0.0.0.0 --port 3000
```

Leave that terminal running and keep the laptop awake. Open [Discover on the laptop](http://localhost:3000/discover) to confirm startup. For subsequent sessions, rerun the last command. The app itself requires no account or API key.

**2. Find your laptop’s Wi-Fi IPv4 address.** On Windows, run `ipconfig` in a second terminal and look under **Wireless LAN adapter Wi-Fi → IPv4 Address**. On macOS, open **System Settings → Wi-Fi → Details → TCP/IP**. On Linux, run `ip -4 addr` and use the address on the active Wi-Fi interface.

**3. Open Discover on the phone.** Connect the phone to the **same Wi-Fi** as the laptop. In Safari or Chrome, enter `http://<laptop-Wi-Fi-IP>:3000/discover`. For example, if your laptop shows `192.168.1.42`, enter `http://192.168.1.42:3000/discover`. Substitute your own address. On a phone, `localhost` points back to the phone itself.

If the laptop page works but the phone times out, check that both devices are on the same network, that the network permits devices to communicate, and that the laptop firewall allows the Node.js server on that trusted private network.

## How matching works · 8 of 30 already like you

Each browser gets its own anonymous viewer, identified by a persistent cookie. On first startup, the server creates **30 fictional profiles**, randomly chooses **8 distinct profiles**, and saves a Like from each of those eight toward you. Your Matches list starts empty because you have not liked anyone yet. The identities of the eight stay private.

- **Swipe right on one of the eight:** both Likes now exist. You see **It’s a match!** and that person appears in Matches.
- **Swipe right on any of the other 22:** your Like is saved. The deck advances and your match count stays the same.
- **Swipe left on anyone:** the profile leaves the deck and you receive no match.

On a fresh demo, liking all 30 yields **exactly 8 matches**. Passing some of the eight gives you fewer. Your phone and laptop have independent progress. Tabs in the same browser profile share progress.

## Restart or reset the demo

**To restart just your demo**, select **Restart my demo** in Discover or Matches and confirm. This restores all 30 cards, clears your matches, and keeps the same eight incoming likes. Other visitors keep their progress.

**To continue where you left off**, reopen the same link in the same browser. SQLite stores the incoming Likes, your decisions and your matches in `data/demo.db` on the laptop. Closing the phone browser or restarting the server tomorrow preserves those results.

**For a full local database reset affecting all demo visitors**, stop the server with **Ctrl+C** and close the old app tabs on both devices. From the project folder on the laptop, run:

```sh
npm run db:reset
npm start -- --hostname 0.0.0.0 --port 3000
```

Reset erases this local demo’s previous swipes and matches. Open the phone URL in a fresh tab. You should see **30 available profiles, 0 matches, and 8 newly selected private incoming Likes**. Some profiles may be selected again by chance. The existing production build can be reused.

## Try the feature

1. Open a profile and browse its photos. On mobile, use the expand button next to the name for the bio and interests.
2. Drag the photo right to like or left to pass. A short drag returns the card to its starting position. The labeled buttons work on both desktop and mobile. On desktop, the arrow keys also work while the deck has focus.
3. Like a few profiles. A reciprocal like opens **It’s a match!**. Choose **View matches** to see mutual connections, or **Keep discovering** to continue. Incoming likes remain private until then.
4. Reload the page. Saved decisions stay out of the feed. After the final decision, the empty state links back to Matches.

For a repeatable demonstration with known match outcomes in an isolated database, use the browser walkthrough below.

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

The two service tests cover validation, feed privacy, replay, transaction rollback, and persistence after reopening SQLite. Four browser tests run against the production app and a fresh temporary database per test. They exercise the desktop deck, 360 × 640 layout, emulated touch gestures, conflicting decisions, lost requests and responses, a final-card match, and independent reviewer restarts. The walkthrough saves desktop and mobile screenshots under `test-results/`. Mobile verification used Chromium touch emulation. Physical-device testing remains unverified.

## Project layout

- `app/` contains navigation routes, pages, styles and HTTP handlers.
- `features/` contains the gesture surface, swipe controller, network client and match dialog.
- `lib/server/` owns SQLite initialization, queries and atomic writes.
- `scripts/` contains seeding, local reset, the browser bundle privacy check and the optional illustration generator.
- `public/profiles/` contains original illustrated placeholders. `tests/` contains service and browser coverage.

