# flipDraw

Collaborative drawing game in JavaScript and Firebase.

When you load the page and select a player role, js appends a firebase id and a player role to the url. You can text the url to a friend and the page will load as the opposite player. The draw player draws the word on the screen and the drawing strokes are relayed to the guess player in svg format through firebase. The guess player can see the strokes appear and uses the letter tiles available to spell out the name of the object being drawn on both screens.

![screenshots of the dual screen demo](screenshot.png)

## Requirements

- [Bun](https://bun.sh) >= 1.3

## Setup

Install dependencies:

```sh
bun install
```

Create your Firebase config by copying the template and filling in your Project
settings ([Firebase console](https://console.firebase.google.com/) → Project
settings → Your apps):

```sh
cp src/firebase.config.example.js src/firebase.config.js
```

Enable the **Google** sign-in provider and the **Realtime Database** in the
Firebase console.

## Development

Local development uses the Firebase emulators (the app connects to them
automatically on `localhost`). Start them in one terminal:

```sh
firebase emulators:start --only auth,database --project demo-flipdraw
```

Then start the app:

```sh
bun run dev
```

Compiles `src/scss` → `src/css` and serves at http://localhost:3000. Sign in
with the emulator's fake Google accounts ("Sign in with Google" → *Add new
account*), which lets you play both seats from one browser.

> The emulator connection lives in `src/firebase.config.js` and only activates
> on `localhost` / `127.0.0.1`, so production builds are unaffected. The
> database emulator is a Java process, so it needs a JDK the installed
> `firebase-tools` supports (v16 wants **Java 25+**).
>
> The database namespace comes from `databaseURL`, and the emulator refuses a
> namespace that is not a valid project id (lowercase letters, digits and
> hyphens) — it answers `403` on the socket. Keep placeholders like
> `your-project`, not `your_project`.

## Build

```sh
bun run build
```

Writes a static production bundle to `build/` (the directory `firebase.json`
deploys to Firebase Hosting).

## Test

Unit/component tests (offline):

```sh
bun test
```

They cover `NewGame` (renders), `Letters` (board build, guess assembly, drop
guard) and `App` (joining, role-gated subscriptions, listener cleanup), with
Firebase and Paper mocked.

Emulator-backed tests (require the Firebase CLI and a suitable JDK):

```sh
bun run test:rules       # database security rules
```

End-to-end test (Playwright drives two players through a full round + rematch;
it starts the dev server and the emulators itself, using the installed Chrome):

```sh
bun run test:e2e
```

All of the above run in CI on every push and pull request
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## Security model

The guesser never learns the word, and no client can award itself a win — but
this variant does it **without any server-side compute**, so it runs on the free
Firebase plan.

**The drawer's browser is the authority.** In place of Cloud Functions, the
drawer's client (which owns the word anyway) does three jobs:

- picks the word at the start of a round and publishes `currentAnimal` plus a
  scrambled `letters`;
- judges the guesser's submission (`guesses/{uid}`) — completing the round, or
  clearing a wrong guess;
- performs a rematch: a new word and a swap of the two seats.

**Security rules** ([`database.rules.json`](database.rules.json), wired into
[`firebase.json`](firebase.json)) are what keep that honest:

- authentication is required, and a game is create-once — the creation payload
  may not carry the authoritative fields at all;
- **`currentAnimal` is readable and writable only by the drawer**, and only the
  drawer may write `letters`, `completed` and `winner`. A guesser may submit its
  own guess and read `letters`, but can neither read nor write the word;
- **seats are claimed exactly once**, and a joiner must take the side *opposite*
  the creator — so a guesser cannot promote itself to drawer to read the word,
  and a stranger with the invite link cannot claim the drawer's seat;
- the drawer (and only the drawer) may move seats, which is how the rematch
  swaps sides;
- writes are capped (guess/word length, path length, canvas size) and stroke
  writes are coalesced, so a client cannot cheaply flood the database.

**What this trades away:** the outcome is decided by a *client* — the drawer's
browser — rather than a trusted server. A hostile drawer could lie about it
(they could always see the word); a hostile guesser still cannot learn the word.
To have the outcome enforced by a trusted server, use the **`server-side-model`
branch** (Cloud Functions, needs the Blaze plan).

**Not yet in place:** App Check (needs a reCAPTCHA site key and enforcement in
the console), rate limiting, and a cap on the number of strokes per round.

### Deploying

```sh
bun run build
firebase deploy --only database,hosting
```

No Cloud Functions are deployed, so the free (Spark) plan is enough.

## Tooling notes

- Bundling and the dev server use **Bun**'s built-in bundler and HTML entry point
  (`bun ./index.html`, `bun build ./index.html`).
- Styles are written in Sass and compiled with the `sass` CLI.
- Firebase uses the modular **v9+ API** (`firebase/app`, `firebase/auth`,
  `firebase/database`).
- `react-dragula` is unmaintained. It's only used for the letter-tile dragging in
  `src/Letters.js` and is a good candidate to replace with a maintained library.
- `src/global-shim.js` aliases Node's `global` to `globalThis`. react-dragula's
  legacy dependency chain (`dragula` → `crossvent` → `custom-event`) references
  `global`, which Bun's bundles (unlike CRA's old webpack build) don't provide.
