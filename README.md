# Age of Heroes

A turn-based 3D tactics game for 2 to 6 players in the browser. Heroes and squads from every era and myth fight on battlefields built from stacked hex pieces. Sabre-tooth cats, samurai, musketeers, knights, World War 2 riflemen, robots, dragons, undead and angels can all share one battlefield.

**Play it:** <https://protonneutronelectron69.github.io/Age-of-Heroes/>, published from `main` on every merge. Online play uses our game server on Render; its health page is <https://age-of-heroes-server.onrender.com/health> (see [docs/HOSTING.md](docs/HOSTING.md)).

## What's in the game

- **Deep rules:**
  - Life and wounds;
  - a points-budget draft, with the battlefield and every start zone to look over before and during it;
  - height bonuses, falling, engagement and zone of control (a figure beside an enemy gets one free step; every further step there draws a strike);
  - strict 3D line of sight: an attack needs a fifth of the target's body in sight, and shields and weapons block the view but cannot be hit;
  - special abilities on every unit;
  - glyphs: face-down tiles scattered on the battlefield, picked up by ending a turn on them and used in your turn (stat boosts, healing, resurrection, wounds, cancelling, and two traps);
  - battle scoring: points for the enemy figures you destroy, shared by the wounds each player dealt, less 0.8 of the points of your own that fall. The game ends when one army is left, or at a round limit or point goal if you choose one, and the best score wins.
- **72 original units** in 9 factions of 8: 32 heroes and 40 squads, 32 ranged and 40 melee. Some figures cover 2 to 4 hexes.
- **Turns driven by secret tokens:** each player hides numbered activation tokens (one for every two cards in their army, rounded up) and a bluff on their units, rolls for initiative, then takes a turn for each token. The tokens stand on the cards round the table: yours show their numbers, the others' only once revealed.
- **Facing:** every figure looks one way. An attack needs its target in front of the attacker, a melee unit attacking from behind rolls 2 more dice, and R turns a figure before or after it moves. A figure's move can be made in pieces, until it attacks.
- **Graphics, High or Low** (Display): High adds soft shadows, sparks and dust in fights, sharper terrain with rippling water and flowing lava, tiles in slightly different shades with grass tufts and pebbles, soft ambient occlusion where things meet the ground, a faint glow on lava, glyphs and markers, and more detailed figures with an outline glow in their player's colour; Low is plain and quick.
- **3D battlefields** with ten terrain types, bridges, overhangs and scenery, a figure's-eye camera, and nine premade maps, one with a castle to storm: walls to walk along, a gate that opens only from inside, and ladders. Tiles, scenery and figures come in a detailed look, textured and painted like plastic pieces, with bold or soft outlines (Display), or the classic flat colours (Display, or the B key).
- **Map editor:** build, save, export and import your own maps, and play on them. It finds and removes problem pieces, erases with a dragged box, joins pieces side by side into bridges (Shift+click) and can scatter terrain and scenery at random.
- **Play against the CPU:** up to four armies, any mix of people and CPU players, on one device or online. Each CPU drafts a kind of army (balanced, melee, ranged, squad or hero heavy, or random) and has a behavior (balanced, aggressive, defensive, opportunist, or a surprise). It uses high ground, hides from archers, and sees only what a player in its seat would. On Easy it makes mistakes, and on Hard it drafts with 15% more points; its units always play as their cards say. With three or more armies, it leans towards attacking a player who is far ahead. It points out each move and attack before making it, at a pace you choose, the camera goes to each figure as it acts (or stays yours, under Display), and Pause CPUs holds them while you look round.
- **Hot-seat play** on one device, with a pass-the-device screen for the secret tokens; the initiative dice throw by themselves.
- **Online play:** room codes and invite links, each device sees only what its player may see, reconnecting, spectators, and an authoritative server. Online games have an open draft (everyone picks at once, each unit once), initiative that waits for every player's roll, a turn timer (15 minutes unless the host picks another), a dot by each name for who is connected, a "Your turn" alert when the game's tab is in the background, and pings: press P to point at a spot for everyone. The Online panel wakes the server and says whether it is up; a server restart brings the games back by themselves.
- **Saved games:** named saves, save files, and online games the host can save and resume later.
- **A gaming table** under the board, in three styles, each in its own room at High (a tavern with a crackling fire, a game room under a chandelier, a hobby workshop), with decorations wherever they fit and every unit's card laid out round it and destroyed figures stood on their cards. Figures hop from hex to hex, can be dragged to where they should go, and the chosen figure jumps when you press H, so you can find it.
- **3D dice:** an attack on or by your figures fills the screen, and any other rolls on a small dice board below the fight, with both units' cards, and their models standing at the ends of a felt dice tray. The light red attack dice are thrown in from the attacker's side and the light blue defense dice from the defender's, bouncing off the walls and knocking each other about. For initiative, each player throws a d20 in their own colour into the same tray. Choose the full scene, dice only or none under Display.
- **3D figure models** for all 72 units on the board, in three colour schemes, or tokens that show what line of sight checks: each figure's body and gear as boxes (Display, or the T key). Every unit also has a detailed, painted model for the detailed look.
- **A play screen that follows the action:** the camera glides to the acting unit once it has finished moving (panning, turning and zooming can each be switched off under Display), resting the pointer on another unit shows its card beside the acting unit's, the hexes a figure can reach are outlined with the path to the one under the pointer, the board is framed between the side panels, and a middle click on a hex shows its terrain, elevation and rules.
- **Music and sound effects:** menu, play, battle and victory music that blends from mood to mood, and sounds for hops, splashes, attacks, dice, wounds and more, each with its own on/off box and volume (open licences; see [docs/CREDITS.md](docs/CREDITS.md)).
- **Main menu in four styles** (War Table, Atlas, Banner Hall and Hex Command), each fitting a landscape window without scrolling, a **unit gallery** of every card, filterable and sortable, with each unit's 3D model to turn and zoom, a **map gallery** to look round every battlefield before choosing it, an **interactive tutorial** (six short lessons on small battlefields, then three advanced ones on castles, flying and big figures, at the top of How to play), **How to play** (a short guide to the rules, with an example unit card; also behind the round "?" in the corner of the menu, the draft and the play screen), and a **Quick battle** that drafts random armies on a random premade map and starts at deployment. The draft filters and sorts its cards like the unit gallery.

**Keys in play:** WASD pans the map, 1 to 4 pick a squad's figures, E opens and closes eye view, H makes the chosen figure jump so you can find it, Space ends the turn, R turns the chosen figure, before or after it moves (Shift+R the other way), or a multi-hex figure being placed, C folds or opens the unit card, N shows every name tag, only the one under the pointer, or none, T switches between figure models and tokens, B between the detailed and classic looks, Escape cancels choosing where to aim a blast, and online, P pings the spot under the pointer. A middle click on a hex shows its terrain. The **Keys** tab of the play screen's drawer lists them all.

**Design pages:** add `?cards` to the address to see every unit card, `?models` to see every figure model lined up on a board, with their fit to their bases, and `?dice` to roll the attack show with any two units and any number of dice, or initiative for 2 to 6 players.

The rules are in [docs/RULES.md](docs/RULES.md). Where the game stands and what's next are in [docs/PLAN.md](docs/PLAN.md), and how it got here in [docs/HISTORY.md](docs/HISTORY.md).

## Documentation

| Document | For |
|---|---|
| [docs/RULES.md](docs/RULES.md) | The full rules, which the engine implements |
| [docs/PLAN.md](docs/PLAN.md) | Status, what's next, what to know before a change, and design decisions: the hand-off between sessions |
| [docs/HISTORY.md](docs/HISTORY.md) | What each phase and pull request built, and why |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the code is organised and how a game flows through it |
| [docs/CONTENT.md](docs/CONTENT.md) | Adding units, abilities and maps, and the rules the tests enforce |
| [docs/CREDITS.md](docs/CREDITS.md) | The music and sound effects, their makers and licences |
| [docs/TESTING.md](docs/TESTING.md) | Which checks each kind of change runs, locally and in CI |
| [docs/HOSTING.md](docs/HOSTING.md) | Running and hosting the online game server |
| [CLAUDE.md](CLAUDE.md) | Working rules for contributors and coding agents |

## Development

Requires Node 22+ and pnpm 10.

```bash
pnpm install
pnpm dev        # the game at http://localhost:5173
pnpm server     # the online game server at ws://localhost:8080/ws (the dev build fills in this address)
pnpm typecheck  # type-check every package
pnpm test       # unit, content, balance, protocol, server and random full-game tests
pnpm build      # production builds: the game in apps/client/dist, the server in apps/server/dist
pnpm e2e        # browser tests (run pnpm build first; about 20 minutes one after another)
pnpm affected   # which checks this branch's changes need
pnpm check:affected  # run just those checks
```

```bash
BALANCE_REPORT=1 pnpm test balance --silent=false   # unit point costs against the balance model
```

Before pushing, run `pnpm check:affected`. CI runs the checks a pull request's changes affect, and every check on each push to `main`; see [docs/TESTING.md](docs/TESTING.md). The browser tests use Playwright's headless Chromium; locally, run `pnpm --filter @aoh/client exec playwright install --only-shell chromium` once if it is missing.

## Project layout

| Path | What it is |
|---|---|
| `packages/rules` | The rules engine: hex math, the stacked map model, dice, line of sight, draft, movement, combat and abilities. Pure, deterministic TypeScript, so it runs the same in the browser and on the server. |
| `packages/content` | Game data: the 72 units and their hit shapes, nine premade maps, terrain, scenery (castle walls, gates and ladders among it), tunable rule numbers, and the balance model for point costs. |
| `packages/protocol` | The online message format (checked with schemas) and the game record format used for saves. |
| `packages/cpu` | The CPU player: how it drafts, deploys, moves and attacks, from what its seat may see. |
| `apps/client` | The browser game: main menu, unit gallery, draft, battle, map editor, online lobby and saved games, built with React and Three.js. Figure models are built in code in `src/models`. Browser tests live in `apps/client/e2e`. |
| `apps/server` | The online game server: rooms, room codes, seats and reconnecting, spectators, and saving and resuming games. It runs the rules engine and sends each player only their own view. |
| `docs` | Rules, plan, history, architecture, content guide, testing guide, hosting guide and credits. |

## Deployment

- **The game:** `.github/workflows/deploy.yml` builds the client and publishes it to GitHub Pages on every merge to `main`. The `GAME_SERVER_URL` repository variable, if set, becomes the server the published game offers for online play.
- **The online server:** a Docker image (`apps/server/Dockerfile`) and a Render blueprint (`render.yaml`). See [docs/HOSTING.md](docs/HOSTING.md).
