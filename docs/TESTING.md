# Testing

Checks run only for the parts of the game a change can affect. The browser tests take a few minutes even run side by side, so a change to docs or unit stats should not wait for them. `scripts/affected.mjs` reads the changed files and picks the checks; CI and local runs use the same rules.

## The checks

| Check | What it covers | Time |
|---|---|---|
| Typecheck and build | Every package compiles, and the client and server build | under a minute |
| Unit tests | Vitest, by package: `packages/rules`, `packages/content`, `packages/protocol`, `apps/server`, `apps/client` (the figure models, classic and detailed, and the hit shapes made from them, the table layout, the 3D dice and the dice tray's throws, the tile and scenery shapes, the castle's posts and merlons, the jukebox, the music and sound lists, the version, the log's entries, the turn clock and the drawer's size limits) | seconds |
| Browser tests | Eight Playwright scripts in `apps/client/e2e`: `full-game`, `editor`, `saves`, `online`, `models`, `gallery`, `menu`, and `graphics`, which runs only for graphics changes | under a minute to about 4 minutes each in CI; `full-game` is the longest, at about 4 in CI (8 to 9 locally), since the detailed tiles and scenery cost more to draw in software |

## The browser tests

| Test | What it plays through |
|---|---|
| `full-game` | A hot-seat game: the draft's battlefield view (opening first, the hex tooltip, coming back mid-draft), draft (filtering and sorting its cards), deployment (models and tokens, the detailed and classic tiles with the B key, the three tables, the board coming to rest), the initiative d20s, dragging a figure, a move made in two pieces, R turning the chosen figure, H, the hover card, eye view, the camera following (and its three Display boxes), the hex tooltip on a middle click, the glyphs (the menu's stepper, and four face down once every unit is placed), squads, the attack intro (its melee or ranged icon and title; once Dice rolls is off, a click skips it), the music (play, battle with the first attack, victory at the end), the sound effects (drafting and placing, hops, an attack, dice, rounds), the attack scene in the dice tray and dice only (then **Dice rolls** set to None), a wound number floating up, the dice panel; the "?" in the corner opening How to play without its keys reaching the board; the 15-minute turn timer counting down; Undo taking a move back (the figure back where it was, one undo fewer); a line of the log moving the camera, the log's Moves filter, and the drawer's grip making it larger and a double click putting it back; then each turn is ended at once until the 5-round limit and the game-over screen, whose **Battle summary** shows a chart line per player with a point for every turn, award cards, a row per unit, the chart's tip on hover and a column heading sorting the table, and Escape goes back |
| `online` | Through the real game server, one browser per player: the lobby and a spectator; the open draft (both players picking at the same moment, a taken unit greyed out on the other screen, a reload mid-draft); pings on the draft map and in play (`window.__aohPingsHeard`); initiative waiting for both players' rolls before showing any result; a few turns, host-only saving, leaving (which concedes; the game over screen offers no replay, and its Battle summary charts both players from the server's events), and resuming in a new room. Whole online games are played by the server's unit tests |
| `saves` | Saving a hot-seat game and bringing it back from the saved games list, after a reload, and from a file |
| `editor` | Building a map (with a large tree, refused first where it would overlap, and a low wall), exporting and importing it, the Generate tool making a small battlefield for 3 players with no problems and Undo taking it back, and playing on it |
| `models` | Every figure model on the model page |
| `gallery` | The unit gallery: filters, sorts, sizes and the model viewer; then the map gallery: another map previewed and chosen for play |
| `graphics` | The one test at high graphics quality (the others draw at low): in the test game, the key light casts shadows and figures, scenery and tiles throw them, figures have an edge light (`edgeLit`, none at Low, and none while **Outline glow in player colours** under Display is unticked), draw calls stay within 600 with the shadow pass, the board still rests, and **Graphics** under Display turns the shadows off at Low and on again at High; water and lava keep still under reduced motion; then, in a second page with motion allowed (the effects keep still under reduced motion), tokens are placed and a figure's move kicks up a particle burst where it lands (`window.__aoh.graphics().bursts`), within the same draw call budget, and the water on Twin Fords moves (`flowing`, with frames still being drawn) until **Moving water and lava** under Display is unticked; then, with **Battle effects** unticked, the move is undone (U) and made again, and once the figure has landed (`hopping` is 0) no burst has been played |
| `menu` | The main menu in all four styles at three window sizes, with nothing scrolling, the round limit, point goal and turn timer choices (None or Off by default), the version and last update in the corner, the music and sound controls and credits on every style, the menu music playing and being turned off, and menu hover and click sounds (silent with Sounds off); the map picker's list opening inside the stage in every style, dimming maps that cannot host six players, closing on Escape and choosing a map from the keyboard (Home choosing the random battlefield, first in the list); the random battlefield's size, ground and cover choices fitting in every style, hot-seat with six players (Small not offered) and online; the Test game choice starting a game with every glyph down; How to play opening from its choice and from the "?" in the corner (which covers nothing on any style), stepping to the example card, closing on Escape, reopening where it was left, and fitting a phone |

## What a change runs

The first matching row decides for each file; a change runs everything its files need together.

| Changed files | Typecheck and build | Unit tests | Browser tests |
|---|---|---|---|
| Docs and other `.md` files | no | none | none |
| Deployment files (`.dockerignore`, `render.yaml`, the server `Dockerfile`, `deploy.yml`) | no | none | none |
| Unit card data (`packages/content/src/cards/*.json`) and the balance model | yes | content, protocol, server, client | none |
| Other content: maps, terrain, scenery, tuning, the card loader | yes | content, protocol, server, client | all but graphics |
| Engine (`packages/rules`) | yes | all | all but graphics |
| Protocol | yes | protocol, server | saves, online |
| Server | yes | server | online |
| A package's own tests only | yes | that package | none |
| Map editor screen | yes | none | editor |
| Online lobby and connection (`online.ts`, `LobbyScreen`, `OnlineBar`) | yes | none | online |
| Saves (`saves.ts`, `SaveDialog`) | yes | none | saves, online |
| The display board shared by the model page and the gallery (`scene/standing.tsx`) | yes | none | models, gallery |
| The model page (`ModelGalleryScreen`, `model-gallery.css`) | yes | none | models |
| The unit gallery (`UnitGalleryScreen`, `unit-gallery.css`) | yes | none | gallery |
| The map gallery (`MapGalleryScreen`, `map-gallery.css`) | yes | none | gallery |
| The test game (`testGame.ts`) | yes | none | menu |
| Graphics: how the board, table and figures are drawn, lit and animated in a fight (`scene/BoardScene`, `CastleMesh`, `castleLayout`, `Figures`, `Table`, `lighting`, `tileArt`, `tileMaterials`, `sceneryArt`, `Glyphs`, `FightFx`, `ShotFx`, `shots`, `Particles`, `particles`, `reactions`, the figure models in `models/`, and `settings.ts`) | yes | client | all |
| Any other client file | yes | client | all but graphics |
| A browser test script | yes | none | that script |
| Shared setup: `package.json`, the lockfile, `tsconfig.base.json`, `vitest.config.ts`, `ci.yml`, `scripts/` | yes | all | all |
| Anything else | yes | all | all |

Unit tests follow the package graph: `rules` is used by everything, `content` by the protocol, the server and the client, and the protocol by the server. The client's own tests (`apps/client/test`) cover the figure models (each one must be as tall as its card's Height, fit its base and stay within its triangle budget), the hit shapes made from them (`hitShapes.json` must match the models, and each card drawing marks gear wherever its model has some), the gaming table's layout (every card on the table, clear of the board and of the other cards), the 3D dice (each lands showing the result it was given), the particle bursts and reactions (`effects.test.ts`), the battle effects' shots (`shots.test.ts`: every ranged card has a look, every faction a spell colour, each path starts at the attacker and ends at the target, and every effect ends within the two-second intro), the after-game summary (`summary.test.ts`: the score after each turn, each unit's record, the awards and their odds, dice luck, facts, older games and mind control), and the game log's entries (round headings, each line's player and place). The random battlefields are tested in `packages/content/test/generate.test.ts`: one of every choice builds with no problems, hosts every player count from 2, starts two players 12 hexes apart on flat zones, fits a full army, and has more scenery for more cover, higher ground for more relief and bridges that stand. The server's turn clock is tested with a clock the test moves (`apps/server/test/clock.test.ts`), and undo and the turn timer in the rules by `packages/rules/test/undo-timer.test.ts`.

Figure models (`apps/client/src/models`) are drawn on the game board too, so a model change runs every browser test, like the rest of the client.

## Test mode and reduced motion

Every browser test sets `window.__aohTest` before the page loads (`apps/client/src/testMode.ts`). In test mode the gaming table is drawn more simply (plainer lighting, a floor without a picture, drawn after the board), which is much quicker without a graphics card, the camera keeps its older, narrower zoom limits, and the board draws at low graphics quality (no shadows) whatever the player setting says, unless the test also sets `window.__aohHighGraphics` (the `graphics` test does). Players never have test mode: they get the full table and the wider zoom.

The browser tests that show the game board (`full-game`, `online`, `saves`, `editor`) run with reduced motion. The board is drawn only when something changes, and reduced motion stills its endless decorations (the selection arrow's bob, the rings' pulse), so it rests between actions instead of drawing every frame in software. `full-game` checks once that the decorations do move without it.

## Writing a browser test

- **Frames are slow.** CI has no graphics card, so WebGL is drawn in software: the gaming table view draws at about 2 frames a second. Wait for state (a button, `window.__aohUi`, a changed draw count, a settled camera, which includes `window.__aoh.cameraBusy()` being false: a glide waits for hops to land before it starts), never for a fixed time or for many frames in a row.
- **After changing screens, wait for the new canvas's hook:** `window.__aoh?.canvas.isConnected`. The old screen's canvas can still be closing, with its hook in place; a fixed pause before the first click made the editor test fail on `main` once.
- **Set test mode and reduced motion.** Call `addInitScript(() => { window.__aohTest = true; })` on the page or context before the first `goto`, and pass `reducedMotion: "reduce"` if the test shows the board. A test that plays turns but does not check the dice show sets **Dice rolls** to None in the same script (`aoh.display` in `localStorage`), so the show cannot cover the board. Copy the start of an existing test.
- **Let an attack's intro end before the next click.** Every attack opens with a two-second intro (the "Attack begins" dialog) whatever **Dice rolls** says, and a click on the board meanwhile only skips it. Wait for the dialog to go (`full-game`), or for `[data-pending]` to clear, which online also covers the other players' intros (`online`).
- **Open a drawer tab before reading what is under it**, once the turn panel shows (in hot-seat games a pass screen covers the page before that). The play screen's log, glyphs and keys share one drawer and only one tab shows; its choice is remembered in `localStorage` for the rest of the test. Click the tab (`getByRole("tab", { name: "Glyphs" })`) before waiting on the Glyphs panel, and click Log again after if the test then waits for log lines to show.
- **Give each browser test its own preview port**, so the jobs can run side by side locally too.
- **One browser per player** in a test with several players: pages in one browser share one software renderer and slow each other down.
- **Keep the heavy 3D work small.** Reload or wait on screens without a 3D board where you can, and leave long games to the unit tests and simulations, which play them in seconds.
- **Give a click that opens or closes a 3D view a long timeout.** Setting up or tearing down a canvas can keep a page busy for several seconds without a graphics card; the online test's `clickSceneChange` does this, and its 5 s `QUICK` timeout is for ordinary buttons.
- **Save a screenshot on failure** to `E2E_FAILURE_SCREENSHOTS` (or `E2E_SCREENSHOTS`), as every test does in its `catch`.

## Known pitfalls

A log of browser test failures that came from the test, not the game: what was seen, why, the fix, and the rule it taught. Read it before writing or changing a browser test. When a test fails for a test reason, add a row in the same pull request as the fix, and put a lasting rule in "Writing a browser test" above.

| Pull request | What failed | Why | Fix | Rule |
|---|---|---|---|---|
| #29 to #32 | `online`: Bob's page, reloaded mid-game, took 40 to 55 s to answer; the test waited 15 s | A freshly loaded play screen opens at the overview camera, which draws at about 2 frames a second in software. Three boards in one browser slowed each other | One browser per player; the reload moved to the draft, which has no 3D board; a few turns instead of a whole game | Keep the 3D work small: reload or wait on screens without a board, one browser per player |
| #33 | `full-game` took 9 minutes | It waited for 20 steady frames at a time, at about 2 frames a second, and played every round | Wait for the draw count to change; play to the lowest round limit and end turns at once after the checks | Never wait for many frames in a row; leave long games to the simulations |
| #33 | Pages that only waited still cost CPU | Every board drew every frame | Draw on demand (`frameloop="demand"`) | A resting board must draw nothing; `full-game` checks it |
| #34 to #36 | `editor` clicked the board before it was ready, once, on `main` | A fixed 800 ms pause; the menu's closing canvas still held `window.__aoh` | Wait for `window.__aoh?.canvas.isConnected` | After changing screens, wait for the new canvas's hook, never a fixed time |
| #40 | Draft clicks found no buttons | The draft now opens on the map | Every test that drafts clicks **Go to the draft** first | When a screen opens on a new view, update every test that passes through it (search `e2e` for the screen's heading) |
| #40 | `steadyCamera` could pass while a glide was still to come | The glide waits for hops to land, and a camera that is waiting looks still | `window.__aoh.cameraBusy()`, which `steadyCamera` also waits for | When the game waits before animating, expose a busy flag for tests |
| #41 | `online`: "Bob never rolled for initiative" | The Continue click closes the dice's 3D canvas as the first turn starts; in software that kept the page busy for more than the 5 s short timeout, so the click counted as failed although it worked | `clickSceneChange` in `online.mjs`, with a 30 s timeout | Clicks that open or close a 3D view (a dice show, the draft map, a new screen) get the long timeout |
| #41 | `online`: the draft could end before Bob's reload | With an open draft and 100 points, both players could be finished after one pick each | 150 points, and Bob takes the cheapest unit, so he is still drafting | Make the state a later step needs certain, not likely |
| #41 | The simulation's seed 9 game (online rules) had no attack | A fair game: one player drafted one unit, stopped, and lost it to terrain in round 2 | Seed 11 instead | When a random game fails a "something happened" check, trace its commands before calling it a bug |
| #50 | `full-game`: "Close dice" timed out, the button detached | A move drew a passing strike. Since #48 every attack roll plays the attack intro, which hides the dice panel, so the panel vanished under the click | Each step first lets a running attack intro or dice show finish (`handleAttackIntro`, `handleAttackShow`) | Before touching anything a show hides, wait for the show: a move can start one too, not only an attack |
| #51 | `full-game`: "Close dice" timed out, the button detached, more often on a busy machine | At a new round the dice panel is drawn one frame before the initiative show opens and hides it; the test saw the panel, then the show covered it | The click gets a short timeout, and if the panel has gone the step starts again, which lets the show play | A panel that a show can hide may vanish between seeing it and clicking it: give the click a short timeout and go round again |
| #54 | `saves`: "End turn" never came after two turns | With one token per unit, the test's one-unit armies get one turn each a round, so after two turns the next round was waiting for tokens | Play two turns, then stop at the next turn whichever round it falls in | Do not count on a set number of turns in a round: it depends on how many units each player has |
| #63, #68 | `full-game`: "A click did not skip the attack intro", now and then in CI, and once locally | Before clicking, Playwright waits for the element to hold still over two animation frames. Drawn in software while the camera glides to the fight, frames are slow, so the click timed out (its failure was ignored) and the two-second intro then ended by itself, which looked like a click that did not skip | The click is forced (the intro covers the board, so there is nothing to wait for), and the test checks the play screen's count of skipped intros (`__aohUi.introsSkipped()`) instead of a deadline; if the intro has gone before the click lands, it tries the next one | Never swallow a failed click and then judge by a timer; force clicks on full-screen overlays, and check what an action did through a hook |
| #70 | `full-game`: "The arrow keys did not turn the eye view camera" | Since facing, eye view turns only within the figure's front cone. The test dragged one way and then held the arrow key that turns the same way; once the drag had reached the edge of the cone, the key could not turn it further. It passed only when the view started with room on that side | The drag and the keys each try one way, then the other | When a control has limits, a check that it works must not assume there is room in one fixed direction |
| #70 | `menu`: "waiting for getByRole('button', { name: 'Test game' })" timed out, now and then | The test opens a fresh page for each check and never closed them: by the Test game check three pages were drawing the War Table's board in software at once, which could starve the new one past its 30 seconds | Close each page once its check is done | Close a browser test's pages when done with them; every open board keeps drawing |
| Playtest tweaks | `full-game`: "The dice cleared themselves", now and then | The check that the dice stay up ran whenever the attack count was 1 after an attack step, not only after the first attack. When a later click on a target made no attack (the test allows for that), the check ran again, but the last command was then a move, which has no dice. It showed up now because a squad figure that can still attack keeps the selection after a move, so attacks come at other points in a turn. The count itself was judged from the attacker's targets 150 ms after the click, which the first attack's dice scene could outlast in software | The check runs only straight after the click that made the first attack; an attack is counted when its wound numbers float up after its shows (`__aoh.woundsShown()`, a 0 for a miss), with no sleep; and the test closes the self-closing attack show, and skips the intro, by dispatching the click on the element, so a click can never land on the board | A check meant for one moment must test that moment (here, "this click attacked"), not a counter that can stay put; judge an action by the state it changes, never after a set sleep |
| Playtest tweaks | `full-game` in CI: "R did not turn p2:0#1 from 225 to 270 degrees", the figure R would turn being p2:0#2 | A move renders first and a squad hands the selection on in the next render. The test read which figure R turns in between. Before, a figure that had not moved could not turn, so R still fell to the one that moved; now R turns the chosen figure before it moves too | `checkTurning` waits until `__aohUi.turning` has stayed the same for three animation frames before reading it | After an action, let the play screen's follow-up renders settle before reading a hook that depends on the selection |
| #72 | `models` and `gallery`: "Expected all 48 units to have a model, found 56" | Both tests held the roster to a fixed count, so a new faction broke them though every model and card was fine | The counts now say 56 | When the roster grows, update the counts in `e2e/models.mjs` and `e2e/gallery.mjs` along with `content.test.ts` |
| #80 | `full-game`: clicking the Glyphs tab timed out, "pass-screen intercepts pointer events" | After deployment the next player's pass screen covers the page; the new check clicked the drawer's Glyphs tab before passing the device | The check moved into the play loop, at the first turn, when nothing covers the board. (Passing the device first instead broke the loop, which places tokens only after it has seen the pass screen) | In a hot-seat test, click on the play screen only once its turn panel shows; leave pass screens to the loop that handles what follows them |
| #80 | `menu`: "strict mode violation: getByRole('region', { name: 'Glyphs' }) resolved to 2 elements" | Playwright matches a name by its words unless `exact` is set, and the new drawer was labelled "Log, glyphs and keys" | The drawer is labelled "Side drawer" | Give a region a name that does not contain another region's name |
| #96 | `editor` (caught before it failed): the setup check read the chosen map from `getByRole("combobox", { name: "Map" })` | Playwright matches accessible names by substring, ignoring case, so "Map" had been finding the "My maps" box; once the map picker took the name "Map", the check would have read a button as a `<select>` | Read the picker's text, with `exact: true` | Pass `exact: true` when another control's name contains the one you want |
| #113 | `full-game`: "Hovering a hex the figure may move to shows no preview: null" | Both armies had drafted Brass Hussars, big cavalry crowded together; the nearest hex the figure could move to lay under another figure's model, which took the pointer, so no preview showed | A hex that shows no preview is skipped and the next one tried; the game still fails at the end if no preview was ever checked | Before hovering or clicking a hex, allow for a figure's model standing over it: try another hex rather than failing on the first |
| #113 | `full-game`: "An attack did not open with its intro" | The same mirror match of Brass Hussars: the attacker's own model stood in front of its target on screen, so the click at the target's middle landed on the attacker and started no attack | The attack click tries points up the target's height (a half, most of the way up, near the base) until the intro opens; the game still fails at the end if no intro was ever seen | Click a figure at more than one point when big figures stand close together, and judge the click by what it opened |

## Safety nets

- Every push to `main` runs every check, so anything a narrow pull request run missed shows up at once.
- **Run workflow** on the CI workflow in GitHub's Actions tab runs everything for any branch.
- Files no rule knows run everything.

## In CI

`.github/workflows/ci.yml` has four jobs:
1. **plan** runs `scripts/affected.mjs` against the pull request's base and lists its choices in the run summary.
2. **check** runs typecheck, the chosen unit tests and the build, or is skipped.
3. **e2e** runs each chosen browser test as its own parallel job, named `e2e (online)` and so on. It installs only Chromium's headless shell, cached by Playwright version, and no system packages: GitHub's Ubuntu machines already have the libraries it needs. When a browser test fails, a screenshot of its page (every player's, in the online test) is attached to the run as `failure-screenshots-<test>`, on the run's summary page.
4. **CI result** passes when every other job passed or was skipped. Make this the one required check in branch protection, since skipped and parallel jobs change name from run to run.

## Locally

```sh
pnpm affected          # show what this branch needs, against origin/main plus uncommitted edits
pnpm check:affected    # run it
node scripts/affected.mjs --all --run   # run everything
```

## Keeping it current

The rules live in `RULES` in `scripts/affected.mjs`. When you add a package, a browser test or a client file that only one browser test uses, update the rules, this page and `scripts/affected.test.mjs`. A test fails if the browser tests in `apps/client/package.json` and the script's list differ.
