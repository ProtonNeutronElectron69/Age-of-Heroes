# Hosting the online game server

The game itself is a static site on GitHub Pages. Online play also needs the game server in `apps/server`: a small Node program that holds the rooms, runs the rules engine and sends each player only what they may see. It runs as **one instance** and keeps rooms in memory, so a restart loses the rooms; the host's browser then brings each game back by itself (see [When the server restarts](#when-the-server-restarts)). To keep a game for later, the host saves it to a file at any time and resumes it in a new room (see [Saving online games](#saving-online-games)).

## Our server

The published game uses this server, on Render's free plan:

| | |
|---|---|
| Game address (`GAME_SERVER_URL`) | `wss://Age-of-Heroes-server.onrender.com/ws` |
| Health page | <https://age-of-heroes-server.onrender.com/health> |

The health page shows `{"ok":true,"rooms":0}` (or the number of open rooms) when the server is up. After about 15 minutes with nobody connected it sleeps, and the first visit then takes up to a minute while it wakes. If the game cannot reach the server, open the health page first. The server redeploys itself from `main`; after changing `GAME_SERVER_URL`, run **Deploy to GitHub Pages** in GitHub's Actions tab so the published game picks it up.

## Recommendation: Render

[Render](https://render.com) is the simplest fit:

- It builds the server straight from this repository with the included `render.yaml` and `apps/server/Dockerfile`, and redeploys on every merge to `main`.
- It gives the server an HTTPS address with WebSockets (`wss://`), which a page served from GitHub Pages needs.
- The **free** plan is enough to play with friends. A free service sleeps after about 15 minutes with no requests or WebSocket messages; the first visitor after that waits about a minute while it wakes (the game waits with them). While anyone has the game open in a room, their browser sends a small message every 20 seconds, which keeps the service awake. If it sleeps or restarts all the same, the game comes back once it is up (see [When the server restarts](#when-the-server-restarts)).
- For a server that never sleeps, switch the service to a paid instance in the Render dashboard; nothing in the repository changes.

Alternatives that work the same way with the Dockerfile: Fly.io and Railway (both paid, always on). Avoid hosts that run several copies of a service at once or cut connections after a short time, since rooms live in one process's memory.

## Set it up (about 10 minutes)

1. **Create the service.** Sign in to Render with GitHub, choose **New > Blueprint**, pick this repository and confirm. Render reads `render.yaml` and creates the `age-of-heroes-server` web service.
2. **Allow the game's address.** When asked for `ALLOWED_ORIGINS`, enter the address the game is served from, without a path: `https://protonneutronelectron69.github.io`. Several addresses can be given, separated by commas. Leaving it empty lets any website connect, which is fine for testing.
3. **Check it runs.** Once deployed, open `https://<service-name>.onrender.com/health`. It should show `{"ok":true,...}`.
4. **Point the game at it.** In GitHub, open the repository's **Settings > Secrets and variables > Actions > Variables** and add a repository variable `GAME_SERVER_URL` with the value `wss://<service-name>.onrender.com/ws`. Then re-run the **Deploy to GitHub Pages** workflow (or merge anything to `main`). The published game now fills in that server under **Online**.

Players can always type another server address in the **Online** panel (under **Advanced** once one is filled in), so the game also works with a server you run yourself. An invite link from a room on such a server carries its address.

## Running the server yourself

```bash
pnpm install
pnpm server                      # builds and starts it on port 8080
```

or with Docker, from the repository root:

```bash
docker build -f apps/server/Dockerfile -t age-of-heroes-server .
```

```bash
docker run -p 8080:8080 -e ALLOWED_ORIGINS=https://protonneutronelectron69.github.io age-of-heroes-server
```

Settings, all optional:

| Variable | Meaning |
|---|---|
| `PORT` | Port to listen on (default 8080; Render sets its own) |
| `ALLOWED_ORIGINS` | Comma-separated web addresses allowed to connect; empty allows any |

The server answers `GET /health` (any web page may read it: the game's Online panel asks it, which also wakes a sleeping server, and shows whether the server is awake; a browser that blocks the request, as Brave's Shields do, makes the panel open a game connection instead) and takes WebSocket connections at `/ws`. A page served over `https://` can only reach a `wss://` server, so a server on your own machine works with the local dev build (`pnpm dev`, which uses `ws://localhost:8080/ws`) but not with the published site unless it is behind HTTPS.

## When the server restarts

Rooms live in the server's memory, so a restart (an update, a crash, a free service waking from sleep) loses them. The game is not lost:

- The server sends the **host's** browser the whole game as each turn begins, and once more as it shuts down for an update. The browser keeps it.
- When the server is back, the host's browser opens the room again from that copy, under the **same code**. Everyone else's browser keeps knocking and gets their seat back with the secret token it already holds, and the game carries on where it was, by itself. Nobody has to do anything; a game that was mid-turn when the server crashed (rather than shut down) goes back to the start of that turn.
- If the host does not come back within about three minutes, the others go back to the menu, where **Rejoin** tries again later. The host can also choose **Resume last online game** in the Online panel to open the game in a new room, as with a save file.

The saved copy holds each seat as a one-way hash of its token, never the token itself, so the host cannot take anyone else's seat.

## Versions

Every build of the game and of the server carries a fingerprint of the rules it was built from. They must match: a player whose page is older than the server (or a server not yet updated) is told so and offered a **Reload** instead of joining a game that would go wrong. After a merge that changes the rules, the game on GitHub Pages and the server on Render update separately, so for a few minutes one may be ahead of the other.

## Saving online games

The server keeps nothing on disk. Instead, the **host** can save the game at any moment (Save game, during the draft or the battle). The host's browser gets the whole game record, keeps it under Saved games and can download it as a file. The game carries on; close it whenever you like.

To carry on later, on this server or any other:

1. The host chooses **Play online** on the main menu, chooses **Resume from a save file** (or **Host online** next to a saved game) and picks which army is theirs. A new room opens with a new code.
2. The others join with the code and press **This is me** next to their army.
3. Once every army still in the game has its player, the host presses **Continue game**, and play picks up exactly where the save was made.

A save file is the full game record, so whoever has it can see every player's hidden tokens and could predict the dice. That suits games among friends; only the host can download it. The same file also opens as a hot-seat game.

## CPU players

The host can add CPU players to a room in the lobby. The server plays their seats and checks what they do, but leaves the thinking to a player's browser: working out one action takes a fast computer up to a second, now and then several, and a free server has a tenth of a processor. It asks the host's browser, or another player's if the host is not connected or an answer takes longer than 45 seconds. That browser gets only what the CPU's seat may see, and sends back what the CPU wants to do; the rules refuse anything a player in that seat could not do. While no player is connected, a CPU's turn waits.

A player who tampered with their browser could read a CPU's tokens there or make it play badly. Like a save file, that suits games among friends.

## Limits built in

- Up to 4 armies in a game with CPU players (6 with people alone).
- Up to 500 rooms. A room is cleared once nobody has been connected to it for 2 hours, so players can drop out and come back within that time.
- Up to 40 messages a second per connection, and 1 MB per message (enough for the largest custom map).
- Each person gets a secret token for their seat, stored in their browser, so a reload or dropped connection puts them back in the same seat.
- Online games always have a turn timer (15 minutes a turn unless the host picks 5 or 10), so a player who has gone cannot hold up the others for long. Before a game starts, a host away from the lobby for 30 seconds hands the host's role to the next player there.
- A connection that has sent nothing for 60 seconds is closed (browsers send a small message every 20), so someone whose laptop went to sleep shows as away and comes back to their seat when it wakes.
