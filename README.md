# Coy Discover

**Live demo** · [https://coy-sde-intern-assignment-n9ym.onrender.com/discover](https://coy-sde-intern-assignment-n9ym.onrender.com/discover)

> **First visit after inactivity:** This demo runs on Render’s free tier. If you see the Render loading screen, please keep the tab open for about **50 seconds to 1 minute** while the website starts.

Coy Discover is a standalone, mobile-first swipe and match app for Part B of the Coy SDE Intern Assignment. It opens in **Discover** with one profile card at a time. The **Home** tab is intentionally blank. You can try the entire flow on a phone or laptop without creating an account.

## Try the matching flow

1. **Explore a card.** Browse the photos. On mobile, open the profile details to see the bio and interests. Each of the 30 fictional profiles also has a name, age and city.
2. **Make a decision.** Swipe the card right to like or left to pass. You can also use the **Like** and **Pass** buttons. Each saved decision removes that profile from your deck, including after a refresh.
3. **Find a mutual like.** Eight of the 30 profiles have already liked the demo viewer. If you like one of those eight, **It’s a match!** appears and you can open **Matches** or keep discovering. Other likes stay private. Liking all 30 on a fresh deck gives you exactly eight matches.
4. **Review or replay.** After the final card, the empty state links to your matches. To try again at any point, choose **Restart my demo** in Discover or Matches and confirm. You get all 30 cards back and an empty Matches list. The same eight profiles still like you.

### Where progress is saved

A browser cookie identifies your demo viewer. SQLite stores that viewer’s swipes and matches. Tabs in the same browser profile share progress. Another browser or device starts its own deck, and restarting your demo affects only your viewer. Each viewer inherits the same eight incoming likes selected when the database was created.

- **Local server:** The default database is `data/demo.db`. Returning in the same browser preserves your progress across page reloads and server restarts.
- **Hosted demo:** Reloading preserves progress while the instance is running. Render Free discards local files when the service spins down, restarts or redeploys. After that, the app creates a fresh demo database. [Render free service limits](https://render.com/docs/free#local-files-lost-on-redeploy)

## Run locally

Install Git and Node.js 24 with npm. From a terminal, run:

```sh
git clone https://github.com/pantawane/Coy-SDE-Intern-Assignment.git
cd Coy-SDE-Intern-Assignment
npm ci
npm run dev
```

Open [Discover on localhost](http://localhost:3000/discover). Startup creates and seeds SQLite automatically. You don’t need an environment file, API key or external database. Leave the terminal running while you use the app. Press **Ctrl+C** to stop it.

**To open your local build on a phone**, connect both devices to the same Wi-Fi. Stop the running server and run `npm run dev -- --hostname 0.0.0.0 --port 3000`. Find the laptop’s Wi-Fi IPv4 address (`ipconfig` on Windows), then open `http://<laptop-ip>:3000/discover` on the phone. For example, a laptop at `192.168.1.42` serves the app at `http://192.168.1.42:3000/discover`. If it times out, check that the network allows devices to reach each other and that the laptop firewall allows Node.js on that private network.

## Commands

Run these from the repository root after `npm ci`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server with live updates. |
| `npm run build` | Compile the production app. |
| `npm start` | Serve the production build locally. Run the build first. |
| `npm test` | Run the backend tests for matching, validation, retry handling and SQLite persistence. |
| `npm run typecheck` | Check TypeScript types. |
| `npm run check:privacy` | Check the built browser assets for private seed and server-write markers. Run the build first. |
| `npm run test:demo` | Run the Playwright walkthroughs against the production build using temporary databases. |
| `npm run db:reset` | Recreate the **entire local demo database** and select eight incoming likes again. This clears every local visitor’s progress. Stop the server first, then restart it and open a fresh tab. |

For the browser suite, run `npm run build`, then `npx playwright install chromium` and `npm run test:demo`. The suite covers mobile gestures, a lost swipe response, competing decisions, a final-card match and independent visitor restarts. It saves desktop and mobile screenshots under `test-results/`.

## How the backend works

The app uses Next.js App Router, React and TypeScript. Node.js route handlers read and write SQLite through `better-sqlite3`. Each request uses the viewer identified by the server-issued cookie. When testing the API directly, keep the cookies from the first response and send them with subsequent requests.

| Endpoint | Behavior |
| --- | --- |
| `GET /feed` | Returns unswiped profiles with public card details. Incoming likes stay on the server. |
| `POST /swipe` | Accepts a profile ID, a decision (`like` or `pass`) and a UUID request ID. Returns `createdMatch` and includes the match details only when interest is mutual. |
| `GET /matches` | Returns the current viewer’s mutual matches, newest first. |
| `POST /demo/restart` | Clears the current viewer’s matches and outgoing decisions in a single transaction. |

The server saves each swipe and any resulting match together. If the response is lost, the client retries with the original request ID. That returns the saved outcome and prevents duplicate matches.

The [route handlers](app/), [database and matching logic](lib/server/), [swipe controls](features/) and [automated tests](tests/) are the main code entry points. For the broader design, see the [Part B architecture](PART-B-ARCHITECTURE.md) and [workflow diagram](Coy-Discover-workflow.svg).
