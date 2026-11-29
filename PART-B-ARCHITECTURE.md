# Coy Part B Discover architecture

This design covers the standalone, mobile-first Discover assignment. Each anonymous browser gets a separate demo viewer and browses one fictional profile at a time, likes or passes, and sees a match only after mutual interest. A blank Home tab sits beside Discover. The eventual submission is a public GitHub repository with a reproducible local demo.

**Implementation notes.** The shipped app opens Discover at the root URL and serves blank Home at `/home`. The initial versioned migration lives in `lib/server/db.ts`, and the private seeder lives in `scripts/seed-data.ts` behind the `scripts/seed.ts` CLI. The fixtures use city locations. The service reads public profiles and matches from SQLite using the shorter column names defined in that migration. The function names below describe responsibilities, several of which share an implementation in the same module. See the [README](README.md) for runnable commands and completed checks.

## 1. Application structure

Use Next.js App Router, React, TypeScript, and SQLite. Keep the UI and HTTP handlers in one application so requests are same-origin and the reviewer can run one server. Run database code in the Node.js runtime. Use React for view and gesture state, CSS transforms for card movement, and SQLite as the durable source of truth. A local SQLite file supports the assessed reload and restart flows. A hosted demo, if added, needs persistent storage attached to the app instance.

- `app/layout.tsx` renders Home and Discover. Below 768px use a fixed bottom tab bar. At 768px and above use a top header. Reserve the mobile bar’s full height, including `env(safe-area-inset-bottom)`, below the scrollable content. Use `100dvh` for the shell, enable viewport-fit cover and allow profile details to scroll so the decision buttons stay reachable at 360 × 640. Home has an empty content area.
- `app/discover/page.tsx` mounts the swipe experience. `app/discover/matches/page.tsx` mounts the match list. Both use shared Discover navigation.
- `app/feed/route.ts`, `app/swipe/route.ts`, and `app/matches/route.ts` expose the three exact API paths. Each exports `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"`. Target an App Router release supporting these exports with Cache Components disabled. Pin the compatible release in the lockfile. Keep SQLite access inside runtime functions so importing a route during `next build` neither opens a connection nor creates the demo database. The Matches screen is at `/discover/matches`. [Route segment configuration](https://nextjs.org/docs/15/app/api-reference/file-conventions/route-segment-config)
- Use `better-sqlite3` and set `serverExternalPackages: ["better-sqlite3"]` in `next.config.ts` to load the native driver on the server. [Next.js external server packages](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages)
- `features/discover/` contains the swipe controller, gesture hook, card, profile details, match dialog, match list, and client API functions.
- `lib/contracts.ts` defines the public request and response types. `lib/server/` contains the viewer configuration, database connection, prepared queries, and discovery service. Mark the server entry points server-only.
- `db/migrations/` and `scripts/seed.ts` own setup. `public/profiles/` contains bundled placeholder or licensed images. Tests use isolated databases and their own fixtures.

The reference videos inform the card movement, action feedback, photo navigation, and desktop controls. The demo uses a distinct Coy design. Photos and identities are fictional. Home stays empty, and the scope is Discover and mutual matches.

## 2. Storage and data invariants

### Profiles

`profiles` stores `id` (stable text primary key), `name`, `age` (integer, at least 18 for these fixtures), `bio`, `location_kind` (`city` or `college`), `location_label`, `photos_json`, `interests_json`, and `sort_order`. Validate seed data so every profile has at least one valid bundled image and a list of interests. Some profiles can have multiple images to demonstrate the gallery. Store the demo viewer as a profile and exclude it from browsing.

### Swipes

`swipes` stores `actor_id`, `target_id`, `decision` (`like` or `pass`), `request_id` (unique UUID), and `created_at`. The primary key is `(actor_id, target_id)`. Both profile IDs are foreign keys. A check constraint prevents self-swipes and restricts decision values. The first committed decision is immutable. Seeded incoming likes use the same table with the candidate as actor and the demo viewer as target.

### Matches

`matches` stores `id`, `profile_a_id`, `profile_b_id`, `created_by_request_id`, and `created_at`. Store a pair in a consistent ID order and enforce that order with a check constraint. Add a unique constraint on the pair. Profile IDs reference `profiles`, and `created_by_request_id` references the unique swipe request ID. The write service creates a match only after observing two directed likes. The swipe and new match commit together.

Enable SQLite foreign-key enforcement on every connection. The swipes primary key supports feed exclusion and reciprocal lookups. The match participant indexes support listing by viewer, sorted by creation time and match ID for a stable order. Use server-generated UTC timestamps and bound SQL parameters.

### Initial setup

- `openDatabase(path) → connection` resolves the database file path, opens it and configures each connection before transactions begin. Apply `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL` and `PRAGMA busy_timeout = 5000` in that order. Check that a file-backed database actually entered WAL mode. Test concurrency with a temporary file. [SQLite pragmas](https://sqlite.org/pragma.html)
- `getDb(path) → connection` in `lib/server/db.ts` caches initialized handles in a typed, process-local `globalThis` map keyed by canonical file path. A hot reload reuses the handle. For an isolated test or direct handler invocation, initialize the schema and seed once before publishing the handle. Close a failed handle and leave its cache entry empty so setup can retry. Test teardown closes and evicts its own handle.
- Startup commands run `tsx scripts/seed.ts && next dev` and `tsx scripts/seed.ts && next start`. Both use the same path as the server. The seed CLI closes its handle before exiting. Its shared setup function is safe to import from the lazy initializer and its CLI entry point runs only on direct invocation. Keep build independent of startup.
- `runMigrations(connection) → void` applies versioned schema changes and records their versions. Complete setup before serving requests.
- `seedDemo(connection) → void` in server-side `scripts/seed.ts` starts an immediate transaction, checks the seed version again under the write lock, and inserts the viewer, 30 or more candidates, private likes and completion marker atomically on first run. Choose incoming likes independently of feed order and generate a fresh UUID for each seeded swipe’s `request_id TEXT NOT NULL UNIQUE`. Shared profile fixtures contain only public fields. A `likedViewer` flag or private assignment list would reveal interests even if the UI never displayed it. Use independent fixtures for tests.

## 3. HTTP contracts

The server resolves an HttpOnly browser cookie to a demo viewer on every request. Each new viewer inherits only the eight incoming demo likes. Restart deletes only that viewer’s matches and outgoing decisions in one transaction. The client sends the target profile ID and decision. Successful and error responses use JSON and `Cache-Control: no-store`. Keep GET requests fresh on both the client and server.

```ts
type Decision = "like" | "pass"

type PublicProfile = {
  id: string
  name: string
  age: number
  bio: string
  location: { kind: "city" | "college"; label: string }
  photos: { url: string; alt: string }[]
  interests: string[]
}

type Match = {
  id: string
  matchedAt: string
  profile: PublicProfile
}

type FeedResponse = { profiles: PublicProfile[] }
type SwipeRequest = { profileId: string; decision: Decision; requestId: string }
type SwipeResponse =
  | { createdMatch: false }
  | { createdMatch: true; match: Match }
type MatchesResponse = { matches: Match[] }
type ErrorResponse = { error: { code: string; message: string } }
```

- **`GET /feed` → `200 FeedResponse`.** Return all unswiped candidates in stable seed order, using profile ID to break ties. The client renders only the first card. An empty list means the viewer has finished the feed. The query looks only for the viewer's outgoing swipes when excluding profiles.
- **`POST /swipe` → `200 SwipeResponse`.** On a new request, return whether that swipe created a match. On an exact replay of the same request ID, return the original outcome. A pass and a one-sided like have the same response shape. A match object is returned only for a confirmed mutual match.
- **`GET /matches` → `200 MatchesResponse`.** Return the viewer's mutual matches, newest first, each with only the counterpart's public profile and the match timestamp. An empty list means the viewer has no matches yet.

### Errors and recovery

- **400 `INVALID_SWIPE`.** Malformed JSON, unsupported decision, missing or invalid IDs, an unexpected field, or a self-swipe. Reject before writing.
- **404 `PROFILE_NOT_FOUND`.** The target is unavailable. Show a short notice and reload the feed.
- **409 `SWIPE_ALREADY_RECORDED`.** A separate request already saved a decision for the same target. Refresh the feed and match data on the next match-view load. Keep the first decision.
- **409 `REQUEST_ID_REUSED`.** The request ID belongs to a different payload. Treat it as a client consistency error, discard that pending operation, and refresh current state.
- **503 `TEMPORARILY_UNAVAILABLE`.** The database remained busy past its bounded wait. Retry with the same request ID for a swipe.
- **500 `INTERNAL_ERROR`.** Return a generic message. Log technical details server-side without exposing private like data. A client with an uncertain result retains the pending request and retries it with the same ID.

## 4. Server functions

### Request handlers

- `getDemoViewerId() → ProfileId` resolves the anonymous browser’s demo ID. Setup ensures this profile exists.
- `parseSwipeRequest(request) → Promise<SwipeRequest>` catches `request.json()` failures and maps empty or malformed bodies to `400 INVALID_SWIPE`. Require a non-null, non-array JSON object whose own keys are exactly `profileId`, `decision` and `requestId`. Accept `like` or `pass` only. Require a string profile ID of 1–128 characters with no leading or trailing whitespace. Accept canonical hyphenated RFC 4122 UUIDs with a version nibble 1–5 and variant nibble 8, 9, A or B, case-insensitively. Normalize the UUID to lowercase before lookup or insert. The client and seed generate v4 UUIDs. Reject a self-swipe before writing.
- `handleFeed() → Response` obtains the viewer, calls `listFeed`, and sends the public response.
- `handleSwipe(request) → Response` validates input and delegates to `recordSwipe`. A typed domain error maps to the associated HTTP status.
- `handleMatches() → Response` obtains the viewer, calls `listMatches`, and returns a fresh match snapshot.

### Queries and public serialization

- `listFeed(viewerId) → PublicProfile[]` selects profiles other than the viewer where an outgoing swipe by the viewer toward that profile does not exist. Sort by `sort_order, id`. The query uses the same ordering whether or not a candidate has liked the viewer.
- `findSwipeByRequestId(requestId) → SwipeRow | null` supports exact replay and detects reuse.
- `findSwipe(actorId, targetId) → SwipeRow | null` gets an existing decision for the pair of directed IDs. Reverse the arguments to check for a reciprocal like.
- `findProfile(profileId) → ProfileRow | null` checks target existence for a new swipe.
- `insertSwipe(viewerId, input, createdAt) → SwipeRow` inserts the first decision and preserves the original request ID and time.
- `insertMatch(viewerId, targetId, requestId, createdAt) → MatchRow` normalizes participant order, writes the unique pair, and links it to the request that created the match.
- `findMatchCreatedBy(requestId) → MatchRow | null` recovers the original success result during an exact replay.
- `listMatches(viewerId) → Match[]` uses separate branches on `profile_a_id = viewerId` and `profile_b_id = viewerId` with indexes on `matches(profile_a_id, created_at DESC, id DESC)` and `matches(profile_b_id, created_at DESC, id DESC)`. Each branch joins the opposite participant. Combine with `UNION ALL` and apply one final `ORDER BY created_at DESC, id DESC`. Canonical distinct participant IDs make the branches disjoint.
- `toPublicProfile(row) → PublicProfile` explicitly selects and shapes allowed fields. `toPublicMatch(row, counterpart) → Match` adds the match ID and time to that public profile. Keep swipe rows and request IDs inside the service.

### Swipe transaction

`recordSwipe(viewerId, input) → SwipeResponse` runs the following steps in one short SQLite write transaction. Use an immediate write transaction to prevent two requests from both treating the same pair as unrecorded.

1. Look up the request ID. Reject a different viewer, target, or decision with `REQUEST_ID_REUSED`. For an exact replay of a pass, return `{ createdMatch: false }` immediately. For an exact replay of a like, look up `findMatchCreatedBy(requestId)`. Return the original public match if found, otherwise `{ createdMatch: false }`. Both replay paths finish the transaction without another insert.
2. Confirm that the target exists. Look up the viewer's previous decision for the target. If another request already saved it, return `SWIPE_ALREADY_RECORDED`.
3. Insert the outgoing swipe. For a pass, commit and return `createdMatch: false`.
4. For a like, look up the reverse swipe. If no reverse like exists, commit and return `createdMatch: false`.
5. If a reverse like exists, insert the match with its unique participant pair and the current request ID. Commit before returning its public fields.

Any database error before commit rolls back the write. If commit succeeds and the HTTP response is lost, replaying the exact request retrieves the first outcome. Separate requests competing for the same target produce one committed decision and one conflict. Match responses always describe a committed match. [SQLite transaction behavior](https://www.sqlite.org/lang_transaction.html) · [SQLite foreign-key enforcement](https://www.sqlite.org/foreignkeys.html)

## 5. Frontend functions and interaction

### Navigation and screen state

- `AppNavigation()` renders Home and Discover as links with an active indicator. `DiscoverNavigation()` exposes the deck and Matches routes. Home renders no feature content.
- `loadFeed(signal) → Promise<PublicProfile[]>` gets a fresh server snapshot. Cancel outdated reads or ignore their results so a slow response cannot overwrite a newer one. `loadMatches(signal) → Promise<Match[]>` does the same for matches.
- `DiscoverScreen()` renders initial loading, retry after a failed load, the active card, or “You’re all caught up.” Put **View matches** in the exhausted state. On first use, show “Swipe right to like or left to pass. You’ll see a match when you both like each other.” Keep labeled Pass and Like buttons available on touch devices as well as desktop. Derive the active card from the head of the available list. Keep the deck controller state separate from photo index and drag position. Announce saved decisions and recoverable errors through an accessible status region.
- `MatchesScreen()` loads on entry, renders loading, retry, empty state, or a newest-first list, and links back to Discover. Each match row uses the counterpart's public profile.

### Card, gesture, and controls

- `ProfileCard(profile)` shows the current photo, name, age, and city or college. It offers a details control for the bio and interests. A broken image falls back to the bundled placeholder.
- `showPhoto(direction)` changes the photo on a clean edge tap or activation of an accessible Previous/Next photo button. A press that becomes a drag suppresses the subsequent click. Photo changes never send a swipe. Keep Left/Right keyboard shortcuts reserved for Pass/Like while the deck has focus. Reset photo index and details when the active profile changes. `openDetails()` and `closeDetails()` only toggle details.
- While the current card is ready, preload `profiles[1]?.photos[0]?.url` in the background using the same image resource the next card will render. Skip missing or already-loaded resources. A slow or failed preload leaves decisions available and uses the bundled placeholder on display.
- `onPointerDown(event)` records the primary pointer and starting coordinates on the ready card, including photo edge tap zones. Explicit buttons and links handle their own activation. Set `touch-action: pan-y` on the swipe surface.
- `onPointerMove(event)` waits until the larger of the absolute x and y displacements reaches 10 CSS pixels. If horizontal movement dominates, lock that axis, call `setPointerCapture(event.pointerId)`, and update translation, rotation and the decision label. If vertical movement dominates, abandon swipe and photo-tap tracking for this gesture and let the browser scroll. A tie stays undecided. Handle cancellation even after capture.
- `onPointerUp(event)` submits a horizontal release at or beyond one quarter of the card width. A shorter horizontal drag springs back. A clean tap may change the photo only if it lands in a photo zone. `onPointerCancel()` clears uncommitted tracking and releases capture.
- `onDecisionKey(event)` maps Left/Right to Pass/Like while the deck is active. Skip repeated events, editable fields, button focus, and open dialogs or profile details. The visible buttons use the same submission function and work independently of gesture support.
- `animateExit(decision)` starts from the current drag offset as soon as a decision is submitted. Button and keyboard decisions start at the centered position. Keep the pending profile mounted until confirmation and exit completion. If the response is slow, hold the card offscreen. A retryable failure cancels the exit and restores the same card with **Retry**. Use a completion fallback and ignore callbacks from stale attempts. Reduced-motion mode settles the visual state immediately.

### Submission and reconciliation

- `submitSwipe(profileId, decision)` verifies the target is still the active card and acquires a synchronous in-flight guard shared by gestures, buttons, and shortcuts. Generate one UUID per intended swipe. Before sending, retain the payload in memory and save it to this tab’s session storage. The selected button or drag direction responds immediately. While awaiting the server, display “Saving like…” or “Saving pass…” and keep the next card inaccessible. Use current state or a ref so fast events cannot bypass the guard before React renders disabled controls.
- `sendSwipe(input) → Promise<SwipeResponse>` posts in parallel with the exit animation. On confirmation, remove the profile from the logical queue exactly once and set the deck status to ready or exhausted. Retire its outgoing visual layer when its exit completes. A mutual match sets `activeMatch` in the same state update. Unlock the next card only after confirmation, exit completion and dialog dismissal. Retryable failures keep the same pending payload and restore the card with inline feedback.
- `retryPendingSwipe()` resends the same payload if a timeout, network failure, or retryable server error leaves the result uncertain. Keep Like and Pass unavailable for that card while the operation is unresolved. A conflict or unavailable profile triggers reconciliation using a fresh feed.
- `restorePendingSwipe() → Promise<void>` is the mount barrier. Strictly `await restorePendingSwipe()` before starting `loadFeed()`, including focus-triggered refreshes. Restore a valid session payload and replay it with its existing ID. Upon confirmed success, retain any returned match for the dialog and clear that operation’s storage entry. A corrupt entry or terminal error also clears the entry. A retryable failure retains it and pauses boot on **Retry**. On a recovery screen the payload alone may be available, so show the status without looking up a card in an unloaded feed. If storage is unavailable, use in-memory retry while mounted. Only the current mount may apply a response.
- `reconcileFeed()` reloads after a conflict and on returning to a focused Discover tab. A same-origin browser notification after save can prompt other open tabs to refresh sooner. Guard against stale reads reintroducing a card already handled on the current screen. A conflicting action from another open tab cannot overwrite a stored decision.
- `MatchDialog(match)` announces “It’s a match!” and offers **Keep discovering** and **View matches**. Trap focus while open, allow Escape, and restore focus to the next card action, end-of-feed control, or navigation as appropriate. The popup belongs to the active screen. After reload, the match remains available in Matches.

Track three independent values: deck status (`loading | ready | error | exhausted`), the pending operation with its visual phase, and `activeMatch: Match | null`. Derive exhaustion from the confirmed remaining queue. On the final reciprocal like, render the exhausted deck behind the dialog. Dismissal clears only `activeMatch` and moves focus to **View matches**. On boot, a recovered match can appear while the first fresh feed is loading. Access the head of the queue only when a profile exists.

## 6. Privacy and failure boundaries

- Serve only the fields in `PublicProfile`. Feed order, labels, and counts are independent of incoming likes. The browser learns about an incoming like only in a successful mutual match response or the mutual match list.
- Seed private incoming likes at initialization. A public repository can contain the seed algorithm and fictional profiles. Keep the generated runtime database and private demo assignments out of Git and the public asset directory.
- Use the server-configured viewer for every query. The single-viewer model is suitable for the assignment's local reviewer demo. If the same instance is exposed publicly, all visitors share the viewer's state. Independent hosted reviewer sessions would require a different identity model.
- On reload, resolve any pending operation before rendering the fresh deck. A definitively invalid request clears the pending entry and offers a fresh feed. A network interruption offers **Retry** and explains “We couldn’t confirm your swipe.” This wording also covers the case where the server saved the swipe just before the connection dropped.

## 7. Implementation order and acceptance checks

1. **Set up the app shell and seed data.** A fresh database has at least 30 complete candidate profiles and several private incoming likes. Running setup again preserves the same database and its swipes.
2. **Build and test the service and routes.** A pass never creates a match, even against an incoming like. A one-sided like stays private. A reciprocal like returns and lists one match. A spent profile is absent on the next feed read. Validate malformed input, unknown targets, self-swipes, request reuse, double submissions, and opposing decisions across connections. Force an insert failure to confirm the whole transaction rolls back. Simulate a lost response and replay its request ID to confirm identical match outcome with one database record.
3. **Connect the deck and match UI.** Check touch thresholds, short and cancelled gestures, vertical scrolling, button and keyboard parity, photo changes, readable status messages, reduced motion, focus restoration, and the final-card empty state. Cover a slow feed response arriving after a swipe and a stale action from a second tab.
4. **Verify persistence and privacy.** Reload and restart using the same database and confirm the feed and match list agree. Compare feed responses for otherwise identical databases with different incoming likes. Inspect the browser payload and rendered UI to confirm no field, badge, or ordering identifies someone as an incoming liker before a mutual match.
5. **Prepare the public repository.** Include pinned project dependencies, setup and seed instructions, development and test commands, the three API examples, and a short walkthrough covering Pass, Like, Match, reload, and the empty state. Provide a new database path for a clean run. Keep real account data and generated database files out of Git.

The assignment defines the tabs, seed minimum, swipe behavior, mutual-match privacy, endpoint paths, persistence, and public repository. This design chooses Next.js with SQLite, an unpaginated feed for the small fixture set, a stable feed order, first-write-wins decisions, and keyboard and photo controls informed by the references. [Next.js Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)

## 8. Reviewer walkthrough and sign-off

After the documented install, `npm run dev` should initialize a fresh local database and open the app to a usable state. The README links directly to Discover and identifies the blank Home tab. The normal demo keeps its private incoming likes independent of feed order. For a repeatable assessment, `npm run test:demo` should launch the same application against a new temporary database and drive the visible controls with a browser test. The runner owns a small set of known decisions among 30 complete candidates. The normal demo uses its own database and seed. The following are acceptance criteria for the build.

1. **First visit.** At a 360 × 640 mobile viewport, a first-time user can read the name and age, find the labeled actions, and reach profile details without horizontal scrolling. On desktop the same decisions work by clicking. A tap to change a photo and a short or cancelled drag each produce zero swipe requests.
2. **Three decisions.** In the isolated walkthrough, pass a candidate who privately liked the viewer, like a candidate who did not, then like one who did. The first two actions advance normally and show zero matches. Only the third opens “It’s a match!” with the correct person. The Matches view then contains exactly one entry.
3. **Slow connection and reload.** Delay the response and double-tap Like. The UI immediately acknowledges the tap and keeps the next card locked. Drop the response after commit and reload in the same tab. The replay uses the same ID, shows the confirmed outcome, and leaves one decision and at most one match. Run the complementary case where the first request never reached the server.
4. **Completion.** Refresh, then finish the remaining deck. Each previously decided profile stays out of the feed. The final decision leads to the empty state, including when the final card creates a match. **View matches** remains usable, and reopening the same database preserves the final state.
5. **Privacy evidence.** Run the same public profiles and outgoing decisions against two isolated databases whose incoming likes differ. Before mutuality, the feed bodies and order must be identical, both match lists empty, and passing either candidate must yield the same public result. Check the normal browser bundle and public assets for embedded private seed assignments. Run this alongside the API, concurrency, and rollback checks in section 7.

### Build and reset checks

- In the production build test, use a fresh database path. Run `next build` and verify the file was never created. Then exercise startup twice and hot-reload the database module against the same path. Verify one seed run, one handle per process and path, and preserved swipes.
- After a clean production build, run an automated client-bundle check over all emitted chunks and source maps in `.next/static/`. Fail for missing build output, private seed-module markers or test-only private assignment identifiers. Include a deliberately contaminated artifact as a positive control, and keep the clean-artifact control. Public profile IDs can legitimately appear in the browser. Also enforce the server-only import boundary and compare the two public feeds from the privacy test.
- Provide `npm run db:reset` as a local CLI for the stopped demo. Resolve the exact project-local demo database and its `-wal` and `-shm` siblings. Reject paths outside the demo data directory and symlink escapes. Remove only those exact files, then run the same migrations and seed used at startup. Run the demo in a fresh tab after reset to avoid replaying a pending operation from a previous demo. Verify that a neighboring unrelated database survives reset. The HTTP interface exposes only the three application routes.
- Exercise empty/malformed JSON, extra keys, whitespace IDs, overlong IDs, incorrect UUID versions/variants, exact pass replay and exact like replay. For matches, test both participant positions with equal timestamps and verify the final ID tie-break order.
- In a delayed-response browser test, assert the card exits once from its release position, the next card stays locked, and a failed save restores the original card. During reload recovery, assert the first feed request starts after the replay resolves. Test vertical and diagonal gestures over the photo zones, reduced motion, the last-card match dialog, and fixed navigation at 767px and 768px.
- The repository’s `.gitignore` covers SQLite files, sidecars and local environment settings. The accompanying [Part A write-up](PART_A.md) explains the two product recommendations.

For submission, record the actual setup commands, automated test results, and a short real-phone swipe check in the README. A clean checkout should reproduce the walkthrough without credentials, a paid service, or knowledge of who privately liked the viewer.
