# Age of Heroes: notes for contributors and agents

## Start here
- [docs/PLAN.md](docs/PLAN.md) is the hand-off between sessions: the current status, what is next and on hold, what to know before a change, and how to start a session. [docs/HISTORY.md](docs/HISTORY.md) has what each pull request built and why. [docs/RULES.md](docs/RULES.md) has the rules the engine implements.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) maps the code; its "Client feature notes" say what each client feature does and where.
- [docs/CONTENT.md](docs/CONTENT.md) explains how to add units, abilities and maps.
- [docs/TESTING.md](docs/TESTING.md) explains which checks each kind of change runs, what each browser test covers and how to write one.
- [docs/HOSTING.md](docs/HOSTING.md) covers the online game server: Render, restarts, versions and the limits built in.
- Keep the docs current: change RULES, PLAN and the other docs in the same pull request as the behaviour they describe, and add the pull request's section to HISTORY and a line to PLAN's "Done lately".

## Working with the owner
- **Ideas are approved one at a time.** When there are several ideas or a review's findings to choose from, offer them in a form (one question per idea, with Approve, a variant or two, and Reject) rather than as a list to answer in prose. Record what is declined under "Considered and closed" in PLAN.md, with the reason given.
- **The owner merges.** Open each pull request ready for review and watch its CI; merge only when the owner asks, and only once every check on its latest commit has passed.
- **Keep checks in proportion.** A small, low-risk change (a CSS fix, a wording change) needs no long local browser run when the owner says so; CI runs the browser tests anyway.
- **Visual changes stay subtle.** Effects the owner found too strong were toned down (bloom, #128) or removed (worn tile edges); prefer the quieter option and show a screenshot.

## Engine rules
- `packages/rules` must stay pure and deterministic: no DOM, no Node APIs, no `Math.random`. All randomness goes through the seeded `Rng` stored in `GameState.rng`, so `replayGame(setup, commands)` reproduces any game. Saves and online resume depend on it.
- The engine is a reducer: `applyCommand(state, command, ctx)` never mutates its input and returns events. New player actions are new `Command` variants. Validate them, fail with `RulesError`, and add them to `commandSchema` in `packages/protocol`.
- Anything secret must be removed in `viewFor`. The server only ever sends views.
- Read a unit's stats with `cardOf` or `unitCard` (`game/queries.ts`), never straight from `ctx.cards`: a player's `edge` (a CPU's difficulty in games from before #147) is added there. Read a player's points budget with `budgetOf` (`game/draft.ts`): a CPU on Hard has an `armyBonus`.
- Rule numbers that may need tuning belong in data (`packages/content`), not in engine code.
- **New rule options** are optional fields of `GameSetup` and `GameConfig` (as `tokenRule`, `tokenAllowance`, `tokenOrder`, `glyphs`, `facing`, `swampRoll`, `iceSlip`, `treeShapes`, `wallHeights`, `wallJoins`, `zoneOfControl`, `glyphPickup`, `strikeFromBehind`, `engagedSpecials`, `hitZones`, `scoring`, `undos`, `turnTimer`, `draft` and `initiative` are): new games set them, and a save without them keeps the old behaviour, so it still replays exactly. A new option goes in `NEW_GAME_RULES` (`game/engine.ts`), which hot-seat setup, quick battles and the server all spread into each new game, and in the protocol's `setupSchema`; tests check both keep every option. A change to how an existing option plays breaks the replays of games that used it; say so in the pull request.
- Abilities are implemented in `packages/rules/src/game/abilities.ts`; one attack's dice and wounds in `strike.ts` (shared by attacks and moves); powers (the `power` command: Hurl, Quake Stomp, Fire Breath, Bonecall, Call to Arms), extra attacks and Lurk in `combat.ts`. Lasting effects are state fields (`pinned`, `poisoned`, `spent`, `called`, a castle gate's wounds in `gates`; on the turn `extraAttacks`, `once`, `callUnit`, `slipped`), so they replay and save.
- **Undo** (`undoMove`): before each move the engine keeps the whole game as it was (`ActiveTurn.undo`) and an undo restores it. Only a move that rolled no dice and only moved figures may be taken back; any other command but `face` clears the list. `viewFor` must strip the stored games (they hold secrets) and send only `undoable`.
- **Turn timer** (`turnTimer`): the rules keep no time. The screen (hot-seat) or the server (online, `RoomManager.tick`) ends a turn that runs out with `endTurn` and `timedOut`, so the time-out is saved and replayed like any command; the time left is not.
- Castle walls, gates and ladders (`game/castle.ts`): the board makes castle pieces solid with ground on top; a broken gate is open through `withGates`, which every new entry point that moves figures or checks a path must call.
- **Battle scoring** (`scoring: "battle"`, new games): every new way to wound or destroy a figure passes the player who did it (`by` in `woundFigure`, `destroyFigure` and `forcedMove`; null for no one), every revival goes through `reviveFigure` and every heal calls `figureHealed`, so the score stays right. The loss weight and the point goals offered are `battleScore` in the tuning.
- Line of sight goes through `game/sight.ts` (`figureInSight`, `spotInSight`, `sightBlockers`). New games set `treeShapes: "canopy"`: trees block it with a trunk and a cone of leaves (`canopy` in their scenery data), as drawn. New games set `hitZones: "models"`: figures are boxes from `ctx.hitShapes` (body to hit, gear only blocks) and an attack needs `sightShare` (20%) of the target's body in sight; older saves leave it out and keep tokens and the hit band.

## Content rules
- Unit content must be original: no names, characters, card text or stat lines copied from existing games.
- Every squad has 1 special ability and every hero 2; Flying does not count.
- No ability is on more than two units (Flying aside), and few are on two. Prefer abilities that change how a unit plays over plain extra dice.
- Heroes have 2 to 8 Life. Squads have 1 to 3: most have 2, the most fragile 1, and only squads of 2 or 3 figures may have 3.
- Squads have at most 4 figures.
- Point costs come from the balance model (`BALANCE_REPORT=1 pnpm test balance --silent=false`).
- A save holds its map but only its cards' ids, so changing a card's stats or abilities changes how older saves replay; say so in the pull request.
- The roster keeps heroes and squads, and ranged and melee, within about 60/40 of each other (a guideline, not a hard rule), and every faction has each kind.
- **Random battlefields** (`packages/content/src/generate.ts`) stay pure and seeded (the rules' `Rng`, never `Math.random`), so a map number always makes the same map. Every map they make must pass the checks the premade maps do; `generate.test.ts` makes one of every choice. A change to their numbers changes the maps each number makes, never a saved game (it holds its map).
- Tests in `packages/content/test` enforce all of this; update their expected counts when the roster grows, and the card counts in `apps/client/e2e/models.mjs` and `gallery.mjs`.

## Client rules
What each client feature does, and the code that holds it, is in "Client feature notes" in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); read the part you are changing first. These are the rules to keep.

### Games and online
- **Stores:** `session.ts` holds the game in play, `online.ts` the connection and lobby, `saves.ts` named saves, `settings.ts` each player's display choices. Online commands set `session.pending` until the server answers; the UI blocks repeat actions meanwhile.
- **New games** (hot-seat `SetupScreen.tsx`, online `apps/server/src/rooms.ts`, quick battles, which `quickBattle.ts` builds from that setup) all spread `NEW_GAME_RULES`; online games add `draft: "open"` and `initiative: "players"`. **Older saves** leave options out and must keep playing and replaying exactly as before (the old token rules, no facing, no glyphs, tokens for line of sight and so on): keep every old path working.
- **CPU players** (`packages/cpu`, played by `src/cpu/useCpu.ts` on one device and by `apps/server/src/cpuSeats.ts` online, which asks a player's browser to think and never thinks itself): the CPU decides only from `stateFromView(viewFor(state, player))` and its own seed, never from the full state, and every action it takes is an ordinary command, pointed out before it is made. A new ability kind, command or rule option must be one it can use or safely ignore: `packages/cpu/test` plays whole games. A new screen part that shows secrets asks `onlyViewer`, and never shows a CPU's.
- **Not game commands:** pings (P), the acting player's `chosen` figure (the arrow on the other screens), beats and the `watched`/`watching` messages are protocol messages; the server rate-limits pings and never logs, saves or replays any of them.
- **Versions:** `GAME_BUILD` (`packages/protocol`) is a fingerprint of the rules, content and protocol sources (`scripts/gameBuild.mjs`), stamped in by both Vite builds; the server refuses a client with another one. A new way into a room must send `build`, and the Docker image must keep copying `scripts/gameBuild.mjs`.
- **Lost rooms:** the host's browser keeps the server's automatic saves and brings a lost room back under its old code; saves hold seats only as token hashes (`Replay.seats`), never tokens. Keep `RoomManager.shutdown` sending the host the game before the server closes.

### Drawing
- **Graphics quality:** every new effect reads `useGraphics()` and is off at Low; Low must stay as quick as it is. A new fight effect also follows the **Battle effects** switch (`battleEffects` in `settings.ts`, read as `fx` from `screens/play/useFightEffects.ts`) and keeps within the attack's existing timings, so a fight takes no longer. The classic look (B) keeps its plain figures and flat colours at any quality. A new display choice goes in `settings.ts` and the Display panel.
- **Draw on demand:** the board uses `frameloop="demand"`. Start an animation with `useWake()` and call `invalidate()` each frame while it runs, plus one frame after. A resting board draws nothing (`full-game` checks); only decorative loops (`useLoop`), moving water and lava, and the tavern's fire, candle and lanterns (`scene/Tavern.tsx`, at High) keep drawing, and they stop under reduced motion.
- **Budgets:** the board stays within 300 draw calls at Low (`full-game`) and 600 at High with shadows (`graphics`).
- **Post-processing** (`scene/PostEffects.tsx`) draws the board at High in the detailed look: a new glowing marker brightens its colour with `glowing` (`scene/glow.ts`) while `useGlow()` is true, never by a fixed factor, rather than adding a pass, and anything else that draws the board's frame must keep `renderer.info` counting the whole frame.
- **Figure models** (`apps/client/src/models`, see [docs/CONTENT.md](docs/CONTENT.md)): as tall as the card's Height with the base, on its footprint, within the overhang limits and 3,000 triangles (`TRIANGLE_BUDGET`, High's parts and ground included). A new unit needs a classic and a detailed model. Anything a figure holds is `gear`. When a model's parts change, write the hit shapes again (`hitShapes.json`), which changes that unit's line of sight: say so in the pull request. Keep the card drawing's gear (`held()` parts) matching the model's, so the hit zone picture stays true.
- **Line of sight never reads a drawing:** it uses the rules' shapes (hit shapes, tokens, scenery rules). Figures take clicks through unseen token-shaped targets that stay on their real hex while the drawing hops.
- **Figure labels** are one DOM layer positioned each drawn frame; never go back to drei `Html` per figure (it threw on unmount).
- **The table** must not change the camera (views and zoom limits come from the board alone), and `scene/tableLayout.ts` stays pure, with its unit tests. Decorations on the table go only where `placeDecor` finds room, never on the board or a card; the rooms round the table (the tavern, the game room and the workshop) stay round the camera's furthest view, and nothing hangs over the table but the game room's chandelier and the workshop's shop lights, which stay above that view.

### Play screen
- **Left click looks, right click attacks:** choosing, moving and an enemy's reach are left clicks; an attack and anything aimed in place of one is a right click (`onAttack`, through `scene/RightClicks.tsx`).
- **A risky move takes two clicks:** what counts as risky is `moveRisks` in the rules (`game/risks.ts`), which the orange outlines, the warning and the second click all read. A new hazard on the way of a move goes there, with its words in `src/moveWarnings.ts`, which never give the chances.
- **The dice show** only shows rolls the rules have made and never changes the game, except that online the initiative show's button sends the player's `rollInitiative`. Keep the dice simulation (`scene/diceRoll.ts`) pure; `test/dice.test.ts` checks every throw lands on the rolled faces.
- **Results kept back:** while a command's show plays (`held` from `useAttackShow`), nothing gives its result away: a new place that shows Life, scores, cards or log lines reads `shown` (the game before the command) in `PlayScreen.tsx`, not `state`.
- **Dialogs** use the sheet look (`ui/sheet.css`, `.panel.sheet`) and ask with `confirmChoice` (`ui/ConfirmDialog.tsx`), never `window.confirm` or `alert`.
- **The help line** (`turnHint` in `screens/play/useTurnSheet.ts`) stays one short line; key lists go in the Keys tab.
- **The play screen's hooks** (`screens/play/`) are called in `PlayScreen.tsx` in the order of its sections, and their effects run in that order: keep it when adding one, and run every browser test after changing them.
- **The right panel** keeps its Save, Quit, Display and "?" buttons on screen at any window height (`full-game` checks).
- **How to play** (`ui/RulesGuide.tsx`) explains RULES.md in plain words: change it in the same pull request as a rule it describes, and read tuned numbers from the content data rather than writing them in.

- **Tutorial** (`src/tutorial/`): a lesson's game is a `practice` session, never saved, and its guided steps let only their own action through (`Practice.play`). Its battlefields stay under 100 hexes each, its tips never give odds, and the numbers in them come from the content data. A change to a rule, a control, a button or one of its units must keep the lessons true: `test/tutorial.test.ts` plays each step by the rules, and `e2e/tutorial.mjs` and `e2e/advanced.mjs` in the browser. Tips find buttons by `data-guide` and the selectors in `lessons.ts` and `advanced.ts`.

### Menu, music and sounds
- **Loading screen** (`index.html`, `src/splash/`, `src/splash.ts`): plain HTML and CSS that must paint before any script, in the War Table look whatever the menu style. Animate only `transform` and `opacity` there, keep the title under three flashes a second, and keep it still under reduced motion. How long it shows at least is `LEAST_SECONDS`. Its music starts in `index.html`, before the script: drawing the first screen blocks the page, so nothing that must happen on time can wait for it.
- **Main menu:** a new choice or setting goes in all four styles (Hex Command keeps its eight hexes: How to play is only its "?") and fits the 1280 by 720 stage without scrolling (`e2e/menu.mjs` checks). Maps are chosen in the map picker (`screens/menu/MapPicker.tsx`), whose list opens on the stage, so new maps need no room in the panel.
- **Music and sound effects:** CC0 or CC-BY only, never share-alike or non-commercial. A new track or sound goes in `musicTracks.ts` or `soundEffects.ts`, [docs/CREDITS.md](docs/CREDITS.md) and the test that matches the list to the files. Keep `jukebox.ts` free of timers and the DOM.
- **Version:** change `version` in `apps/client/package.json` only when the owner asks.

### Browser tests
- **Hooks:** tests drive the game through `window.__aoh` (`scene/TestHook.tsx`), `window.__aohUi` (`PlayScreen.tsx`), `window.__aohPingsHeard`, `window.__aohMusic` and `window.__aohSfx`; keep them working when changing those screens.
- **Read "Known pitfalls" and "Writing a browser test" in [docs/TESTING.md](docs/TESTING.md)** before changing a browser test. When one fails because of the test rather than the game, add a row there in the same pull request as the fix.
- **Test mode** (`window.__aohTest`, `src/testMode.ts`) only draws the table more simply, keeps the narrower zoom limits and draws at Low unless `window.__aohHighGraphics` is set (only `graphics.mjs`), and takes the loading screen down at once unless `window.__aohSplash` is set (only `menu.mjs`), and does not offer a new player the tutorial unless `window.__aohOffer` is set (only `tutorial.mjs`). Keep test-only differences to these and list any new one here.

## Checks and delivery
- **Before pushing:** run `pnpm check:affected`. It runs the typecheck, build, unit tests and browser tests that the branch's changes affect (`pnpm affected` shows the plan). Docs-only changes need nothing. Browser tests render WebGL in software, so wait for state, not for time, and avoid fixed sleeps. With every browser test in the plan it takes about 20 minutes; run it in the background and wait on its log.
- **Trying a change in the browser:** a throwaway script in `apps/client/e2e` (it needs Playwright from there) can serve the build with Vite's `preview`, load a save file made by a script against the engine, and take screenshots. Delete it before committing. To film an animation smoothly in software rendering, call `page.clock.install()`, then `page.clock.pauseAt(...)` once the page has loaded, and step time with `page.clock.runFor(1000 / 30)` before each screenshot (`animations: "disabled"`); `?dice` is the quickest way to film the dice show.
- **Test routing:** `scripts/affected.mjs` decides what runs, in CI too. When you add a package, a browser test or a client file only one browser test uses, update its rules, `docs/TESTING.md` and `scripts/affected.test.mjs` in the same pull request.
- **Pull requests:** work goes to a branch and lands as one pull request per phase or content drop, with CI green. The owner decides when to merge. Pull requests are squash merged, so start the next piece of work from the latest `origin/main`, not from the old branch.
- **Unused code:** the typecheck fails on unused locals and parameters (`tsconfig.base.json`); delete what a change leaves unused.
- **Army card or figure:** in text for players, "army card" means every figure on that card; anything that reaches fewer says "figure" or "figures" (the owner's rule, #156).
- **Writing style for docs and UI text:** plain, short sentences; no em dashes (use commas or semicolons).
