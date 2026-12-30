# Twilight

**[Play Twilight](https://twilight.chrisawad.com/)** · [Ultimate Games](https://games.chrisawad.com/)

The [GitHub Pages address](https://chrisawad.github.io/Twilight/) also opens the game. If you installed the game under its previous name, open Twilight in the same browser profile to resume your progress and install the new shortcut.

By default, the game waits one second after the last tap to show warnings and line glows. Choose Instant, 0.5 s, 1 s or 2 s under **Settings → Balance check delay**. Moves save immediately.

The last correct move stops the clock and leaves the solved board in place. The win message and **Next puzzle** replace the move controls. Scoring runs in the background. Choose **Standings** to see how you did, or **Set the opening time** to add a public name for your first eligible solve.

An original six-by-six sun and moon logic game for Ultimate Games. It uses React, TypeScript, Vite and pnpm. The board generator runs locally, including offline. The UI has its own celestial artwork, two board palettes, practice problems, explanatory hints, and the collection’s win celebration.

[Puzzle rules and controls](GAME_RULES.md) · [Leaderboard behavior](LEADERBOARD.md) · [Artwork notes and prompt](ARTWORK.md)

## Play locally

Run this command from the game repository root with Docker Desktop running.

```powershell
docker compose up --build -d --wait app
```

Open [Twilight on this PC](http://localhost:4192/). Compose builds the web app, applies the schema to a local D1 simulator, and starts the preview with the API on the same origin. Everything builds without a sibling checkout or remote Cloudflare resources. The first build needs network access to fetch pinned dependencies. To use a different host port, set `$env:GLOW_BALANCE_PORT` before starting Compose.

- The preview starts with an empty leaderboard. Finish a Standard board to make it available in another browser profile. The publisher will not be asked to rank their own board.
- On Wi-Fi, open this PC’s current LAN address on port 4192. Each origin has its own browser identity, game saves and settings. For install and offline features, use localhost on the host machine or a secure HTTPS origin.
- **Install** appears when the game does not detect its own installed web app. Browser support varies. The install dialog includes device-specific instructions when a native prompt is unavailable.
- **Settings** controls board side, Night or Dawn, conflict feedback, row and column highlighting, moon-first input, leaderboard preference, win sound and confetti. By default, a win plays the trumpet fanfare, even offline. Turn on **“You win!” voice** to add the spoken cheer before the trumpets. Turning off **Win sound** mutes both while keeping your voice preference. Confetti is independent and respects reduced motion.
- **Later** keeps a downloaded update pending. Reopen it from Settings. **Update now** saves and reloads. During ranked play and while viewing a solved board, an indicator on Settings lets you open the update prompt when you’re ready.

Use `docker compose stop` to pause the preview while keeping its local scores. Use `docker compose up -d --wait app` to start it again.

## Local development

Use Node.js 24 and pnpm. The project pins pnpm 10.34.9. The app and the separate Worker each have a frozen lockfile.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd --dir leaderboard install --frozen-lockfile
pnpm.cmd dev
```

The development server runs single-player by default. The Docker preview is the place to test the leaderboard. `pnpm.cmd build` type-checks the app and writes the offline bundle to `dist/client`. The build generates a content revision, the cache list, and a scope-specific manifest ID. For a subdirectory build, set `VITE_BASE_PATH` to a path with both leading and trailing slashes, such as `/Twilight/`.

`pnpm.cmd icons` renders the PWA icons from the same SVG symbols as the game. Set `CHROMIUM_PATH` to your Chrome or Chromium executable when it is outside the locations in the scripts. The two private reference screenshots are excluded from the Docker context, Git, the public folder, and the offline cache. Local captures go to `screenshots/preview`.

## Verification

The standalone suites use temporary builds under `tests/results` and loopback servers. They cover real UI input, accessibility, narrow screens, install events, complete and incomplete updates, offline play and recovery. The independent grid index and the local line-completion tests are separate from the shipped puzzle engine.

```powershell
pnpm.cmd test
pnpm.cmd test:seeds 100000
pnpm.cmd build
pnpm.cmd --dir leaderboard test
pnpm.cmd test:browser
node tests/preview-smoke.mjs
```

The smoke check expects the normal preview on port 4192. To retain browser screenshots set `$env:GLOW_SCREENSHOTS='1'`. The Worker Docker build runs the local cf type generator, TypeScript, the SQLite suite, and `cf build`.

### Disposable integration test

Run the following from the same directory. This uses a different Compose project with a temporary in-memory D1 store. The first test requires an empty queue. The second updates a ranked game from one actual Vite bundle to another with that local Worker.

```powershell
docker compose -p glow-balance-qa -f docker-compose.yml -f compose.test.yml down
docker compose -p glow-balance-qa -f docker-compose.yml -f compose.test.yml up --build -d --wait app
pnpm.cmd test:integration
docker compose -p glow-balance-qa -f docker-compose.yml -f compose.test.yml down
```

The tests use loopback port 4193 exclusively for scores. They neither require nor target a public game. The preview on 4192 keeps its separate persistent volume.
