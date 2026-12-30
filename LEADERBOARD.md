# Twilight leaderboard

The browser and Worker both consume the same [Queens leaderboard source revision](https://github.com/chrisawad/Queens/tree/82aec5c8240d3872f0d31de8b3ae8fd65a8d23a9/src/leaderboard). Both manifests and both lockfiles pin the GitHub subdirectory. Changing the package requires reviewing the new revision, updating both targets and rerunning the score and queue tests.

## Public game

[Twilight](https://chrisawad.github.io/Twilight/) uses its own Worker at `https://glow-balance-leaderboard.soft-fire-b77a.workers.dev`. The GitHub Pages workflow uses the repository variable `GLOW_BALANCE_LEADERBOARD_API` and publishes only `dist/client`. Its artifact test intercepts requests locally.

To release Worker changes, use the project cf CLI in `leaderboard/` with the production `GLOW_BALANCE_D1_ID` for `glow-balance-scores` and `GLOW_BALANCE_GAME_ORIGINS=https://chrisawad.github.io,https://twilight.chrisawad.com`. Check the database identity and pending migrations, then check both bindings with `cf deploy --dry-run --no-provision` before `cf deploy --no-provision`. The Pages workflow does not deploy the Worker.

The game keeps its existing browser namespace, Worker and D1 database across the Twilight rename. The Pages path determines the installation scope. The browser origin and storage keys identify local progress, settings and the leaderboard player.

## Local isolation

The app talks to its own Worker through `/api/leaderboard`. nginx forwards the six protocol routes. The simulator runs `cf dev` in the internal container after the **local** D1 migration. The preview has no starter boards. Its Compose volume keeps the local scores between restarts. No sibling game, remote Worker, or production D1 binding is needed.

| Item | Twilight value |
| --- | --- |
| Browser namespace | `glow-balance` |
| Generator | Version 1, uint32 seeds |
| Worker | `glow-balance-leaderboard` |
| Local D1 binding | `DB`, database name `glow-balance-scores` |
| D1 simulator ID | `00000000-0000-4000-8000-000000004192` |
| Preview | [localhost port 4192](http://localhost:4192/) |
| Disposable integration service | Loopback port 4193, separate Compose project and in-memory store |

The ID above belongs only to the local simulator. The typed Worker configuration reads `GLOW_BALANCE_D1_ID` and `GLOW_BALANCE_GAME_ORIGINS`. Do not supply live credentials for local tests. The project uses Cloudflare's **cf CLI**. An ordinary standalone Vite build with no `VITE_LEADERBOARD_API` is single-player.

## How a puzzle reaches ranked play

1. On a new game the browser stores a request ID before asking the shared client to check for an unplayed board. With a remembered public name it can begin directly. A new player may enter a name or play Standard. A dropped response can be retried using the original request ID.
2. Standard runs on the browser clock, starting at the first move or hint. The standard timer pauses when the game is hidden or explicitly paused. The common package tracks the first run by seed. Solving promotes the board, including a board completed with a hint. Only the original publisher's eligible first solve can set the opening time. On the completed board, players without a saved public name can expand **Set the opening time** or continue without posting it. Promotion, verification and retries leave the solved tiles visible.
3. The shared queue excludes your own boards and previously attempted boards. Turn off **Play leaderboard first** to make new games Standard. The mode control still offers ranked games manually. When the queue is empty or the connection is unavailable, Standard is playable immediately.
4. Ranked time starts on the server. It continues across resets, tab changes, mode switches, reloads and updates. It ends when the server receives a valid finish. If the network is down at the last move, the official time includes the wait until a valid submission reaches the server. Retries use the same attempt. They cannot create a second score.
5. A confirmed hint forfeits the ranked time or the Standard opening time. Canceling the warning has no effect. A history replay opens a separate practice save and cannot post. Failed submissions are stored separately by run ID. A reconnect can sync an earlier solve while preserving the current game.

## Verification and privacy

The **cells** proof is a row-major array of 36 numbers. A sun is 1 and a moon is 2. The Worker regenerates the puzzle for the server's seed and validates the full answer with the same rule checks as the client. Both opening and ranked scores must pass. The shared protocol also allows a board-only promotion with a valid seed and no score or proof.

Public standings display names and times. The common client uses a browser-scoped identity from IndexedDB. The local D1 store keeps its digest, board identities, attempt times and accepted proofs. Clearing site data loses browser identity and personal history access. Browser identity, timing and validation cannot establish that a person solved the puzzle unaided.

The top-bar **Share** button shares [Twilight](https://twilight.chrisawad.com/) on the public site. **Challenge** adds the leaderboard fragment for the selected board to the link and QR code. The redirect preserves that fragment and the dashboard launch marker. Local previews use their own address. A localhost URL works only on that computer. Open the preview using its Wi-Fi address before sharing with another device on the same network.

## Running integration tests

Use the [local test instructions](README.md#verification). The suite uses two independent players and a public challenge visitor, then a fresh player for a ranked PWA update. It tests a cold empty queue, automatic and manual play, a submitted invalid proof, lost replies after writes, duplicate protection, hints, replay, history, settings, offline sync and a real service-worker version change. Keep the test project and preview separate. No deployed endpoints participate.
