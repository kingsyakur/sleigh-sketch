# Sleigh Sketch

A holiday drawing-and-guessing game for 2–10 people, with a solo mode for anyone arriving on their own.

## Run it

Use Node 24 and Netlify CLI 27.17.0 or newer. From this directory:

```sh
nvm use
npm ci
npm run build
netlify dev --offline
```

Open http://localhost:8888. Netlify Dev serves the built frontend from `dist`; rebuild after frontend changes. Running Vite alone does not run the WebSockets or the Blobs store. To play with one computer, create a room, click **Open second player**, enter a different name in the new tab, then start from the host tab.

```sh
npm run typecheck
npm run build
npm test
# With netlify dev running:
node scripts/netlify-smoke.mjs
```

The smoke test finishes a real game, which adds an entry to the local Hall of Fame. Run it against local Netlify Dev, not a public leaderboard.

## How it works

- Netlify Server owns the room state, validates guesses, and rotates drawing turns. WebSockets broadcast ink, undo/clear, guesses, scores and presence. Each player draws twice, with 70 seconds per turn. Guessers earn 100–500 points for speed; artists get 75 points per correct guess.
- The client reconnects to its seat using the room code and an opaque token. A shutdown hook closes sockets with code 1012. Rooms are intentionally ephemeral: if the instance has restarted, players are sent home with an explanation. Use a Free or Personal Netlify plan for the single-instance room design; Pro/Enterprise instances do not share live rooms.
- Netlify Blobs stores one record per completed party, so the Hall of Fame survives idle shutdowns and redeploys. The solo mode fetches a rotating sketchbook from the same server and animates the drawings without live players or bots.

## Submission copy

- **Name:** Sleigh Sketch
- **Theme:** Gifting or games

Bad at drawing? Perfect. Sleigh Sketch is a festive drawing-and-guessing party game for up to ten friends. Pick an elf, share a four-letter room code, then take turns sketching holiday prompts while everyone else races to guess. The fastest guessers score more, the artist earns points for every correct guess, and a confetti podium crowns the party. Playing alone? In Guess the Elf, six hand-drawn doodles appear stroke by stroke, with optional hints and replays.

Netlify Server is the game engine: WebSockets synchronize live ink, guesses, timers, and scores, and reconnecting players recover their seat and canvas when their room is still active. A Netlify Server shutdown hook signals clients to reconnect; Netlify Blobs keeps the Hall of Fame even when the server goes to sleep. The same server delivers the rotating solo sketchbook.
