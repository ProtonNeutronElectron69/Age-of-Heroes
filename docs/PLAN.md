# Age of Heroes: Plan

A browser-based, turn-based 3D tactics game for 2 to 6 players. This page is the hand-off between sessions: where the game stands, what comes next and what to know before changing it. [RULES.md](RULES.md) has the rules, [ARCHITECTURE.md](ARCHITECTURE.md) how the code fits together, [CONTENT.md](CONTENT.md) how to add units, abilities and maps, [TESTING.md](TESTING.md) the checks, and [HISTORY.md](HISTORY.md) what each pull request built and why.

## Status

The core game is complete and playable, online too: the game server runs on Render and the published site uses it ([HOSTING.md](HOSTING.md)). It has one full set of rules, a 56-unit roster in 7 factions, nine premade maps and a map editor, hot-seat and online play, saved games, and battle scoring with three ways to end a game (the last army standing, a round limit, a point goal). 892 unit and simulation tests and 8 browser tests run in CI, each pull request running only the ones its changes affect; a full run takes about 5 minutes, most of it `full-game` ([TESTING.md](TESTING.md)). Every merge to `main` publishes the game to GitHub Pages. The latest pull request is #107 (battle scoring).

## Next

Planned, in no set order; each starts when the owner asks:
- **More premade maps.** Riverbend, Shattered Crown and Stonecrag Keep show the quick way: lay the map out in code, check it with `buildBoard`, and save the JSON (see [CONTENT.md](CONTENT.md), Maps). The map picker lists any number of maps, so a new one needs only its menu picture.
- **Further content drops:** units, factions and abilities.
- **Undo in hot-seat.** Take back the last action by replaying every command but the last (`replayGame`). Allow it only up to the last die roll or anything else a player could not see before (initiative, tokens placed in secret); otherwise a player could undo an attack and try another action to see a different roll. Online games leave it out, or ask the other players first.
- **Log improvements.** The play screen's Log tab (`EventLog` in `ui/panels.tsx`, its lines from `describeEvent` in `describe.ts`) already lists every event in plain words. Three things to add: clicking a line moves the camera to where it happened; the whole game's history instead of only the last 80 lines; and easier scanning, with a heading for each round, lines in their player's colour and a filter (attacks only, for example). Online, it still shows only what the player's view holds.
- **After-game summary.** A screen after the victory screen: each player's score through the game, the wounds and points each unit dealt, the most valuable unit, and the luckiest and unluckiest rolls. Battle scoring already records who dealt each wound; older saves without it show what they can.
- **Turn timer and quick chat online.** A turn time chosen in the lobby (off by default). When a turn runs out it must end through a game command, so it is saved and replayed; the timer itself stays on the server. Quick chat is a short list of fixed phrases, sent like pings: a protocol message, rate-limited, never saved or replayed.
- **More battle effects at High quality:** arrows and bolts that fly to their target, dust when a figure lands from a fall, a short fade when a figure is destroyed before it goes back to its card, and footprints in snow. Each reads `useGraphics()`, is off at Low and in the classic look, and wakes the board only while it runs (CLAUDE.md, Drawing).
- **A moving menu background.** The camera circles slowly over a premade map chosen at random, behind every menu style. It runs as a decorative loop (`useLoop`), stays still under reduced motion, and must not slow the menu at Low.
- **A random map generator.** Make a new map in the game from a few choices (size, number of players, how much water, forest, hills and so on) and a seed, so the same seed gives the same map. Start zones are placed fairly (by symmetry, or checked for equal distance to the middle), the map passes `buildBoard`'s checks, and it can be played at once or opened in the map editor to change and save. A save already holds its whole map, so generated maps replay like any other.

Ideas raised in discussion, not yet asked for:
- **Team play.** Players on a side share a goal; battle scoring would add up a team's points, and a teammate's figures would count as friends (no points for wounding them). Nothing in the engine knows about teams yet.
- **Scenarios with objectives**, such as holding a spot or carrying a glyph, as well as the three ways a game ends now.
- **An originality review of a few abilities.** A comparison with an older board game found some abilities close to its powers: Spawning Pool (a d20 at the end of a turn with no attack, needing less on water), Mind Tether and Lantern Gaze (mind control on a d20), Answering Blade (a parry that wounds), Phase Walk (moving through figures; the name is close too) and Fire Breath (a line of fire). Mechanics are not names or card text, but the content rule asks for original work, so the owner may want them renamed or reworked.
- **Split `PlayScreen.tsx`** (about 2,000 lines, one component) into hooks by section: deployment, token placement, turn actions, the attack show, and wounds and effects (the sections are marked in the file; see ARCHITECTURE.md, "The play screen's sections"). Organisation only; every browser test passes through it, so run them all.

On hold (Phase 6): a computer opponent, and an interactive tutorial (How to play, #105, explains the rules in words).

Considered and closed as not needed:
- **Hit zones, further.** A few weapons are built into a model's body, so line of sight counts them as body (the Siege Walker Atlas's gun pods). Giving them the gear role and writing the hit shapes again would change line of sight for little gain.
- **The dice show, further.** In very large attack rolls (17 or more dice), a die that will not settle in time is set on the nearest free spot, a small jump (`placeFlat` in `scene/diceRoll.ts`). It is rare and harmless, so it stays.

## Done lately

Newest first; each has its section in [HISTORY.md](HISTORY.md).
- Battle scoring (#107): every player starts at 0, wins a figure's points for destroying it (shared by the wounds each player dealt) and loses 0.8 of them for each of their own that falls; a revival undoes both. A point goal (25%, 50% or 75% of the average army) joins the round limit; with neither, the game goes on until one army is left, and the best score wins however it ends.
- How to play (#105): a rules guide in ten short sections (with an example unit card, its parts numbered), opened from a main menu choice and from a round "?" in the corner of the menu, the lobby, the draft and the play screen.
- Stonecrag Keep (#104): a 4-player map with a walled keep set into a mountain, the first premade map with castle walls, a gate and ladders.
- Fuller trees (#103): leaves that overlap their neighbours, and line of sight that sees each tree as a trunk and a cone of leaves, as drawn.
- Ice slips (#102): each ice hex crossed rolls a d20; on 10 or less the figure slips and can do nothing more that turn.
- The Mesa, bigger and taller (#101), and castles (#100): walls to walk on, a one-way gate that can be broken, and ladders.
- Earlier: see [HISTORY.md](HISTORY.md). The game as it stood after Phase 9 is version 1.0.

## Worth knowing before the next change

- **Replays.** A save holds its map but only the ids of its cards, so a change to a card's stats or abilities changes how older saves replay; say so in the pull request. Games saved before #92 (Life, Range and costs) or with facing before #69 may not replay exactly.
- **Rule options.** New rules are optional fields of the setup (see [CLAUDE.md](../CLAUDE.md)): every new game takes the shared `NEW_GAME_RULES` (twelve options, the latest `scoring`), plus `glyphs` and the chosen end conditions (`roundLimit`, `pointGoal`), and online games `draft` and `initiative`. A save without an option keeps the older rule.
- **Battle scoring** reads who dealt each wound: every new way to wound or destroy a figure must pass the player who did it (`by`), every revival go through `reviveFigure` and every heal call `figureHealed` (CLAUDE.md, Engine rules).
- **Shows never change the game.** The dice show only shows rolls the rules have made; its throws are seeded from the roll, so changing the simulation never changes a game.
- **Design pages.** `?cards`, `?models` and `?dice` in the address are the quickest way to look at cards, models and the dice show.

## Starting a session

1. Start from the latest `origin/main` (pull requests are squash merged, so an old branch is behind): `git fetch origin main` and branch from it.
2. `pnpm install`, then `pnpm affected` shows what a change will need and `pnpm check:affected` runs it (about 20 minutes with every browser test; run it in the background).
3. Read [CLAUDE.md](../CLAUDE.md) for the rules to keep, then the part of [ARCHITECTURE.md](ARCHITECTURE.md) you are changing.
4. Deliver one pull request per piece of work, with RULES, this page, HISTORY and the other docs updated in it.

## How work is delivered

Each phase or drop is one pull request from a working branch, with CI green before it is merged. The owner asks for each merge. Keep [RULES.md](RULES.md), this file, [HISTORY.md](HISTORY.md) and the other docs up to date in the same pull request as the change.

## Decisions

| Area | Decision |
|---|---|
| Platform | Browser game: TypeScript, Three.js (via React Three Fiber), React for menus and cards |
| Players | 2 to 6 in every mode |
| Play modes | Hot-seat and online (done); computer opponent on hold |
| Online hosting | Game server in a Docker image; Render recommended (free tier, deploys from `render.yaml`). The server keeps rooms in memory only; the host saves a game to a file to resume it later. See [HOSTING.md](HOSTING.md) |
| Line of sight | Automatic check from the eye point to each figure's body, made as boxes from its model (a fifth must be in sight; gear only blocks), plus a figure's-eye camera. Games saved before hit zones keep tokens and the hit band |
| Winning | Battle scoring: points won for enemy figures destroyed (shared by the wounds dealt) less 0.8 of the points of your own that fall; a revival undoes both. The game ends when one army is left (the default), at an optional round limit or at an optional point goal, and the best score wins. Games saved before #107 score the points left on the board |
| Table | The board stands in the middle of a square gaming table sized to the board and the unit cards, so a board of any shape sits well on it, in one of three styles each player picks for their own screen. Cards lie on a side of the table chosen by where their player's start zone lies, and face that side; up to four players get a side each, and five or six share, two to a side, as they would for a player sitting there. A card is seven hexes of the board's own size, so its figures fit on it: they stand on it before deployment and are stood back on it once destroyed. The table does not change the camera |
| Art | Unit cards are seven-hex cards in faction colours. Unit art is drawn, not rendered from models, in an ink and colour style; every unit has a drawing and a red and grey hit zone picture. Units are figure models on the board (or tokens as tall as their Height, if a player prefers). The board's tiles and scenery are painted in code: a detailed look (textured and moulded like plastic, with bold outlines; the default) or the classic flat colours, as each player chooses. Hovering or clicking a figure shows its card, and a red arrow marks the figure chosen to act. Figure models are built in code from a few solid shapes, like the drawings, and arrive in stages: size and shape first, detail later. A figure stands on a round base a little smaller than its hex; a larger footprint gets one base with a lobe on each hex, thinner where it passes from hex to hex. Figure and base together are as tall as the card's Height; in a squad, a figure that kneels or crouches may be shorter. Flying figures stand on flight stands, as tabletop miniatures do. The body may reach a fifth of a hex past its hexes; a unit that reaches further gets a larger footprint on its card. Bases are light brown, with a ring of colour round the bevelled edge. Model and ring are coloured in one of three schemes: faction models with player rings, player models with faction rings, or every model in the same medium grey with player rings. In every scheme only the ring takes the second colour; the rest of the base stays brown. The Brass Hussars stay at Height 6 for now, on horses a little under life size, rather than growing to Height 7. On the board a single-hex figure faces the nearest enemy figure, across a side of its hex; a larger figure faces along its base. Line of sight never reads the drawing: it uses the hit shapes made from each model (tokens in games saved before hit zones) |
| Sound effects | Open licences only, like the music. They play through the Web Audio API so short sounds start at once and may overlap. Sounds heard all the time (hops, hover, clicks) are kept quiet |
| Music | Instrumental, open licences only (CC0 or CC-BY, never share-alike or non-commercial), every track credited in the game and in [CREDITS.md](CREDITS.md). Separate music for the menus, play, battle and the victory screen. A round ending has no music of its own |
| Unit roster | Original units only, across all eras and myths. Squads have 1 special ability and heroes 2 (Flying not counted); heroes have 2 to 8 Life, squads 1 to 3 (most 2, the most fragile 1, and 3 only for squads of 2 or 3 figures). Heroes and squads, and ranged and melee, stay within about 60/40. Point costs set with the balance model |
| Drafting | Hot-seat: a snake draft; unique units once per game, common units any number of times. Online: an open draft, everyone picking at once, each card once per game. Either way the d20 roll-off winner deploys first; after an open draft players deploy one unit each in turn |
| Online extras | Initiative waits until every player has rolled, so nobody sees a result early. Players can ping a spot (P); pings are passed on by the server outside the game and never saved or replayed. Hot-seat games and older saves keep the automatic roll |
| Involvement | Hands-off: work arrives as pull requests with a playable build; the owner decides when to merge |
