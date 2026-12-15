# Age of Heroes: Plan

A browser-based, turn-based 3D tactics game for 2 to 6 players. This page is the hand-off between sessions: where the game stands, what comes next and what to know before changing it. [RULES.md](RULES.md) has the rules, [ARCHITECTURE.md](ARCHITECTURE.md) how the code fits together, [CONTENT.md](CONTENT.md) how to add units, abilities and maps, [TESTING.md](TESTING.md) the checks, and [HISTORY.md](HISTORY.md) what each pull request built and why.

## Status

The core game is complete and playable, online too: the game server runs on Render and the published site uses it ([HOSTING.md](HOSTING.md)). It has one full set of rules, a 56-unit roster in 7 factions, nine premade maps, random battlefields and a map editor, hot-seat and online play, saved games, and battle scoring with three ways to end a game (the last army standing, a round limit, a point goal). 937 unit and simulation tests and 8 browser tests run in CI, each pull request running only the ones its changes affect; a full run takes about 5 minutes, most of it `full-game` ([TESTING.md](TESTING.md)). Every merge to `main` publishes the game to GitHub Pages. The latest pull request is #122 (the workbench's workshop).

## Next

Nothing is planned. New work starts when the owner asks.

On hold:
- **A computer opponent** and **an interactive tutorial** (Phase 6; How to play, #105, explains the rules in words).
- **Split `PlayScreen.tsx`** (about 2,100 lines, one component) into hooks by section: deployment, token placement, turn actions, the attack show, and wounds and effects (the sections are marked in the file; see ARCHITECTURE.md, "The play screen's sections"). Organisation only; every browser test passes through it, so run them all. Worth doing before the next large play screen feature (such as team play or a computer opponent), starting with the attack show and the wounds, the most tangled sections.

Considered and closed:
- **More premade maps.** Riverbend, Shattered Crown and Stonecrag Keep show the quick way if it is ever wanted: lay the map out in code, check it with `buildBoard`, and save the JSON (see [CONTENT.md](CONTENT.md), Maps). The owner decided against it.
- **Further content drops** (units, factions and abilities). The owner decided against it.
- **Team play.** Players on a side would share a goal, battle scoring would add up a team's points, and a teammate's figures would count as friends. The owner decided against it.
- **Scenarios with objectives**, such as holding a spot or carrying a glyph. The owner decided against it.
- **An originality review of a few abilities.** A comparison with an older board game found some abilities close to its powers: Spawning Pool, Mind Tether and Lantern Gaze, Answering Blade, Phase Walk and Fire Breath. Mechanics are not names or card text; the owner decided to keep them as they are.
- **Hit zones, further.** A few weapons are built into a model's body, so line of sight counts them as body (the Siege Walker Atlas's gun pods). Giving them the gear role and writing the hit shapes again would change line of sight for little gain.
- **More battle effects.** Footprints in snow, flares on ice and lava, camera shake and slash streaks on melee blows were left out of the battle effects (#112) to keep the feel of a tabletop game, with effects that are short and seldom.
- **A moving board behind every menu style.** The owner chose to keep the live board for War Table only, and to make the other three styles more beautiful in their own way instead (#114).
- **The dice show, further.** In very large attack rolls (17 or more dice), a die that will not settle in time is set on the nearest free spot, a small jump (`placeFlat` in `scene/diceRoll.ts`). It is rare and harmless, so it stays.

## Done lately

Newest first; each has its section in [HISTORY.md](HISTORY.md).
- The workshop (#122): at High, the play mat is a stitched cloth mat on a butcher-block workbench with a steel frame and a shelf, with hobby decorations where they fit (the rulebook always), in a workshop of pegboard tools, shelving and a second bench, lit by two shop lights above the camera's furthest view.
- The game room (#121): at High, the felt gaming table is a walnut gaming table with recessed felt, padded armrests and cup holders, with decorations where they fit (the rulebook always), in a game room of shelved games, a miniatures cabinet, posters and a city window, lit by one brass chandelier above the camera's furthest view.
- The lanterns flicker (#120): each tavern lantern's halo and pool of light flicker together, out of step with the other lanterns.
- The tavern's glows (#119): the fire shows in an open fireplace, and each wall lantern has a halo and a pool of light on the stone behind it; each wall has one lantern fewer.
- The tavern (#118): at High, the Tavern oak table stands in a tavern (stone walls, a flickering fire, wall lanterns, barrels, a shelf and a rug), with an oak table and decorations placed only where they fit (the rulebook always); every table is now a rectangle the shape of the board; **Table light** under Display sets how bright the board's light is.
- The roadmap closed (#117): the owner put splitting the play screen's code on hold, beside the computer opponent and the tutorial, and closed every other planned item and idea.
- Random battlefield variety (#116): each map mixes two or three grounds in patches, rock comes in scattered outcrops and on the heights, the tallest peaks have snow caps, hillsides show their own ground, there is less sand by the water, and moderate hills reach 5 or 6 levels on most maps.
- Regenerate in the map preview (#115): previewing the random battlefield, Regenerate makes another with the same size, ground and cover in its place, as many times as wanted, before choosing it.
- Menu styles (#114): Atlas has realistic parchment in a leather binding, a ribbon marker and a wax seal button; Banner Hall has cloth banners with tassels that sway and billow, real torches with flames and embers, and a stone wall; Hex Command has the game's own tiles behind seven hexes that tilt and glint, and small buttons in high relief. War Table keeps its live board.
- After-game summary (#113): Battle summary on the game over panel opens a report of the battle: the score after every turn as a chart, award cards (most valuable unit, deadliest attack, toughest, luckiest and unluckiest roll), dice luck, game facts and a sortable table of every unit's record. Hot-seat, online and for loaded saves.
- Battle effects (#112): at High, a shot follows the attack's red arc to its target (arrows, bolts, gunshots, lobbed shells, spells in the faction's colour, lightning, beams, thrown blades), the specials have a blast, flames or a dust ring, a destroyed figure topples and sinks out of sight, gates splinter and break, hard landings throw up rocks, and poison and mind control puff; all within the existing timings, and a **Battle effects** switch under Display turns them off.
- Random battlefields (#111): a Random battlefield in the setup screen's map picker, made from a size, ground and cover and a map number, hot-seat and online, with a preview, New map and Edit; and a Generate tool in the map editor.
- Undo, turn timer and the log (#110): three undos per player a game take back moves (not attacks) during a turn; an optional turn timer (5, 10 or 15 minutes) ends a turn when it runs out, hot-seat and online; the log has round headings, player colours, a filter, lines that show where they happened, and a resizable drawer.
- Battle scoring (#107): every player starts at 0, wins a figure's points for destroying it (shared by the wounds each player dealt) and loses 0.8 of them for each of their own that falls; a revival undoes both. A point goal (25%, 50% or 75% of the average army) joins the round limit; with neither, the game goes on until one army is left, and the best score wins however it ends.
- How to play (#105): a rules guide in ten short sections (with an example unit card, its parts numbered), opened from a main menu choice and from a round "?" in the corner of the menu, the lobby, the draft and the play screen.
- Stonecrag Keep (#104): a 4-player map with a walled keep set into a mountain, the first premade map with castle walls, a gate and ladders.
- Fuller trees (#103): leaves that overlap their neighbours, and line of sight that sees each tree as a trunk and a cone of leaves, as drawn.
- Ice slips (#102): each ice hex crossed rolls a d20; on 10 or less the figure slips and can do nothing more that turn.
- The Mesa, bigger and taller (#101), and castles (#100): walls to walk on, a one-way gate that can be broken, and ladders.
- Earlier: see [HISTORY.md](HISTORY.md). The game as it stood after Phase 9 is version 1.0.

## Worth knowing before the next change

- **Replays.** A save holds its map but only the ids of its cards, so a change to a card's stats or abilities changes how older saves replay; say so in the pull request. Games saved before #92 (Life, Range and costs) or with facing before #69 may not replay exactly.
- **Rule options.** New rules are optional fields of the setup (see [CLAUDE.md](../CLAUDE.md)): every new game takes the shared `NEW_GAME_RULES` (thirteen options, the latest `undos`), plus `glyphs`, the chosen end conditions (`roundLimit`, `pointGoal`) and the `turnTimer`, and online games `draft` and `initiative`. A save without an option keeps the older rule.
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
