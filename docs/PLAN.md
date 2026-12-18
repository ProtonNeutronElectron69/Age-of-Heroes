# Age of Heroes: Plan

A browser-based, turn-based 3D tactics game for 2 to 6 players. This page is the hand-off between sessions: where the game stands, what comes next and what to know before changing it. [RULES.md](RULES.md) has the rules, [ARCHITECTURE.md](ARCHITECTURE.md) how the code fits together, [CONTENT.md](CONTENT.md) how to add units, abilities and maps, [TESTING.md](TESTING.md) the checks, and [HISTORY.md](HISTORY.md) what each pull request built and why.

## Status

The core game is complete and playable, online too: the game server runs on Render and the published site uses it ([HOSTING.md](HOSTING.md)). It has one full set of rules, a 56-unit roster in 7 factions, nine premade maps, random battlefields and a map editor, hot-seat and online play, saved games, and battle scoring with three ways to end a game (the last army standing, a round limit, a point goal). 974 unit and simulation tests and 8 browser tests run in CI, each pull request running only the ones its changes affect ([TESTING.md](TESTING.md)): with every browser test, CI runs them side by side in about 5 minutes (most of it `full-game`), and a local `pnpm check:affected` runs them one after another in about 20. Every merge to `main` publishes the game to GitHub Pages. The latest pull request is #131 (online ease of use: invite links, the server woken and shown as awake in the Online panel, and its address under Advanced).

## Next

The roadmap comes from a review of the game in December 2026 (#125), which played a full game and looked at every screen. The owner asked for every idea from it to be kept here. #125 did the first five: results kept back during shows, automatic initiative on one device, themed scrollbars, themed dialogs and a new draft screen. #126 did the hot-seat flow: name tags, the move range and board framing. #127 did the graphics the owner approved (see Done lately). The owner picks what comes next.

**Online** (from a review of online play in December 2026: #130 did its reliability items, #131 its approved ease-of-use items)
- **An absent player stalls the game.** Online games have no turn timer by default; if a player leaves for good, nobody can act on their turn. After a few minutes away, let the host end that player's turn or remove them, or default online games to a turn timer.
- **Who is connected, in play.** The online bar names only this device's player. Show each player's connection, and "Waiting for Bob (disconnected 2:13)" on their turn.
- **Your turn, in another tab.** Put "Your turn" in the tab's title, play a soft chime when the tab is hidden, and optionally send a browser notification.
- **The lobby:** hand the host's role on if the host drops before the start; let the host change the settings (with a map preview) without everyone leaving.

**Loading**
- **Code splitting:** the game ships as one 2.6 MB script. Load the map editor, the galleries, How to play, the battle summary and the three table rooms only when they are opened.
- **First impressions:** a favicon and a short loading splash (`index.html` has neither).

**Bigger pieces**
- **Tablets and touch:** hot-seat suits a tablet passed round the table. Only the unit gallery handles touch now; the board needs pinch to zoom, tap to choose and a long press for a unit's card, checked on a real tablet.

On hold:
- **A computer opponent** and **an interactive tutorial** (Phase 6; How to play, #105, explains the rules in words). The review found the computer opponent the largest gap in playability: there is no way to play alone. As the engine is a pure reducer (`applyCommand`), an opponent that tries each move and attack, scores the results and picks the best could run in a web worker.

Considered and closed:
- **Screens in the parchment look.** The roadmap from #125 proposed moving the online lobby, the map editor's panels, the unit gallery's filters and the Atlas menu's bars to the ledger look, with a shared kit of themed controls. The owner declined: they like the variety of looks between the menus and screens, and do not want everything in parchment.
- **The terrain tooltip on hover.** The roadmap proposed showing the terrain tooltip after a short hover as well as on a middle click. The owner declined.
- **Graphics, further.** From the #125 roadmap the owner declined colour grading, a tilt-shift blur, a base or plinth under the board, and a wider rim or pennant to tell armies apart.
- **Redeploying the server only for server changes.** Render redeploys it on every merge to `main` (`autoDeploy`), which restarts it; a build filter would skip merges that do not touch the server. The owner declined; since #130 a restart brings the games back by itself.
- **Online quick chat and moving a seat to another device.** From the online review: set phrases or a chat box sent like pings, and a private link that carries a player's seat to another device. The owner declined both.
- **Token shortcuts.** A "same as last round" choice and a quick auto-place on the token panel. The owner declined both.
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
- Online ease of use (#131): **Copy invite link** and **Share invite** in the lobby, for a link that opens the Online panel ready to join; the panel asks the server's health page as it opens, which wakes a sleeping free server, and says whether it is awake; the server's address is under **Advanced** once filled in.
- Online reliability (#130): a fingerprint of the rules in both builds, so an outdated page or server says "reload" instead of going wrong; a heartbeat that finds dead connections, keeps a free server awake and reconnects at once when the network or tab comes back; and rooms the server loses in a restart come back by themselves under their old code, from the host's automatic saves, with every player's seat.
- Battle summary table (#129): each column heading now lines up with its numbers.
- Glow and tiles, adjusted (#128): the chosen figure's ring and the move outline glow only faintly at High (they were blinding), a red target ring not at all; the worn tile edges are gone, at the owner's request.
- Graphics (#127): at High in the detailed look, each tile a slightly different shade, grass tufts, pebbles and worn edges on the tiles' tops, ambient occlusion where things meet the ground and bloom on lava, glyph runes, selection rings, the arrow and the move outline; **Tile outlines** under Display is Bold or Soft. Colour grading, tilt-shift, a board base and army markings were declined.
- Hot-seat flow (#126): the N key (or **Name tags** under Display) shows every name tag, only the one under the pointer, or none; the hexes a figure may move to are ringed by one green outline instead of each lit, with an orange outline inside each risky hex and the path drawn to the hovered hex; the board's picture is centred in the open space between the side columns and the first view fits the board across it; the unit card folds to a tab with the unit's seal and name (C), and stays folded across turns. The parchment-look items, the token shortcuts and the terrain tooltip on hover were closed at the owner's request.
- UI polish (#125): a review of the game filled the roadmap above; an attack's or initiative's result is kept back (log, Life, scores, cards) until its show ends; on one device the initiative dice throw by themselves and the show closes by itself; thin brass scrollbars; every dialog in a parchment sheet and a confirm dialog of the game's own in place of the browser's; the draft redesigned as a war room with a card preview, army points bars and **Random pick**.
- A cleanup (#124): the docs checked against the code and brought up to date, ARCHITECTURE.md's client section given headings, and this list kept to the recent changes.
- The play screen split into hooks (#123): `PlayScreen.tsx` went from about 2,100 lines to about 1,100, its sections now hooks in `screens/play/`; organisation only, nothing plays differently.
- The workshop (#122): at High, the play mat is a stitched cloth mat on a butcher-block workbench with a steel frame and a shelf, with hobby decorations where they fit (the rulebook always), in a workshop of pegboard tools, shelving and a second bench, lit by two shop lights above the camera's furthest view.
- The game room (#121): at High, the felt gaming table is a walnut gaming table with recessed felt, padded armrests and cup holders, with decorations where they fit, in a game room of shelved games, a miniatures cabinet, posters and a city window, lit by one brass chandelier above the camera's furthest view.
- The tavern (#118, with its glows in #119 and flickering lanterns in #120): at High, the Tavern oak table stands in a tavern (stone walls, an open fireplace, wall lanterns, barrels, a shelf and a rug), with decorations placed only where they fit; every table is a rectangle the shape of the board; **Table light** under Display sets how bright the board's light is.
- The roadmap closed (#117): the owner kept the computer opponent and the tutorial on hold and closed every other planned item and idea.
- Random battlefields, better (#115, #116): Regenerate in the map preview, and maps that mix two or three grounds, with rock outcrops, snow caps, their own hillsides, less sand and taller hills.
- Menu styles (#114): Atlas parchment with a wax seal, Banner Hall's swaying banners and torches, Hex Command's game tiles and seven hexes; War Table keeps its live board.
- After-game summary (#113): the score after every turn as a chart, award cards, dice luck, game facts and every unit's record.
- Earlier: see [HISTORY.md](HISTORY.md), from battle effects (#112) back to Phase 1. The game as it stood after Phase 9 is version 1.0.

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
