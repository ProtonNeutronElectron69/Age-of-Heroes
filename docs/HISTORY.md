# Age of Heroes: History

What was built, phase by phase and pull request by pull request, oldest first, with the owner's requests and the choices made along the way. [PLAN.md](PLAN.md) has the current status and what comes next; this file only grows, a section per piece of work.

When a pull request lands, add its section at the end of this file and a line under "Done lately" in PLAN.md.

### Phase 0: Foundations (done, #1)
- [x] pnpm workspace with `rules`, `content` and `client` packages
- [x] Hex math (axial coordinates, distance, rotation, lines, rings, world conversion)
- [x] Piece and footprint shapes: 1, 2, 3-line, 3-triangle, 2x2, 7 and 24-hex
- [x] Stacked map model with bridges and overhangs, plus validation (overlaps, floating pieces, start zones)
- [x] Terrain table with all ten terrain types and their rule data
- [x] Seeded RNG and attack and defense dice
- [x] Unit card and map schemas
- [x] Turn engine: secret token placement, d20 initiative with tie rerolls, token 1, 2, 3 turn order, lost turns, X reveal, round limit, elimination, concession, scoring
- [x] Per-player views that hide secret tokens and the RNG
- [x] Sample map using every terrain type, with 6 start zones and a bridge
- [x] Client preview: 3D map, hex inspector, dice roller
- [x] CI (typecheck, test, build) and GitHub Pages deployment
- [x] Rules written up in `docs/RULES.md`

### Phase 1: First playable game (done, #2)
- [x] 8 original starter units across 4 factions, with both card sides filled in
- [x] Game setup screen: 2 to 6 players, names, army size, round limit, map
- [x] Snake draft by card count, with unique cards exclusive and start zone room checked
- [x] Deployment into start zones in draft order, with auto place
- [x] Map layouts that pick spread-out start zones for each player count
- [x] Unit tokens on the board, as tall as their Height, with the hit band shown; hover or click for the unit card
- [x] Token placement with a pass-the-device screen between players
- [x] Initiative and round bar showing revealed tokens
- [x] Movement: reachable hexes, path preview and cost, climbing and headroom, friendly pass-through, water and swamp, lava, ice, road bonus
- [x] Simple line of sight against terrain
- [x] Attacks with dice results; destruction on any wound; swamp damage at the end of a turn
- [x] Round limit and elimination victory screens
- [x] Game log, and games saved in the browser so a reload can continue them
- [x] Tests: engine unit tests, random full-game simulations, and a browser test that plays a full game through the UI

### Phase 2: Map editor (done, #3)
- [x] Place, rotate and stack all seven piece shapes in all ten terrains; pieces land on whatever is under them
- [x] Bridges and overhangs, with a manual level control and live validation (overlaps, floating pieces, scenery, zones, layouts)
- [x] Scenery (trees, ruined walls, boulders) that blocks movement, deployment and line of sight
- [x] Start zone painting for up to 6 zones, and which zones each player count uses
- [x] Undo and redo
- [x] Save maps in the browser ("My maps"), export and import map files, and play any map
- [x] Library of four premade maps: Proving Grounds, Twin Fords, The Mesa and Glacier Pass (two large ones joined later; see Phase 9)
- [x] Setup screen offers only the player counts a map supports
- [x] Browser test that builds, exports, imports and plays a custom map

### Phase 3: Full rules core (done, #4)
- [x] The full rules as a second rule set at setup; drafts by card count until the Phase 4 points budget (the simpler rule set has since been removed)
- [x] Card backs with Life and abilities; Life and wounds tracked, with life badges on tokens
- [x] Elevation bonuses, the Height climbing limit, and falling damage on every step
- [x] Engagement, the engaged-attack restriction, melee needing engagement, and passing strikes
- [x] Strict 3D line of sight against hit bands, with figures blocking, plus a figure's-eye camera
- [x] Multi-hex figures (2x1, 3x1, 2x2): standing with a 1-level straddle, shifting and turning, deployment with facing, sight and range from any hex
- [x] Squad activations with interleaved moves and attacks (both rule sets)
- [x] Risky paths (lava, ice, falls, passing strikes) shown in orange and avoided by the suggested path
- [x] Rule numbers (falling dice, passing strike dice, height bonuses, straddle) as tuning data
- [x] One original 2x1 unit, Old Rootback, to bring big figures into play
- [x] Tests: rule and multi-hex unit tests, random games, and a browser game

### Phase 4: Abilities and armies (done, #5)
- [x] Ability system: abilities named on cards with tunable params, implemented as hooks into attacks, defense, movement, reactions and end of turn
- [x] All 17 abilities on the roster: flying, trample, smoke step, massed volley, grove song, rally the line, deflector field, hidden in the leaves, moss armor, brace, answering blade, thick hide, salvage protocol, field dressing, and the special actions ember spit and mortar barrage (area attacks) and lantern gaze (mind control)
- [x] Roster of 16 original units, 4 in each of 4 crossover factions (two of them multi-hex)
- [x] Snake draft with a points budget, passing, unique limits and start zone room
- [x] Optional faction-pure mode
- [x] Balance model to set and check point costs, enforced by a test
- [x] Client: budget and faction options, points in the draft, special action buttons, ability rolls and notes in the dice panel and log
- [x] Grow the roster to 30 units (see Roster, below)

### Roster: 30 units (done, #8)
- [x] 14 new original units across all eras and myths: sabre-tooth predators, ancient desert archers, Viking huscarls, medieval knights, samurai, World War 2 riflemen, relentless hunter robots, skeleton legions, orc raiders, a necromancer, a death knight, a bone wyrm, an angel and a battle mage
- [x] Two new factions, the Ashen Host (undead, orcs and dark magic) and the Dawnhold Covenant (knights, northmen, archers, an angel and a wizard), and one new unit for each starter faction: 6 factions of 5
- [x] Balance across the roster: 15 heroes and 15 squads, 15 ranged and 15 melee units, and every faction has heroes, squads, ranged and melee units
- [x] 14 new abilities: Charge, Steady Aim, Longshot, Pack Hunt, Way of the Blade, Bloodrage, Fury, Smite the Unholy, Command the Dead, Shield Wall, Soul Reap, Reboot, Reassemble, and the Arc Lightning special action
- [x] Life: heroes have 2 to 8 (the Siege Walker drops from 9 to 8); most squads have 1, and three tough squads of 2 or 3 figures have more: Hollowsteel Hunters (2 figures, 3 Life), Silverlance Knights and Duskfang Prowlers (3 figures, 2 Life). A test enforces it
- [x] Every squad has 1 special ability and every hero 2 (Flying not counted); the starter heroes, and the Skyhook Raiders, gained one each, mostly reusing existing rules under names of their own. A test enforces the counts
- [x] The first 3x1 figure (Marrowcoil, the Bone Wyrm), checked to deploy on every map
- [x] Point costs set with the balance model, every unit within 0.9 to 1.05 of its modelled value (some starter costs moved by 5 to 15 points to get there); random full games now close in and fight, exercising the new abilities

### Phase 5: Online multiplayer (done, #6)
- [x] Shared protocol package: every client message checked with a schema before the server acts on it
- [x] Authoritative game server running the rules engine; a player can only act for their own seat
- [x] Lobbies with 5-letter room codes, up to 6 players, host starts the game; any map, including custom ones, with every setup option
- [x] Each device sees only its own view: other players' secret tokens, the dice seed and the RNG never leave the server
- [x] Reconnecting: a seat token kept in the browser puts a player back in their seat after a dropped connection or a reload
- [x] Spectating by room code, with the same hidden information as an outsider
- [x] Leaving mid-game concedes; the game goes on for the rest
- [x] Game replays: download the record at game over and step through it in the replay viewer (online and hot-seat games). Removed later at the owner's request (playtest tweaks)
- [x] Client: Online panel on the setup screen, lobby, turn gating per device, connection status, no pass-the-device screen online
- [x] Docker image for the server, a Render blueprint, and hosting steps in [HOSTING.md](HOSTING.md)
- [x] Tests: protocol and server tests (secrecy, authority, rejoin, spectators, replays) and a browser test with two players and a spectator on separate devices
- [x] Create the Render service and set `GAME_SERVER_URL`: the server runs at `wss://Age-of-Heroes-server.onrender.com/ws` (health page: <https://age-of-heroes-server.onrender.com/health>)

### Phase 6: Saved games, computer opponent, tutorial
Saved games are done (#7), and How to play (#105) explains the rules, and the computer opponent (#145) and the interactive tutorial (#153) followed.
- [x] Saved games
  - [x] Named saves of hot-seat games in the browser: save from the draft or the battle, then load, download or delete them from the setup screen
  - [x] Save files: download a game and load it on any device
  - [x] The unfinished game is still kept automatically, and the setup screen says which game "Continue" resumes
  - [x] Online save files: the host can save at any moment and download the game; later the host resumes it in a new room from the Online panel, each player claims their army, and the host continues from the exact same position. The server keeps nothing on disk
  - [x] Coming back to an online game (reload, dropped connection) brings back the whole game log, not just the board
  - [x] The client waits up to 90 seconds for a sleeping server to wake, and says so
  - [x] Tests: host-only saving, resuming and claiming armies on the server; browser tests that save, quit, reload and load a hot-seat game three ways, and save an online game mid-battle and resume it in a new room with both players
- [ ] Computer opponent (on hold)
- [x] How to play: a rules guide from the main menu and the "?" button (#105; see its section below)
- [x] An interactive tutorial that walks a new player through a game (#153)

### Playtest fixes
- [x] Eye view must be closed before ending a turn, and it closes itself when a turn ends any other way. Ending a turn in eye view used to crash the play screen to a grey page
- [x] Eye view faces the enemy last clicked, else a target, else the nearest enemy. It no longer follows the pointer, which made the camera swing back and forth
- [x] A red arrow floats and spins above the figure chosen to act
- [x] Eye view looks all the way around: drag, or hold the arrow keys. It still starts facing the enemy last clicked, else a target
- [x] Smoother camera: the board draws each terrain type as one instanced mesh with one set of outlines (about 130 draw calls instead of over 1000), hovering skips work while the camera is dragged, and the camera follows the pointer more closely
- [x] Start zones on premade maps grow at deployment to fit the drafted army. Custom maps keep the zones painted in the editor, which can also turn growing on. A unit with no room at all sits the game out instead of stalling the game
- [x] Multi-hex figures are one larger piece instead of one token per hex
- [x] The selected unit's card stays on screen, with a button (or C) to hide it
- [x] The dice panel is larger, sits at the bottom of the screen and stays up until closed or the next action
- [x] The initiative roll shows its d20s in the dice panel
- [x] Keys: WASD pans the map, 1 to 4 pick a squad's figures, E opens and closes eye view, Space ends the turn, R turns a multi-hex figure, C shows or hides the unit card
- [x] Eye view uses a wider lens, so distances look true to the hex count
- [x] After a squad figure moves or attacks, the next figure that has not acted is selected

### Editor tools and custom points
- [x] Games take any points budget from 50 to 9999, or no limit
- [x] Editor: "Show next problem" moves the camera to each problem in turn, and "Remove problem pieces" deletes every floating piece and every piece of scenery with a problem
- [x] Editor: drag a box in the Erase tool to remove everything in it, at every level
- [x] Editor: the grid is about 10 times larger and square; special terrain buttons explain their effect after a second
- [x] Editor: "Reset start zones"
- [x] Editor: random fill adds a light scatter of small pieces on a chosen level, matching the terrain under them, or scenery; click again for more
- [x] Editor: Shift+click puts a piece beside another at the same level. Bridges count as held up when they touch held-up pieces on two opposite sides, and a bridge of 1, 2 and 3-hex line pieces is drawn as one span with its hex outlines

### Map rules
- [x] Pieces stand by balance: a piece's middle must sit between at least 2 points it rests on or touches (1 for a single hex). Bridges and caves stand; a slab held at one edge does not. The editor shows a piece that would not be held up in orange before it is placed
- [x] No sealed empty spaces inside the terrain, and no pieces off on their own
- [x] No scenery in start zones
- [x] "Fix problems" removes loose and detached pieces and problem scenery, fills sealed spaces and takes bad hexes out of start zones

### Roster: 48 units
- [x] A hero and two squads for every faction (18 units), with points from the balance model
- [x] 12 new rules: Pin, Shove, Grapple Line, Last Stand, Fae Step, Will-o'-the-Wisp, Regrowth, Volatile Core, War Drums, Corpse Feast, Challenge, Piercing and Mending Hymn
- [x] Heroes and squads, and ranged and melee, kept within about 60/40 (now 21 heroes and 27 squads, 24 ranged and 24 melee)

### Faster checks
- [x] CI runs only the checks a change affects: docs run nothing, unit card data runs the content tests, and each browser test runs only for the code it covers, in parallel. Pushes to `main` still run everything. `pnpm check:affected` does the same locally. See [TESTING.md](TESTING.md)
- [x] A full CI run down from 10 to 11 minutes to about 3 (#31 to #34):
  - [x] The online browser test reloads a page during the draft, plays a few turns rather than a whole game (the server's unit tests play whole games), and gives each player their own browser. It had failed on `main` since the gaming table
  - [x] `full-game` plays to the 5-round limit and ends each turn at once after its one-off checks
  - [x] Browser jobs install only Chromium's headless shell, cached, and no system packages
  - [x] The play and replay boards draw only when something changes; the selection arrow and the rings keep moving unless the system asks for reduced motion, as the browser tests do
  - [x] Browser tests run in test mode, with a simpler gaming table to draw; players keep the full table
  - [x] A failing browser test's screenshot is attached to the CI run

### Menus, gallery and play screen (done, #22 to #27)
- [x] A unit gallery on the main menu: every unit card in a scrolling grid, 5, 3 or 1 across, filtered by faction, type, attack and a search, and sorted by name, faction or a stat. Choosing a card opens its figure model to turn and zoom (#22)
- [x] Figure models drawn on the board (#23)
- [x] A reworked main menu in four styles chosen under **Menu style**: War Table (the board and its armies drift behind the menu), Atlas (an inked atlas on parchment), Banner Hall (house banners in a torchlit hall) and Hex Command (a honeycomb of faction hexes). Each fits a landscape window without scrolling and animates its buttons on hover (#24)
- [x] Menu defaults: no round limit, a 1000 point army, Proving Grounds and 2 players, with army buttons for 500, 750, 1000 and 1500 points. Gallery cards lift and glow gold on hover (#25)
- [x] The play screen follows the action. On every player's turn the camera glides to the acting unit at a standard zoom and angle and its card comes up; after a squad figure acts, the camera moves on to the next figure. Resting the pointer on another unit for half a second shows its card, smaller, below the acting unit's card until the pointer leaves; clicking a unit keeps its card there (#26)
- [x] One set of rules. The simpler second rule set was removed, with its card fronts and its card-count drafts: every game has Life, abilities, height bonuses, engagement and strict line of sight, and armies are drafted to a points budget. Saves and replays of games under the removed rules are refused with a message (#27)

### Phase 7: Sound, models and art (done)
- [x] Unit cards redrawn as seven-hex cards in faction colours, for the whole roster, on the draft, play and replay screens. Each faction has a colour theme and an emblem. The card shows the unit's token label in its owner's colour and counts down Life as wounds land; clicking a card shows it large. Open the game with `?cards` in the address to see every card
- [x] Unit art and hit zone pictures for all 48 cards, drawn in five batches. The art style is ink and colour: dark outlines, flat natural colours and hatched shadows. The hit zone picture is the same drawing in greys, with the hit band (the top 40% of the body) in red and gear left grey. The faint emblem that stood in for art is gone. Open the game with `?cards` in the address to see every card
  - [x] Batch 1 (10 of 48): Captain Marisol Vance, Harrow Line Riflemen, Lady Asagiri, Glade Wardens, Sentinel K-7, Nexus Breachers, Vorhal, Barrow Legion, Dame Rowena Ashgrove, Stormwake Huscarls
  - [x] Batch 2 (20 of 48): Sister Maren Holloway, Gatewarden Pikemen, Lady Suzume, Crimson Lotus Guard, Sylvanne, Briar Sprites, Proxima, Swarmling Drones, Morvane, Covenant Crossbowmen
  - [x] Batch 3 (30 of 48): Sergeant Brannock, Concord Grenadiers, Kenzo, Shirokage Ronin, Queen Ilyth, Mossback Treefolk, Nexus Reclaimers, Grubnak, Bonebow Archers, Solenne
  - [x] Batch 4 (40 of 48): Concord Fusiliers, Teppo Gunners, Ashfang Oni, Duskfang Prowlers, Cinderjaw, Skyhook Raiders, Ruinmaw Orc Raiders, Ghoul Pack, Magister Orrin Vael, Silverlance Knights
  - [x] Batch 5 (48 of 48): Brass Hussars, Hollow Reed Shinobi, Old Rootback, Hollowsteel Hunters, Siege Walker Atlas, Marrowcoil, Sunbound Archers, Dawn Acolytes
- [x] Music, all instrumental and under open licences (CC0 or CC-BY; [CREDITS.md](CREDITS.md) and the menu's Credits button list them). The owner picked the tracks from a menu of options
  - [x] Four moods: the menus, a game in play, battle (from an attack's intro until 12 seconds after its show) and the victory screen
  - [x] A mood with several tracks plays them in turn: each fades out over its last 2 seconds, 2 seconds of quiet follow, and the next fades in. Changing mood fades the old music out, then the new in; the old mood keeps its place for next time
  - [x] Music on or off and its volume, on the main menu and under Display, kept in the browser
- [x] Sound effects, under open licences (CC0 or CC-BY), listed with the music in [CREDITS.md](CREDITS.md) and the Credits panel. The owner picked them from a menu of options; where several were picked, one plays at random, never the same twice running
  - [x] Board: a piece set down for each hop (a dragged figure makes it as the move is made), a splash on water or swamp, a fiery thump on lava
  - [x] Attacks: a sword sound (three to pick from) or a bow sound (two) as the intro begins, dice as they are thrown (attack, then defense, and each initiative d20), a blow as wounds land, and a clatter as a destroyed figure shakes
  - [x] Game: a gong as each round begins, a card placed when a unit is drafted or deployed, a glass ping when another player pings
  - [x] Interface: a tick when the pointer moves onto a menu button or a unit card in the draft or the gallery, and a click for every button
  - Not wanted for now: sounds for a blocked attack (added later, #161), your turn, or a refused action
- [x] 3D models for the figures in place of tokens
  - [x] Stage 1: a low polygon model for every unit, sized to its Height and its base. Open the game with `?models` in the address to see them
    - [x] Mockup (4 of 48): Captain Marisol Vance, Brass Hussars, Glade Wardens, Old Rootback
    - [x] Light brown bases with a coloured ring round the edge, waisted between hexes on larger footprints, and two colour schemes to switch between: faction models with player rings, or player models with faction rings
    - [x] A hero and a squad for every faction (12 of 48): Lady Asagiri, Hollow Reed Shinobi, Siege Walker Atlas, Nexus Reclaimers, Marrowcoil, Barrow Legion, Solenne, Stormwake Huscarls
    - [x] Ten more (22 of 48): Concord Fusiliers, Ashfang Oni, Shirokage Ronin, Cinderjaw, Mossback Treefolk, Sentinel K-7, Swarmling Drones, Vorhal, Ghoul Pack, Dame Rowena Ashgrove
    - [x] Ten more (32 of 48): Gatewarden Pikemen, Sister Maren Holloway, Kenzo, Teppo Gunners, Queen Ilyth, Briar Sprites, Skyhook Raiders, Proxima, Grubnak, Covenant Crossbowmen
    - [x] A third colour scheme: every model in medium grey, with the player's colour on the ring
    - [x] Ten more (42 of 48): Sergeant Brannock, Concord Grenadiers, Lady Suzume, Sylvanne, Duskfang Prowlers, Nexus Breachers, Morvane, Bonebow Archers, Magister Orrin Vael, Silverlance Knights
    - [x] The last 6 units (48 of 48): Harrow Line Riflemen, Crimson Lotus Guard, Hollowsteel Hunters, Ruinmaw Orc Raiders, Dawn Acolytes, Sunbound Archers
    - [x] Draw the models on the board in place of tokens, with Models or Tokens and the colour scheme as settings under Display (T switches). Line of sight and the hit band keep using the token shape
  - [x] Stage 2: more detail and colour, painted part by part (a uniform, armour, scales or fur in the scheme's model colour, the rest in natural colours), drawn in the detailed look; the classic look keeps the stage 1 models
    - [x] Six units: Captain Marisol Vance and the Concord Fusiliers (Iron Concord), Lady Asagiri and the Crimson Lotus Guard (House Kagero), Cinderjaw and the Duskfang Prowlers (Verdant Court)
    - [x] Ten more: Siege Walker Atlas and the Nexus Reclaimers (Nexus Collective), Vorhal and the Barrow Legion (Ashen Host), Dame Rowena Ashgrove and the Stormwake Huscarls (Dawnhold Covenant), Sister Maren Holloway and the Gatewarden Pikemen (Iron Concord), the Teppo Gunners (House Kagero) and the Glade Wardens (Verdant Court)
    - [x] Ten more: Sergeant Brannock and the Harrow Line Riflemen (Iron Concord), Kenzo and the Shirokage Ronin (House Kagero), Sylvanne and the Mossback Treefolk (Verdant Court), Sentinel K-7 and the Nexus Breachers (Nexus Collective), the Bonebow Archers (Ashen Host) and the Covenant Crossbowmen (Dawnhold Covenant)
    - [x] The last 22: the Brass Hussars (on painted horses) and the Concord Grenadiers (Iron Concord); Solenne, Magister Orrin Vael, the Silverlance Knights, the Dawn Acolytes and the Sunbound Archers (Dawnhold Covenant); Lady Suzume, the Ashfang Oni and the Hollow Reed Shinobi (House Kagero); Proxima, the Skyhook Raiders, the Swarmling Drones and the Hollowsteel Hunters (Nexus Collective); Marrowcoil, Morvane, Grubnak, the Ghoul Pack and the Ruinmaw Orc Raiders (Ashen Host); Old Rootback, Queen Ilyth and the Briar Sprites (Verdant Court). Every unit now has one
- [x] Board tiles: a detailed look for each of the ten terrains, painted in code (a moulded relief and colour variation under a plastic finish; the tile sides show a lip of the top over layers of earth or stone; lava glows), each tile turned by a random sixth so neighbours differ, and bold black outlines so the levels of a stack are easy to count. The classic flat look stays: **Look** under Display, or the B key, switches between them during a game, along with the scenery and the figures
- [x] Scenery art, in the same detailed look: stone blocks with moss (and ivy on the small ruined wall), fieldstones under capstones on the low wall, sandstone on the large wall, bark and needled tiers on the trees, a lumpy lichen-spotted boulder, and forest-floor or flagstone bases. Shapes stay within the classic outlines, so line of sight is unchanged. The classic look keeps the flat colours

### Phase 8: Tabletop feel (done)
The game should feel like a game played on a table. Nothing here changes the rules: the engine, saves, replays and online play are untouched.
- [x] Part 1: the table and the figures
  - [x] The board stands in the middle of a square gaming table that is as large as the board and the cards need. The camera is as it was without the table. Three tables to choose from under Display: Tavern oak, Felt gaming table, and Play mat on a workbench
  - [x] Every unit's card lies on the table, on a side chosen by where its player's start zone lies, facing that side; up to four players get a side each, five or six share, two to a side. Figures wait on their card until they are deployed, and destroyed figures are stood back on it, as the same models. Resting the pointer on a card, or clicking it, shows the card beside the board
  - [x] A figure that moves hops hex by hex along its path; a slide, shove or swap glides. Online and in replays too
  - [x] A figure can be dragged with the left button onto the hex it should move to, as well as moved by clicking the hex
  - [x] H makes the chosen figure jump (the one under the arrow; on another player's turn, the whole acting unit), so it is easy to find
  - [x] The camera zooms in close enough to look a figure in the face and pulls back far enough to see the whole table in its room (#34)
- [x] Part 2: dice
  - [x] An attack zooms in on the fight: the camera glides to the two figures and both unit cards and models come up over a dimmed board, then 3D attack and defense dice tumble and land on the faces the rules rolled. A command with several rolls (an area attack) plays them in turn. A click skips it, and the dice panel keeps the result afterwards. **Dice rolls** under Display chooses the full scene, dice only (just the 3D dice, in a small tray), or none
  - [x] Initiative: each player clicks a d20, which tumbles and lands on their roll; a tie rolls again. Skip shows every result at once. Online, each player clicks their own die, and since #41 no die is rolled until everyone has
  - [x] Apart from online initiative (#41), the engine rolls everything in one step; only the showing changes. With reduced motion the dice appear already landed. Replays show the dice panel as before

### Phase 9: Playtest updates (done, #40 to #50)
Small changes asked for after playing, online games especially.
- [x] Camera follow: three boxes under Display (Auto pan, Auto rotate, Auto zoom), the follow about a fifth further back, and every glide waits for a moving figure to land (#40)
- [x] The draft opens on the battlefield, with each start zone in its player's colour and name; **View map** brings it back at any time (#40)
- [x] A middle click on a hex shows its terrain, elevation, headroom, special rules, scenery and start zone (#40)
- [x] Online drafts are open: everyone picks at once, each card once per game, and a taken card greys out for everyone with who took it (#41)
- [x] Online initiative waits for every player's roll before any result is made or shown (#41)
- [x] Browser tests: a "Known pitfalls" log in [TESTING.md](TESTING.md), and a long timeout for clicks that open or close a 3D view (#42)
- [x] Online pings: P points at the spot under the pointer for everyone, in play (#43) and on the draft map (#44)
- [x] Attack roll pacing: the attack dice tumble longer and land first, then the defense dice; the result stays 30% longer (#45)
- [x] A **Keys** panel under the game log lists the hot keys; click its heading to fold it away, and the choice is remembered
- [x] Attack effects: every attack opens with a two-second intro (click to skip), whatever **Dice rolls** says: the camera frames the two figures side by side, a red aura rises round the attacker and a blue one round each target, a red arrow arcs from attacker to target, and a bow (a shot from range) or crossed sword and shield (melee) floats over them. After the dice, a red number of wounds floats up from each figure hit (0 for an attack that did no harm; falls, terrain and abilities too), and a destroyed figure stays where it fell until it has shaken. Replays float the numbers and shake the fallen. Online, a skip needs every player's click, and the player whose turn it is waits until everyone has finished watching (#48)
- [x] The game is **v1.0**. The main menu shows the version and the date of the last update (MM/DD/YYYY) in its bottom right corner (#49)
- [x] Two large 4-player maps, about twice the size of Twin Fords on a square outline (24 by 28 hexes), with a start zone in each corner. The same turned 180 degrees and nearly mirror-symmetric, so every corner is equally far from the centre. **Frostspine Peaks**: a summit 13 levels high, snowy ridges and passes between the corners, glaciers and frozen tarns. **Mirewood Fen**: pools, channels and swamp under about a hundred trees, with causeways to a walled mound in the middle

### Fixes after v1.0
- [x] Activation tokens: one token per unit. A player with fewer than four living units places one on each and leaves the rest off; a token left off skips that turn. New games use it (`tokenRule: "onePerUnit"`); older saves keep stacking, so they replay exactly
- [x] The attack intro shows the melee sign for a normal attack on a neighbouring figure, whatever the attacker's Range
- [x] The gaming table no longer flickers when zoomed far out: the camera's near plane now scales with its distance, and the table's slab sits clear of its top surface

### More scenery
- [x] Four new pieces, after the owner's reference art, each filling its hexes on a base: a **large tree** (12 levels, 4 hexes), a **large wall** (a ruined castle wall, 7 levels, 3 hexes in a line), a **small ruined wall** (5 levels, 2 hexes) and a **low wall** (3 levels, 3 hexes). A figure next to a low wall rolls 1 extra defense die against attacks from range across it, and walking figures can climb across a low wall for 1 extra move but not stop on it. The one-hex tree has a base too
- [x] The editor turns bigger scenery with R and previews where it goes; random scenery fill scatters every kind, bigger pieces turned at random, and random terrain fill leaves the hexes under bigger scenery alone

### Glyphs (#56 to #58)
- [x] Glyphs: small hex tiles scattered face down on the battlefield once every unit is placed, from none to all 11 (a menu setting, 4 at first; one of each kind). A figure that ends a move on one picks it up; only its player learns what it is, and holds it beside the board to use at any time in their own turn
- [x] Five stat glyphs (+1 attack, +1 defense, +8 initiative, +3 range, +2 move), one per unit, lasting until the unit is destroyed; healing a unit fully; resurrecting a destroyed unit beside the player's other figures; wounding an enemy unit; cancelling an enemy's stat glyph; and two traps that spring when picked up (a wound, and a curse that destroys the figure two of its player's turns later)
- [x] The Glyphs panel lists held glyphs, the stat glyphs in play and the curses counting down; the hex tooltip says where one lies; the online lobby shows how many; the initiative show adds the bonus to the roll
- [x] Glyph changes: the Herald counts for the next initiative roll only, then is spent; the Hawk gives +3 range and goes only on a unit with a Range above 1; Return is renamed Resurrection
- [x] Resurrected units are placed by hand: the player clicks highlighted hexes for each figure, as at deployment, with Auto place, Clear, Cancel and Confirm

### Riverbend (#60)
- [x] A new 2-player map, built from the textured tile mockup: a river bends across open fields below a rocky hill with a snowy top, with a cobbled road and ford, a grassy knoll, a wood, a swamp, a frozen pond and a lava vent on the hill's flank. Scenery: four trees in the wood, a large tree, two boulders, a ruined wall, a small ruined wall on the knoll, a large wall by the pond and a low wall at the ford. Start zones run along the west and east edges and grow to fit the armies

### Facing (#67, changed in #68 and #69)
- [x] Figures face a way in new games (`facing`; older saves have none and play as before). A single-hex figure faces one of eight directions; a multi-hex figure faces along its base. Figures start facing the middle of the battlefield
- [x] After a move a figure faces along its last step; until it attacks, R turns it an eighth (Shift+R the other way), with an outline of its front cone on the ground. Tokens show their facing with a pointer on the cap
- [x] An attack needs its target in the attacker's front cone (180 degrees; at first only ranged attacks, every attack since #69); a melee attack from wholly behind the defender's cone rolls 2 more attack dice (`TUNING.behindBonus`), adding to the higher-ground bonus
- [x] Eye view turns only as far as the figure's front cone, so nothing behind it is ever on screen

### Tokens and glyphs on the table (#68, #69)
- [x] Every attack, melee as well as ranged, needs its target in the attacker's front cone (#69, which also took back #68's turning of melee fighters to face each other)
- [x] Stat glyphs in play lie face up on their unit's card on the table, with simple art drawn in code and their name; the Glyphs panel shows the same art
- [x] Activation tokens stand on the cards on the table: a player sees their own numbers, the others only the backs until a token is revealed
- [x] New games give each player numbered tokens for half the cards their army starts with, rounded up, plus X (`tokenAllowance: "half"`); older saves keep three

### Map gallery, draft filters, test game, moves in pieces (#70)
- [x] A map gallery, from **Preview maps** in the menu's Battlefield choice: every map in 3D with its start zones for each player count, its size, scenery and ground, and **Play on this map**
- [x] The draft's cards filter and sort as the unit gallery's do (search, faction, type, attack, sort), with **Only units I can draft**
- [x] **Test game** in the menu: two players with 500-point armies already drafted and deployed on Twin Fords, all 11 glyphs, new-game rules; play starts at token placement
- [x] A figure's move may be made in pieces, until it attacks: a figure keeps the selection while it has movement left

### The Sunken Hive (#72)
- [x] A seventh faction of eight swamp aliens, for 56 units: Vothrek the Overmind, Ixaru Mirestrider, Gulpmaw and Ulshae, Brood Tender (heroes), and the Hive Spawn, Murk Stalkers, Spore Lobbers and Fen Leapers (squads). Four ranged and four melee; points from the balance model
- [x] 5 new rules: Spawning Pool (a squad that rolls to bring back its fallen when it does not attack, more easily in water), Hive Command (an attack aura for Aliens), Numbing Glare (a d20 that leaves the target without defense dice), Long Strides (wading through water and swamp) and Mire Skin (defense in water and swamp). Swamp never wounds the last two
- [x] A murky olive card theme with an acid green trim and an eye emblem, card art for all eight, and a classic and a detailed model for each, built from one set of poses (`models/units/hive.ts`)
- [x] The roster is now 25 heroes and 31 squads, 28 ranged and 28 melee

### The dice tray (#73)
- [x] An attack's dice are thrown into a felt-lined wooden tray on a wooden table under a lamp, with soft shadows, instead of onto a flat green plane
- [x] The dice tumble by physics, worked out before they are shown: they bounce off the felt, the walls and each other, and come to rest flat, apart and inside the tray, on the faces the rules rolled. The attack dice come from the attacker's end and settle before the defense dice are thrown from the defender's
- [x] The two figures stand on the table at the tray's ends, outside its walls, drawn about twice as large as before; the camera frames the tray and both figures, and the tray grows with the number of dice
- [x] `?dice` in the address opens the show on its own, to roll any two units with any number of dice

### Playtest tweaks (#75)
- [x] **Zone of control** (`zoneOfControl`; older saves leave it out and play as before): a figure gets one free step a turn that keeps it beside an enemy it was already beside; each later such step draws a passing strike from every enemy it stays beside. A move in pieces counts as one
- [x] **Ride Them Down fixed**: the Brass Hussars' path went round the enemy they meant to ride through, because riding through drew that enemy's passing strike and the path finder avoids strikes. Under zone of control an enemy being ridden down makes no passing strikes on the rider that turn, so the safe path goes straight through
- [x] **Swamp** rolls a d20 at the end of a turn (`swampRoll: "d20"`): 1 to 5 is 1 wound, 6 or more nothing (`endTurnRoll` in the terrain data). Older saves keep the attack die
- [x] **Glyph of Resurrection** also works on a squad that has lost some figures: every lost figure returns unwounded; the survivors keep their wounds and the squad keeps its stat glyph
- [x] **Turning before a move**: a figure that has not attacked may turn (R) before it moves, at no cost, and still move and attack after
- [x] **No auto cycle away from an attack**: after a squad figure moves, it keeps the selection while it has something to attack (turning first if it must), as it does while it has movement left
- [x] **Glyph pickup animation**: once the figure lands, the tile lifts off its hex, spinning, and shows its face over the figure (a question mark for another player's glyph), then fades; the new glyph glows in the Glyphs panel
- [x] **Replays removed**: the menu's "Watch a replay", the replay viewer and the game over screen's "Download replay" are gone. Saves and resuming are unchanged

### More playtest tweaks (#76)
- [x] **Glyphs are picked up as a turn ends** (`glyphPickup: "turnEnd"`; older saves pick up as a move ends): a figure must end its unit's turn on the glyph, so stopping on one and moving on leaves it. The pickup animation lasts a second longer (2.4 s) and rises higher; on one device it shows the glyph's face to the player whose turn just ended
- [x] **Strike from behind for melee units only** (`strikeFromBehind: "meleeOnly"`): a unit whose card has a Range above 1 never gets the +2, even from right next to its target
- [x] **Special actions while engaged** (`engagedSpecials`): engagement only limits an engaged figure's normal attack; its blasts, mind control and pulls may still reach any target in their range
- [x] **Dice**: attack dice are a light red and defense dice a light blue, in the tray and the dice panel; the dice bounce more, so a throw takes a little longer to settle (about 4 s on average, from about 3.3 s)
- [x] **Move markers glow**: each hex a figure may move to has a soft glowing ring in a lighter shade of its green or orange, all drawn in one instanced mesh

### Move preview
- [x] Hovering a hex the chosen figure may move to shows a see-through copy of it where the move ends, turned the way the move leaves it, with its front cone in games with facing. Single-hex figures show it too (they still turn freely with R after moving)
- [x] A figure on several hexes may end a move on a hex facing several ways: R (Shift+R the other way round) steps through them while hovering, and the choice holds for other hexes until the move is made. Without a choice it ends the safest way, then facing most nearly the way it travels, so moves no longer end facing the wrong way
- [x] More natural routes: among equally safe and long routes, a big figure turns to face where it goes and walks forward rather than crabbing sideways; it still shuffles back a hex or two rather than spinning round. Only the suggested path changes, so saves replay as before

### The ledger play screen
The owner chose the "ledger" from three tabletop mockups (a ledger, a tray along the bottom, and a player mat).
- [x] The left column's panels are parchment sheets pinned to the table, with brass buttons, in the cards' typefaces
- [x] The turn sheet opens with a ribbon in the acting player's colour and the unit's faction emblem, then short pills for the chosen figure (can move, targets, engaged, pinned) and one line saying what to do now, which changes with what the figure can do and with the hovered move (its cost, and a warning when it is risky). The long help paragraph and its list of keys are gone; the keys are under the Keys tab. A squad still lists its figures; a lone figure does not
- [x] Deployment and Resurrection use the same sheet and ribbon
- [x] The log, glyphs and keys share one drawer with a tab each; the open tab is remembered, a click on it folds the drawer, the Glyphs tab counts the glyphs the viewer holds and glows when one is picked up
- [x] The round track is a wooden strip, with each player's revealed tokens in their colour; Display, Save and Quit are round wooden buttons in the corner, and the card's hide button is a leather tab

### More varied abilities
The owner approved a list of 25 changes, made after the kinds of ability in classic hex-miniature games but with our own names and rules text. Each swaps a plain dice bonus or a much-repeated ability.
- [x] More attacks: Blood Surge (Ruinmaw Raiders), Second Arrow (Lady Suzume), Twin Cannons (Sentinel K-7)
- [x] Special actions aimed at a figure: Life Tap (Morvane), Constrict (Marrowcoil), Circle Cut (Lady Asagiri)
- [x] Powers, through the new `power` command: Hurl (Ashfang Oni), Quake Stomp (Siege Walker Atlas), Fire Breath (Cinderjaw), Bonecall (Grubnak), Call to Arms (Captain Vance, a squad takes a turn after hers)
- [x] Movement: Blink (Orrin Vael), Treewalk (Sylvanne), Phase Walk (Proxima), Mag-Lock Boots (Nexus Breachers), Wings of Refuge (Solenne carries a friend)
- [x] Reactions and defence: Grave Dread (Marrowcoil), Mist Form (Kenzo), Shieldbearers (Gatewarden Pikemen), Second Wind (Sister Maren, once a game), Lurk (Murk Stalkers, who keep their swamp immunity), Harry (Duskfang Prowlers)
- [x] Reach: Piercing Bolts now fly on into the next figure (Covenant Crossbowmen), Spotter's Call (Sunbound Archers), Caustic Spores poison (Spore Lobbers)
- [x] Plain dice-bonus slots down from 34 to 18; no ability (Flying aside) is on more than two units, and a content test keeps it so
- [x] Point costs set again from the balance model (Solenne, Orrin and Morvane cheaper; Captain Vance, K-7, the Pikemen, Marrowcoil, Lady Asagiri, Sister Maren, the Ruinmaw Raiders and the Murk Stalkers dearer)
- [x] Games saved before this change may not load: the owner accepted that

### Better graphics
The owner chose two qualities, Low and High (the default, every effect on), no visual effects for special abilities for now, and a review after each part.
- [x] Part 1: **Graphics** under Display (High or Low; browser tests draw at Low). High lights the board with a warm key light casting soft shadows from figures, scenery and stacked tiles onto the board and the table, a cool fill and a softer sky light; Low keeps the plain light. A `graphics` browser test checks High, run only when graphics code changes
- [x] Part 2: effects and reactions in play, at High and not under reduced motion: sparks as wounds land (a blue glint off a blow that does no harm), dust where figures land (the ground's colour; splashes in water and swamp, embers on lava), a burst of dust and chips as a destroyed figure leaves, a sparkle on a heal or a return from the dead; the attacker's lunge (or kick as it shoots), the wounded figure's recoil, and a destroyed figure toppling instead of shaking. They fit the existing timings, so a fight takes no longer. Poison bubbles were left out with the other visuals for special abilities
- [x] Part 3: sharper terrain at High: 1024-pixel tile textures (the strokes drawn at full size, so painting takes no longer), relief as normal maps that catch the key light, rippling water and slowly flowing, glowing lava. **Moving water and lava** under Display switches the movement off, and it stays still under reduced motion. Switching from High to Low mid-game no longer darkens the board
- [x] Part 4: more detailed figures, in pieces; the owner chose to keep Low's figures as they are, an edge light in the player's colour, and a review after each piece
  - [x] Groundwork: the triangle budget per figure doubles to 3,000; parts may be high-only (`high`), which Low leaves out; at High figures are shaded smooth across gentle bends, bases are rounder, each faction's bases carry a little ground (`ground.ts`), and every figure has a soft edge light in its player's colour (**Outline glow in player colours** under Display switches it off)
  - [x] Verdant Court and Dawnhold Covenant: high-only detail on all 16 units (plumes, gold trim and rivets, joint guards, shield rims and studs, a dagger, a stirrup and a vamplate, spectacles, a sun pendant, bracers and fletched arrows; scales, embers and smoke, whiskers and claws, leaf hems and clasps, cracked bark, vines, mushrooms and flowers, shell ridges, antennae and crown jewels). Each now takes about 1,200 to 2,050 triangles at High with its ground, and as many as before at Low. The classic look (B) keeps its plain models at any quality, and the model page and unit gallery show High's detail
  - [x] Iron Concord and House Kagero: high-only detail on all 16 units (a gorget, sword belt and spurs; ramrods, slings, crossbelt plates and canteens; a flaming grenade on the mitre and a match case; hussar braid, busby bags, sabretaches, saddle-cloth edging and stirrups; morion and breastplate rivets, tassets and pike tassels; shako cords and a powder horn; goggles and fuse sparks; a lantern frame and apron trim; a lacquered face mask and helmet rivets; back banners with the house's crest; a coiled match and smoke; a slung straw hat and a gourd; a lantern frame and hat weave; throwing stars and wrapped forearms; a sacred rope with paper streamers; hairpins and a fuller quiver). Each now takes about 1,150 to 2,080 triangles at High with its ground
  - [x] Nexus Collective, Ashen Host and Sunken Hive: high-only detail on all 24 units (panel lines, bolts, antenna lights, scopes and charge cells; rivets, pistons, searchlights and a dish on the Atlas; cooling fins and a muzzle brake on the Sentinel; rotor blades on the drones; flame cores and harness straps; glowing bands and trailing cables; glowing blade edges and chest pistons; tarnished rivets, rags and wisps of green fire; crown jewels, runes and a tattered cloak; bone charms; green fire between Marrowcoil's ribs and barbs on its tail; exposed ribs and finger-bone necklaces; feathers, tooth necklaces and drum studs; shoulder spikes and iron bands; skull charms and glowing hem runes; glowing spots, veins, warts, slime, spores, tendrils, membranes, throat sacs and webbed toes). Each now takes about 560 to 1,900 triangles at High with its ground. Every faction now has its detail

### Hit zones (done, #90, #94)
The owner chose boxes made from each unit's model, a fifth of the body to be seen, other figures blocking with their whole shapes (body and gear), and the eye point kept at the top of the token.
- [x] Each unit's detailed model (without High's details or its base) becomes a box round each part, one set per pose: body parts can be hit, gear and flight stands only block (`models/hitShape.ts`). The boxes are rule data (`hitShapes.json` in `@aoh/content`); a client test makes them again and fails when a model changes without them
- [x] New games set `hitZones: "models"`: the attacker must see at least 20% of the target's body (`sightShare` in the tuning), counted along lines to points spread through it, past terrain, scenery, every other figure's boxes and the target's own gear (`game/sight.ts`, `shareInSight` in `los.ts`). Aiming at a hex sees past the figures' boxes too. Older saves keep the token and its hit band
- [x] The token view (T) draws the boxes in new games, body in the player's colour and gear grey, and hovering an enemy says how much of its body the chosen figure sees
- [x] The unit card's hit zone picture matches: each drawing's whole body is red and only what the model counts as gear is grey (weapons, shields, staffs and a few small pieces such as some plumes), marked part by part with `held()`; it no longer shows the old hit band

### Balance pass (done for now, #92)
The owner compared the roster's stats with the first set of a classic hex-tactics game (its 16 cards and its whole line of 473), only as a yardstick. Our defense die blocks on 3 faces in 6 where its die blocks on 2, so one of our Defense dice is worth about 1.5 of its. Our heroes took about 11 average attacks (3 dice) to destroy against its 7; our squads were close to its. Our roster also has far more units at Range 3 and 4, which the owner chose to keep.
- [x] Squads have 2 Life, except the most fragile, which keep 1 (Kagero Teppo Gunners, Swarmling Drones, Ghoul Pack, Briar Sprites); the squads that already had 2 or 3 keep them. The content test now asks for most squads to have 2 or more
- [x] Heroes with 5 or more Life lose 1 (15 heroes); heroes with 4 keep it, so support heroes do not fall below a tough squad figure. A hero now takes about 8.5 average attacks to destroy, and a squad figure about 2.8
- [x] Four more units reach Range 7 (Covenant Crossbowmen, Kagero Teppo Gunners, Bonebow Archers and Siege Walker Atlas): 8 of the 56 now shoot 7 or more
- [x] Each changed unit's cost is scaled by how much its modelled value changed, rounded to 5, so earlier tuning stays: squads going to 2 Life cost about 40% more, the trimmed heroes about 10% less. Every unit is within 0.94 to 1.05 of the model. The points budgets are unchanged, so armies field fewer, tougher squads
- [x] The random-game test now skips powers when it picks a special action (they use the `power` command) and sends Blink moves as Blink
- [x] The owner closed the balance pass here for now. The balance model's ability multipliers were reviewed after the move to 2 Life squads and left as they are: the changes would have moved a few units by 5 to 15 points
- [ ] Later, if playtests call for it: tune single units faction by faction (Life, Move, Range, Attack, Defense, then cost), the glyph numbers (`TUNING.glyphs`) and the newer rule numbers (the swamp d20, the strike from behind, the share of a body an attack must see)

### Shattered Crown (done, #95)
The owner asked for a map close to hexagonal, for 4 to 6 players, not symmetric, with terrain zones that encourage different tactics, plenty of height (6 and more), bridges, sheer cliffs and overhangs.
- [x] 822 hexes in a rough hexagon of radius 16, its edge nudged in and out so no two sides match. A start zone of 16 hexes near each of the six edges, placed so any two are at least 10 hexes apart (two turns of manoeuvre before ranged units reach a zone) and the two-player zones 28 apart; layouts for 2 to 6 players
- [x] Six regions round a central plateau: the Crown (rock at 6, sheer sides, two ramps, an overhanging rim and cover walls on top); Ember Reach (an ash basin with lava runs, basalt spires and a stone arch); the Sunken Fen (water, swamp, forest islands and a raised road); the Thornwood (forested hills); Frostfang (a snow mountain to 10 with a sheer north face, an overhanging snow ledge, and an ice tunnel through it); the Kingsroad (open grass, low hills, a rocky outcrop, a pond, a road and a ruined keep); and the Gorge (a plateau at 6 with tall rock spires, split by a river gorge under a high bridge)
- [x] About 40 small mounds of 1 to 3 hexes, 1 or 2 levels high, scattered over the low ground, with trees, ruined walls and a few boulders through every region
- [x] Three bridges (Crown to Frostfang, over the gorge, and the arch), all held at both ends; every start zone and the summits can be reached on foot climbing 2 levels at a time
- [x] Laid out in code like Riverbend, checked with `buildBoard`, with a menu picture (`.m-shattered-crown`). Solid stacks are merged into 2, 3, 4 and 7-hex pieces, so the file stays near the size of the other large maps
- [x] The Banner Hall menu style's map icons were made a little smaller so eight maps fit its one column; the map picker (#96) replaced that list

### Map picker (done, #96)
The owner asked for a better way to list maps as more are added: eight maps had filled the menu's two-column grid, and Banner Hall's one column had no room left.
- [x] The Battlefield choice is one button showing the chosen map, its picture and its players, that opens a list of every map on the menu's stage: premade maps first, then **My maps**, which replaces the separate "My maps" box. Each row has the map's picture, name, players and the start of its description
- [x] Styled by each menu style; it opens under the button, or above it when there is more room, and never past the stage
- [x] In hot-seat setup, maps that cannot host the number of players chosen are faded and say "not 6" (for example), but can still be chosen
- [x] Keyboard and screen readers: the select-only combobox pattern (arrows, Home, End, Page Up and Down, Enter, Space, Escape, type to jump)
- [x] `menu` opens the list in every style and size and checks it stays inside the stage, dims maps for six players, closes on Escape and chooses from the keyboard; `gallery` and `editor` read the chosen map from the picker

### Initiative in the dice tray (done, #98)
The owner asked for the initiative d20 to be thrown by physics like the attack dice, for a bigger tray, bouncier dice that take longer to settle, and attack dice thrown in from the left and defense dice from the right.
- [x] The initiative show throws each player's d20 into the dice tray (`throwD20s` in `scene/diceRoll.ts`), from the left and the right in turn by seat. Each d20 is in its player's colour, with a darker rim round each face and dark or light numbers, whichever reads better (`d20MaterialFor` in `scene/dice3d.tsx`). Once it rests, its drawing is turned by one of the d20's own symmetries (`d20RemapFor`) so the rolled number is on top, the way round that reads most nearly upright
- [x] One throw is in the tray at a time: a die rolled while others still tumble waits for them, then is thrown in among the dice already lying there. Tied dice are thrown again together. Skip throws every die once more, shown already landed. Online, every die is still thrown at once, from a seed made from the rolls, so everyone sees the same throw
- [x] The tray is about a fifth bigger. Dice bounce more off the felt, the walls and each other, and roll for longer: an attack's throw takes about a third longer to settle
- [x] Attack dice come in over the left wall (the attacker's end) and defense dice over the right, high enough to clear it; `dice.test.ts` checks that every die clears its wall and moves inwards
- [x] Landed dice are no longer held rigid: a die that hits one wakes it, so the defense dice push and spin the attack dice, and dice of one throw knock each other. A d20 thrown in among the d20s lying from an earlier initiative throw knocks them about too. A landed die must keep the face it first showed, so a throw where a knock turns one over is simulated again with the next seed; for cubes that happens in about 1 big throw in 100. d20s roll more easily: after four seeds, the dice that turned over are pinned (nothing moves them once landed) and the throw is simulated again until none turns over. With 3 d20s lying and 3 thrown in, about 1 die in 50 ends up pinned
- [x] `?dice` can also roll initiative for 2 to 6 players

### Castles (done, #100)
The owner asked for three scenery pieces, inspired by a plastic castle set: castle walls of height 10 that put a post on every fourth hex they are strung together, a two-hex castle gate with Defense 2 and 10 Life that anyone may attack and that opens from one side only, and ladders that can be attached to stacked terrain or castle walls, halve the cost of climbing and let a figure stop on them. Their rules are in [RULES.md](RULES.md), Castles.
- [x] Castle walls, one hex each and 10 levels tall: solid to their top, which is ground (the battlements) that figures walk on; being up there gives only the usual higher-ground bonus. Walls side by side join; posts stand at ends, bends and forks and every fourth hex of a straight stretch (`scene/castleLayout.ts`), and only look different
- [x] The castle gate, two hexes: a 9-level passage under its battlements, closed by a door that lets figures of any size that fit the passage out from the inside but none in, and never lets a figure stop in it. Any figure may attack it (the `attackGate` command): its normal Attack against 2 defense dice. Blasts, Fire Breath and Quake Stomp that catch its door hurt it too. At 10 wounds it breaks, and its hexes become an open gateway (`GameState.gates`; `withGates`)
- [x] Ladders, fixed upright to the first face they can reach in the editor: a rung every 2 levels at 1 move each, half the cost of climbing, no Height limit and no falls on the way down; a figure may end its move on a rung, but cannot attack or use its abilities while there
- [x] Drawn in both looks (`scene/CastleMesh.tsx`): curtain walls and towers with merlons on their open edges, an arch and a studded door that faces out (gone once broken), and wooden ladders. In play, battlements and rungs take clicks as move markers, and a gate in reach shows red markers that attack it
- [x] Tests: the rules (`packages/rules/test/castle.test.ts`: walls, ladders and holding on, gates one way for figures of every size, broken, attacked and caught in area attacks, sight) and the look (`apps/client/test/castle.test.ts`: posts and battlements)
- No premade map used them at first (Stonecrag Keep, #104, was the first); they are in the editor's Scenery list. Older saves are unchanged: none has castle scenery, and the new state field and command are only used when a map has a gate

### The Mesa, bigger and taller (done, #101)
The owner asked for The Mesa about 25% larger with the same shape, and a taller mesa that still fills the middle, with a few steep ramps most figures can climb slowly and only a few hexes of flat ground round its sides.
- [x] 27 by 18 hexes (486, was 384), the same 3 to 2 shape, and still point symmetric, so opposite seats see the same map. The six start zones stay 16 hexes each, in the same places
- [x] The plateau covers 162 hexes in the middle (rows 4 to 13 of 18): a rim at 9 levels, a top at 10 and a raised crown at 11, with ruined walls on top. The flat sand between it and the edge is 4 or 5 hexes wide, with a few lava fissures and boulders
- [x] Four ramps, two hexes wide, cut into the north, south, east and west cliffs: 3, 5 and 7 levels, then the rim at 9. Every figure (Height 3 and up) can climb them 2 levels a hex without falling on the way down; the cliffs themselves are 8 levels, so only the tallest figures climb them directly. Figures on a 2x2 base cannot fit on a ramp
- [x] Generated from a height map, with each level split into 3, 2 and 1-hex rows; checked with `buildBoard`, and a content test walks from every start zone to the crown 2 levels at a time. Older saves keep their own copy of the map, so they replay as before

### Ice slips (done, #102)
The owner asked for a d20 for each ice hex crossed, where 10 or less makes the figure slip and end its turn on that hex, with no more movement, attacks or special attacks.
- [x] A new rule option, `iceSlip: "stop"`, in `NEW_GAME_RULES` and the protocol's `setupSchema`. The terrain's `slip.stopOnOrBelow` (10) is the roll; older saves leave the option out and keep the slide on 1 to 5, so they replay as before
- [x] A slipped figure goes in `ActiveTurn.slipped`: it cannot move again, turn, attack, blast, swap, use a power or attack a gate that turn. Its passive abilities still work, and the rest of its unit may still act. Multi-hex figures still never slip
- [x] The hex tooltip describes ice as the game in play has it

### Fuller trees (done, #103)
The owner found that trees hardly blocked line of sight (a figure ringed by six trees could still be shot from 76 of the 162 hexes 2 to 7 away), compared tree shapes on a 3D preview page, and chose these.
- [x] Small trees: today's model, 9 levels, with the leaves and trunk widened so the lowest tier reaches 1.2 from the trunk (2.4 across), overlapping the neighbouring trees. Large trees: 14 levels (were 12), the leaves and trunk widened so the lowest tier fills the 2 by 2 block across its narrow width (1.73 from the trunk). Both looks, every map and every game, old saves included
- [x] A new rule option, `treeShapes: "canopy"`: line of sight sees each tree as a trunk cylinder and a cone of leaves (`canopy` in the scenery data), matching the drawing. A figure ringed by six trees can no longer be seen from any hex 2 to 7 away. Older saves leave the option out and keep the old columns, with large trees at 12 levels (`oldHeight`), so they replay as before
- [x] A large tree must now fit under 14 levels of headroom; no premade map is affected

### Stonecrag Keep (done, #104)
The owner asked for a map tuned for 4 players with a castle built into a mountain along one edge, sketched as four corner start zones with the castle in the middle of the top edge: one gate, about 10 hexes inside, a way in from behind over a steep mountain, and start zones at least 12 hexes apart. The owner chose the way in over the battlements, steps of 3 to 4 levels, a board of about 32 by 20, and ladders, a road, cover and a stream. After a first look, the owner asked for more rows to make the board squarer and space out the zones, and for random small pieces at levels 2 and 3 to roll the field.
- [x] 32 by 26 hexes (832). Four flat start zones of 20 hexes in the corners, every pair at least 19 hexes apart; 2 players use opposite corners, 3 players all but the south-west. Not symmetric: the castle is nearer the two north zones, and the stream lies between it and the two south zones
- [x] The keep: a ring of 12 castle walls and the gate round a 10-hex sand courtyard, the gate in the middle of the south wall. Two ladders inside run up the back wall, two up the front wall, and two outside up the front wall beside the gate
- [x] The mountain: a summit at 11 levels runs along the north edge behind the keep, level with the battlements, so figures step onto the back wall and climb down the inside ladders (or drop). Its flanks fall in terraces of 7 and 4 levels to the field, so every climb is 3 or 4 levels (4 or 5 move); a ledge at 10 on each flank gives Height 3 figures their way up. Snowy peaks of 14 levels stand at each end
- [x] A stream crosses the whole field in front of the keep, two hexes wide in places, with sand fords at the west and east and a road ford where the road runs from the south edge to the gate. Woods, boulders, low walls and ruins give cover on both sides of it
- [x] Rolling hills: 76 pieces of 1 to 4 hexes, placed at random from a fixed seed, raise the field to levels 2 and 3 (19 of them at level 3), mostly in clusters with a few lone rises. The start zones, stream, road, the ground in front of the keep, the foot of the mountain and the ground under scenery bigger than one hex stay flat, so the mountain's steps stay 3 or 4 levels
- [x] Laid out in code and checked with `buildBoard`; a content test checks the zones' spacing, the single south-facing gate, the walled 10-hex courtyard, the climb from every zone onto the battlements for a Height 3 figure, that every climb onto or up the mountain is at least 3 levels except at the ledges, and the hills

### How to play (done, #105)
The owner asked for a basic rules and tutorial page, covering how to read the unit cards, setting up (the draft and placing units), what happens before each turn, the turn itself and combat, opened from its own main menu choice and from a small round "?" button in the bottom right corner.
- [x] `ui/RulesGuide.tsx`: a dialog of ten sections (Quick start, Unit cards, Setting up, Each round, Your turn, Moving, Combat, The battlefield, Winning, Controls) with Back and Next, in plain words from RULES.md. Its numbers and glyph list come from the content data and its key list from the play screen's, so they stay true when rules are tuned
- [x] Unit cards: a real card (Captain Marisol Vance) with nine numbered marks, each explained beside it; Combat has a worked roll drawn with the game's own dice
- [x] A **How to play** choice on the main menu in all four styles (Banner Hall's banners are a little narrower to fit eight; Hex Command adds a hex beside Saved games), and a round "?" in the bottom right corner of the menu, the online lobby and the draft, and at the end of the play screen's round buttons. The menu's version line moved left to make room
- [x] Keys pressed while the guide is open stay in it, so nothing happens on the board; Escape closes it
- [x] Tests: `menu` (the choice in every style, the "?" covering nothing, the guide's sections, Escape and reopening, and a phone) and `full-game` (the "?" stays on screen and its keys do not reach the board)

### Battle scoring and point goals (done, #107)
The owner asked for a points win condition: every player starts at 0, earns points for enemy figures destroyed and loses points for figures lost (a squad's card value shared among its figures), to encourage fighting in games of 3 or more players without making losses free. The owner chose a loss weight of 0.8, that any revival undoes the points gained and lost, a point goal with percentages worked out here, and to keep the round limit and "until one army is left" (the default).
- [x] `scoring: "battle"` in `NEW_GAME_RULES`: a fallen figure costs its owner 0.8 of its worth and wins its worth for the players who brought it down, shared by the wounds each dealt (only wounds up to its Life count; Life left when destroyed outright goes to whoever did it). Wounds from no one or the figure's own side win nothing, which removes the reward for only landing the last hit
- [x] Every wound and destruction names who dealt it (`woundFigure`, `destroyFigure`, `forcedMove` take `by`): attacks, special actions and powers, passing strikes, falls and lava after a shove, pull or throw, Answering Blade, Volatile Core, Trample, poison and the Glyph of Blight. The score is worked out from the figures as they stand (`battleTally`), so a revival (`reviveFigure`) undoes it; a full heal (`figureHealed`) clears earlier wounds; a figure taken by mind control counts as taken from its first owner
- [x] End conditions: the round limit and a new point goal (25%, 50% or 75% of the average army's points, in the tuning; checked as each turn ends), or neither, playing on until one army is left. The best score wins however the game ends; a player knocked out keeps their score and can win, one who conceded cannot
- [x] Setup: a Point goal row under the Round limit in all four menu styles (in Banner Hall the round limit, point goal and glyphs share a row); the lobby names the goal; the round bar shows each player's score and the goal; the game-over panel lists points won, lost and the score. How to play's Winning section explains it
- [x] Older saves leave `scoring` out and keep scoring the points left on the board, so they replay exactly
- [x] Tests: `battle-score.test.ts` (shares, overkill, no one's wounds, outright kills, revival, healing, passing strikes, mind control, the point goal, the round limit, elimination and concession), battle-scored random games in the simulations (points won never exceed the worth of the fallen, and losses always cost 0.8 of it), the server's point goal, and `menu` (the round limit and point goal on every style, None by default, and the new row fitting)

### Undo, turn timer and the log (done, #110)
The owner asked, from ideas raised in discussion, for three things in one pull request: the log's improvements (clicking a line to see where it happened, round headings, lines in their player's colour and a filter, keeping it to 80 lines) and a log the player can resize by dragging its corner; three undos per player a game, usable at any time during a turn, for moves only and not attacks, hot-seat and online; and a turn timer chosen at setup (off, 5, 10 or 15 minutes), hot-seat and online, with no chat. The same pull request moved these out of the roadmap and reworded its battle log idea as log improvements, since the game already had a log.
- [x] Undo: `undos: 3` in `NEW_GAME_RULES`, kept in each game's setup so a later change never alters an older game's replay. A new `undoMove` command takes back the latest move of the turn, putting the whole game back as it was before it (`ActiveTurn.undo`); used again, the move before. A move that rolled dice or did anything but move figures cannot be undone, nor can a move before an attack, a power or a used glyph. Views send only the count (`undoable`), never the stored game. Moves are taken back newest first rather than any figure's at will, so a later move that depended on an earlier one can never be left standing where it could not have gone
- [x] The play screen's Undo (n) button and the U key; the log says who took back which move and how many undos are left
- [x] Turn timer: `turnTimer` in the setup (minutes); the setup screen's Turn timer row in all four menu styles, and the lobby names it. A turn whose time runs out ends with `endTurn` and `timedOut`, which the log reports. Hot-seat the screen keeps the time; online the server does (`RoomManager.tick`, each second) and tells every screen how long the turn has left. An undo does not restart the time; a loaded game starts the turn's time again
- [x] The log: a heading for each round, a bar in the player's colour on each line, a button on each line with a place that glides the camera there (keeping the angle and zoom), and a filter (All, Attacks, Moves). The drawer's top right corner has a grip to drag it wider and taller (arrow keys too; a double click puts it back), remembered between games
- [x] Older saves leave `undos` and `turnTimer` out: no undos and no timer, so they replay exactly
- [x] Tests: `undo-timer.test.ts` (undoing, newest first, the count, what cannot be undone, the turn's end, views, replays, timed-out turns), the server's `clock.test.ts` (the time sent, the turn ended when it runs out and saved, an undo keeping the time, players unable to end a turn for its time), the client's `log.test.ts`, and `full-game` (the timer, Undo, the log's click, filter and grip) and `menu` (the Turn timer row on every style, Off by default)

### Random battlefields (done, #111)
The owner asked for an in-game random map generator with player-chosen options: map size (small, medium, large), terrain variety (flat, moderate, mountainous) and cover (low, medium, high, setting how many scenery pieces are placed). Asked to choose, the owner put it in both the setup screen and the map editor, left the mix of terrain types to the generator, chose natural-looking maps checked for fairness over symmetric ones, fixed sizes (Small not offered for 5 or 6 players), rivers with fords and bridges and roads as features (castles left for later), and online play too.
- [x] `generateMap` in `packages/content/src/generate.ts`: pure and seeded, so a map number always makes the same battlefield. Sizes of 308, 494 and 800 hexes; start zones of 18 flat hexes at the corners and the middles of the short sides, about as far from the middle as each other; hills (and ridges for mountains) kept gentle near the zones; an optional river with sandy fords; roads from each zone to the middle, with bridges two levels over the water where they cross it; ponds, ice, swamp or lava by the terrain mix; scenery in copses, groups of rocks and ruins and low walls, at about one piece per 45, 20 or 10 hexes; pieces merged into big shapes to keep the map small
- [x] Every map is checked before it is kept: no problems for `buildBoard`, every zone can walk to the middle and back with no climb over 3 (passes are cut where needed), the slowest zone's walk is at most about a third longer than the quickest's, no scenery cuts a zone off, and two players start at least 12 hexes apart; otherwise the next map from the same number is made. Every choice makes a map in well under a second
- [x] Setup screen: Random battlefield first in the map picker, with Size, Ground and Cover rows, Preview (in the map gallery), Edit (a copy in the map editor) and New map. Hot-seat it is made for the players chosen; online for as many as the size hosts, and the map travels with the room. The choices and map number are remembered
- [x] Map editor: a Generate tool with the same choices and a player count; Undo brings the previous map back
- [x] Menus: the choices fit all four styles at every window size; Banner Hall's online layout gives the battlefield more room
- [x] Tests: `generate.test.ts` (every choice, determinism, zones, room for an army, cover, relief, bridges), `menu` (the choices in every style, hot-seat with six players and online) and `editor` (the Generate tool and Undo)

### Battle effects (done, #112)
The owner asked for more battle effects at High quality, toned down to keep the feel of a tabletop game (not frequent or pronounced, and never a large part of the game's time), with a switch to turn them off. A demo page of every effect came first; on it the owner asked for slower, bigger shots, more smoke and flash from a gun, more dust from a hard landing, lobbed shots not hidden by the bases and spells in their faction's colour, and chose to have the shot follow the intro's red arc once it has drawn, with a neutral puff where it lands and the result left to the dice. Footprints in snow, flares on ice and lava, camera shake and slash streaks were dropped.
- [x] Shots (`scene/shots.ts`, pure, and `scene/ShotFx.tsx`): every ranged card has a look (arrow, bolt, gun with a muzzle flash, smoke and a streak, a lobbed grenade, spore or shell, a spell orb in the faction's colour with a trail, an energy beam or thrown blades). From 0.9 s into the two-second intro the red arc fades to faint and the shot follows it, ending in a small puff; Arc Lightning has a jagged bolt, Ember Spit a lobbed ember, and Mortar Barrage the card's own lob with a blast
- [x] Specials: Fire Breath rolls flames along the row; Quake Stomp sends a ring of dust round the attacker; blasts flash and throw a ring and debris
- [x] A destroyed figure topples, raises a little dust and sinks out of sight into the ground instead of bursting; the wound numbers wait for it
- [x] A struck gate throws splinters (a glint if it takes no wound); a broken gate throws planks and dust. A fall that rolled dice lands with bigger dust and rocks. Poison puffs green when it takes hold and each time it bites; a figure taken by mind control puffs in its new owner's colour
- [x] The bow or sword icon over a fight floats above the shot's path, so it never hides the shot
- [x] **Battle effects** under Display (`battleEffects` in `settings.ts`, on by default, High only) turns all of them off, with the sparks, dust and reactions that came before; Low and reduced motion have none, as before
- [x] Everything fits the existing timings, so a fight takes no longer; nothing changes the rules or a replay
- [x] Tests: `shots.test.ts` (every ranged card has a look, every faction a spell colour, the effect of each ability, paths from the attacker to the target, every effect done within the intro), `effects.test.ts` (the new bursts, the topple then sink) and `graphics` (with Battle effects off, a move kicks up no burst)

### After-game summary (done, #113)
The owner asked for a summary after the game: each player's score through the game, the wounds and points each unit dealt, the most valuable unit, and the luckiest and unluckiest rolls. A mock-up page with a real game's numbers came first; on it the owner chose a point per turn on the chart, award cards, and "toughest" as the unit that survived the most attacks.
- [x] The rules add every player's score to each `turnEnded` event (`scoresNow`), so the summary can chart the game from its events alone. Events are not saved, so older saves get it as they replay; nothing about a game or its replay changes
- [x] `summary.ts` (pure) works the summary out from the finished game and its event log: the score at the start, after every turn and as the game ended; each unit's wounds dealt and taken, figures destroyed, points won (its share of each fallen enemy's worth by the wounds its attacks dealt), attacks survived and fate (mind control followed through `figureControlled`); the awards; each player's skulls and shields against the average; and the facts (rounds, turns, attacks and passing strikes, figures lost, glyphs taken, undos used)
- [x] `ui/BattleSummary.tsx`, opened by **Battle summary** on the game over panel: a ribbon in the winner's colour with Back and New game, the scores, five award cards with brass seals (the luckiest and unluckiest rolls with exact odds, as every die is a 50/50), the chart (round bands, a dot for each figure lost, a tip on hover with the turn, both scores and what fell, and the point goal as a dashed line), dice luck meters, game facts, and a unit table sorted by any column and filtered by player. Escape or Back returns to the panel. Older games chart the points left and pick the most valuable unit by wounds
- [x] How to play's Winning section mentions it
- [x] Tests: `summary.test.ts` (odds, the chart's points, unit records, awards, luck, facts, older games, mind control), the score on `turnEnded` in `battle-score.test.ts`, `full-game` (the summary's lines, points, awards, rows, tip, sorting and Escape) and `online` (the summary from the server's events)

### Menu styles (done, #114)
The owner liked that the four menu backgrounds are distinct, so chose to keep the live board for War Table only rather than moving it behind every style, and asked for the other three to be made more beautiful: Atlas to keep its plain parchment look with more realistic parchment and a more realistic wax seal; Banner Hall to have better banners, their movement and the torches; Hex Command to show real hexes from the game behind it, to drop its How to play hex so it keeps seven, to give its small buttons high relief and to have more interesting animations.
- [x] Atlas: a book bound in tooled leather; the pages have paper fibre, mottling, foxing and streaks (SVG noise images), darken into the fold and towards their worn edges, and show the edges of the pages beneath; a silk ribbon marker lies in the fold and hangs out below. The main button is a wax seal: uneven wax with a gloss, a disc pressed into it with a ring of beads, ribbon tails, and the words raised on it; it turns as it is pointed at and presses in when clicked
- [x] Banner Hall: a dressed stone wall; each banner has folds that ripple, a fine weave, gold embroidery, a sleeve on a bronze pole with knobs at its ends, and a tassel at each point. The banners sway in a breeze, each in its own time, and billow (with their tassels swinging) when pointed at. Each torch is an iron sconce holding a bound stick, with three tongues of flame flickering at different speeds, rising embers and a flickering pool of light on the wall
- [x] Hex Command: a field of the game's own tiles (`HexTiles.tsx`: lakes with sandy shores, grass, woods, rock, snow, swamp and a little lava, from the board's tile art, painted once and drifting slowly behind a dark veil). Seven hexes in a flower, without How to play (the "?" in the corner opens it, as in every style). The hexes settle in one by one, a glint crosses each now and then, the one pointed at lifts and tilts towards the pointer with a light that follows it, a click presses it in, and the chosen one's gold rim turns and glows. The small buttons, the style picker and the main button stand in high relief and press down when chosen or clicked; the text boxes are sunk in
- [x] The idle animations stop at Low graphics quality and under reduced motion; the one-column menu for narrow windows shows none of the new backdrops
- [x] Tests: `menu` (Hex Command has no How to play hex; every style still fits at three window sizes, online, with six players and with a random battlefield)

### Regenerate in the map preview (done, #115)
The owner asked for a Regenerate button on the random battlefield that makes a new map with the same choices. The setup screen already had one (New map), but the setup screen does not show the map, so pressing it looked like nothing happened, and the map preview had no way to make another. Asked, the owner chose to add Regenerate to the preview only, keeping the setup screen as it is.
- [x] The map gallery's panel shows **Regenerate** while the random battlefield is shown: it makes another with the same size, ground and cover, for as many players as the first, in its place (`regenerateRandomMap` in `randomMap.ts`, a new seed kept as the choice). Play on this map takes it back to the menu, and Back keeps it too
- [x] Tests: `gallery` (the random battlefield regenerated in place, one random battlefield listed, no Regenerate on a premade map, chosen for play and kept by the menu)

### Random battlefield variety (done, #116)
The owner found the random battlefields lacking variety: they seemed to favour sand for the base and rock for height. Fifteen maps (five of each size, moderate ground and cover) and a sample of a hundred showed why: each map was one ground over about 75% of it; sunburnt and highland maps turned every hill to rock from 3 levels; frozen hills showed rock on every side; half the ground by the water was sand; and moderate hills rarely passed 4 or 5 levels (one map in a hundred reached 6). The owner asked for all five fixes proposed.
- [x] Mixed ground: each climate has other grounds in patches across the land, placed where a smooth noise field is highest (`field`, `highest` in `generate.ts`): dry sand in green and highland lands, grass on the low ground of frozen ones, scrub and oases in the desert. The main ground now covers about two thirds
- [x] Rock as outcrops: a share of the open ground for each climate (most for highland, least for marsh), leaning to high and steep ground but scattered; bare rock and snow caps by height now belong to the ground chosen (moderate: snow on the highest peaks, at 6, bare rock in the desert; mountainous: rock from 8, snow from 10), not the climate
- [x] Hillsides: the three layers under a hex's top are its own ground (snow under snow, grass under grass and forest), with rock only deeper and under rock and lava
- [x] Shores: 18% of the ground by the water turns to sand instead of half, and none in the snow
- [x] Taller moderate hills: 79% of moderate maps reach 5 or 6 levels (28% reach 6), against 39% and 1%; every map is still made in under a tenth of a second, and the start zones, fairness and reach checks are unchanged
- [x] A map number now makes a different battlefield than before; saved games keep their maps, so none changes
- [x] Tests: `generate.test.ts` (moderate hills reach 5 or 6 on most maps; no ground covers 80% of a map and a second covers at least 4%; rock under 20%; the three layers under every top are not rock unless the top is rock or lava); all three fail on the old generator

### The roadmap closed (done, #117)
Docs only. The owner put splitting `PlayScreen.tsx` into hooks on hold (worth doing before the next large play screen feature), kept the computer opponent and the interactive tutorial on hold, and closed everything else on the roadmap: more premade maps, further content drops, team play, scenarios with objectives and the originality review of a few abilities. PLAN's Next section now plans nothing.

### The tavern (done, #118)
The owner found the gaming table and the room round it plain and empty, and asked for suggestions. A 3D mock-up page of the Tavern oak table came first. On it the owner asked for the table to scale with the board and always be a rectangle, for decorations only where they fit (no side tables), for the rulebook always to be on the table, for no switch for the fire's flicker, for no decoration ever to touch the board, for more lanterns along the walls, and for a slider for the overhead light, which goes under Display in the game.
- [x] The table (`tableLayout.ts`, every style): a rectangle the shape of the board with a band at least a row of cards deep on every side (it was a square); every side's cards keep to the board's length, taking another row if need be, so the corners stay clear. `placeDecor` puts each decoration at the free spot nearest a corner where it fits, turned if that fits better, never on the board, a card or another decoration; the rulebook shrinks a little rather than be left off, the rest are left off where there is no room
- [x] The tavern (`scene/Tavern.tsx`, the Tavern oak table at High): an oak table with a rounded lip, a carved apron and turned legs joined low down; the rulebook, a dice tray with dice, a candle in a brass holder, a pewter tankard, a score pad and pencil, and spare dice; and a room: floorboards and a rug under the table, stone walls and timber posts, a fireplace with five flames, rising embers and its light, a night window, barrels, a shelf of tankards and bottles, and iron lanterns all along the walls. Nothing hangs over the table, so nothing comes between the camera and the board; the room is as big as the camera may pull back, its ceiling above the highest view
- [x] The fire and the candle flicker (no switch, as the owner asked); the board then draws about 20 frames a second, and under reduced motion they keep still. Low quality, the other two tables and the browser tests draw the plain table
- [x] Cost: the room's parts are merged by material and none of it casts or takes shadows; a game at High with the tavern drew 430 to 450 calls a frame (the limit is 600)
- [x] **Table light** under Display (`tableLight`, 50% to 150%, 100% by default) scales the board's lights at both qualities, so the board can be turned down against a bright table
- [x] Tests: `table.test.ts` (a rectangle the shape of the board with a band on every side; decorations never on the board, a card or each other, the rulebook always there, for 2 to 6 players on every premade map) and `graphics` (Table light halves the board's sun lights and brings them back)

### The tavern's fire and lantern glows (done, #119)
The owner saw that the lanterns' and the fireplace's glows were not working.
- [x] The fire was hidden: the fireplace's opening was a solid black box, and the flames, the logs and the embers were inside it. The chimney breast now has two stone sides and a lintel round an open firebox, sooty inside, and the embers rise only as far as the lintel
- [x] The lantern halos were drawn about as wide as the lanterns, so the lanterns hid them: three.js measures a point against the view's height, not in world units. Their size now comes from the camera's angle of view (`LANTERN_GLOW`, 19 board units), just in front of the glass
- [x] Each lantern also throws a soft pool of light on the stone behind it (one more draw call for all of them)
- [x] On the owner's word, each wall has one lantern fewer, still spread evenly, and their halos and pools of light are about a quarter wider

### The tavern's lanterns flicker (done, #120)
The owner saw that the lanterns stood still while the fire and the candle flickered.
- [x] Each lantern's halo and its pool of light on the wall rise and fall together, out of step with the other lanterns, a little slower than the open fire (`LANTERN_FLICKER_PACE`) and a little deeper (`LANTERN_FLICKER_DEPTH`). The halos and pools carry a colour on every corner that each drawn frame sets, so they stay one draw call each
- [x] Under reduced motion they keep still, as the fire and the candle do; the board draws no more frames than before, since the fire already keeps it drawing

### The game room (done, #121)
The owner asked for the felt gaming table to get the same upgrade as the Tavern oak table. A 3D mock-up page came first. On it the owner found wall lights made the room uneven and left the shelves and pictures too dark, and asked for one chandelier over the table instead; then for the mock-up's Table light to run half as strong; then for the game to match the mock-up at the default Table light.
- [x] The table (`scene/FeltRoom.tsx`, the felt gaming table at High): walnut, its felt a step below a lip with a brass inlay and darkening a little towards its edge; a rail with padded leather armrests; a corner block with a steel-rimmed cup holder at each corner, one holding a can; a walnut apron, thick tapered legs on steel feet, and a warm strip under the rail that glows on the floor
- [x] Decorations where they fit (`FELT_DECOR` in `tableLayout.ts`, placed by `placeDecor` as the tavern's are): the rulebook always, then a dice tower built like a castle keep, a six-sided dice tray, a mug, a glass bowl of tokens and a score pad
- [x] The game room: floorboards and a hex rug, slate walls over walnut panelling, cube shelves of game boxes (one instanced mesh), a glass cabinet of painted miniatures lit from inside (one instanced mesh), three framed posters, a window on a city at night with its cool light, and a plant. It is as big as the camera may pull back
- [x] One brass chandelier over the table is the room's light (`CHANDELIER_LIGHT`). It hangs just under the ceiling, which is raised for it, above the camera's furthest view, so it never comes between the camera and the board; CLAUDE.md's table rule now allows it. Its light is set so the walls and shelves match the mock-up's at the default Table light (measured on screenshots from the same spots)
- [x] Nothing moves, so a resting board still draws nothing; the room neither casts nor takes shadows. A game at High with the game room drew 343 to 376 calls a frame (the limit is 600). Low quality, the mat and the browser tests draw the plain table
- [x] `scene/roomKit.ts` now holds what the tavern and the game room share (painted textures, `Parts`, the die, cover, score pad and glow pictures); `Tavern.tsx` takes them from it unchanged
- [x] Tests: `table.test.ts` checks both styles' decorations (never on the board, a card or each other, the rulebook always there, all six on a four-player standard table); the test routing sends `FeltRoom.tsx` and `roomKit.ts` to the graphics checks

### The workshop (done, #122)
The owner asked for the play mat on a workbench to get the same upgrade as the other two tables, with a mock-up first, and then for the game to match the mock-up at the default Table light.
- [x] The table (`scene/BenchRoom.tsx`, the play mat at High): a stitched cloth play mat the size of the mat round the board, with a bound rim and a small mark in a corner, on a butcher-block maple workbench (paint spots and knife nicks), a dark steel frame with levelling feet, and a lower shelf with a figure case, a toolbox and paint boxes
- [x] Decorations where they fit (`BENCH_DECOR` in `tableLayout.ts`, placed by `placeDecor`): the rulebook always, then a cutting mat with a steel rule and a craft knife, a stepped rack of paints, a jar of brushes, an enamel camp mug and a clear parts box
- [x] The workshop: a polished concrete floor with a rubber mat under the bench, painted block walls, a pegboard of tools between runs of steel shelving (the storage bins are one instanced mesh), a second bench with a vise, a steel-framed window on the night with its cool light, and a stool. It is as big as the camera may pull back
- [x] Two LED shop lights over the bench are the room's light (`SHOP_LIGHT`). Like the game room's chandelier they hang just under the ceiling, above the camera's furthest view; CLAUDE.md's table rule now names both. Their light is set so the walls match the mock-up's at the default Table light (measured on screenshots from the same spots: 78 and 80 against 79 and 82)
- [x] Nothing moves, so a resting board still draws nothing; the room neither casts nor takes shadows. A test game at High drew 414 to 435 calls a frame (the limit is 600). Low quality and the browser tests draw the plain table
- [x] `tinted` moved into `scene/roomKit.ts` and `Merged` into `scene/RoomMeshes.tsx`, shared by the game room and the workshop
- [x] Tests: `table.test.ts` checks all three styles' decorations; the test routing sends `BenchRoom.tsx` and `RoomMeshes.tsx` to the graphics checks

### The play screen split into hooks (done, #123)
The owner took splitting the play screen's code off hold. Organisation only: nothing plays, looks or saves differently.
- [x] `PlayScreen.tsx` went from about 2,130 lines in one component to about 1,100. Its sections are now hooks and functions in `screens/play/`: `useBeat`, `useDeployment`, `useTokens`, `useGlyphPickups`, `useTurn` and `useTurnSelection`, `useResurrection`, `useFightEffects`, `useWounds`, `useAttackShow`, `useMoves`, `boardFigures`, `useTurnSheet`, `useMoving`, `useCameraFocus` and `useFightScene`, with the types they share in `play/types.ts`, `useDelayedHover` and the unit card preference in `play/prefs.ts`
- [x] The hooks are called in the order of the old sections, so their effects run in the same order as before (the glyph pickups read the board before it is updated; the wounds' ghosts are recorded before the attack show starts; a dragged figure's landing sound is played before its move is forgotten)
- [x] The wounds and the attack show need each figure's place on the board, known only once the figures are built: they read it through a ref (`anchors`) that the screen sets after `boardFigures`, instead of a function declared further down the component
- [x] The screen keeps its shared state, the keys, pings, eye view, markers, clicks and layout; ARCHITECTURE.md's "The play screen's sections" lists what is where, and CLAUDE.md says to keep the hooks' order
- [x] Checks: the typecheck, the client's unit tests and every browser test, the graphics test included

### A cleanup (done, #124)
The owner asked for a cleanup of the docs, CLAUDE.md and the code before more game updates.
- [x] Checked: every file and code name the docs mention exists; no to-do notes, debug logging, stray or orphan files are left in the code; one unused type (`AwardKind` in `summary.ts`) is gone
- [x] PLAN.md: the status gives the current test count (941) and says the same as TESTING.md about how long the checks take (about 5 minutes side by side in CI, about 20 one after another locally); "Done lately" keeps the recent changes and leaves the rest to this page
- [x] ARCHITECTURE.md: the client section has a heading for each part (state, screens, the play screen, the draft, the main menu, scene, moving figures, the table and its rooms, UI, figure models, browser storage), and its longest paragraphs are split where their subject changes; nothing in them is reworded. `turnHint` is placed in `useTurnSheet.ts`, where #123 moved it
- [x] README.md: the gaming table bullet names the three rooms


### UI polish and a roadmap (done, #125)
The owner asked for a review of the game with ideas to make it more playable and polished, naming a clunky, unfinished feel to the UI (plain browser scroll bars on the log, both hot-seat players clicking to roll initiative) and the graphics. The review played a full hot-seat game through the browser tests and looked at every screen. The owner then asked for the first five ideas in this pull request and every other idea on the roadmap.
- [x] The roadmap: every other idea from the review is under "Next" in PLAN.md, grouped as fixes, screens still in the old look, hot-seat flow, graphics, loading and bigger pieces, with the computer opponent's case added to its on-hold line
- [x] Results kept back: the log showed an attack's line, the figures' Life tags their new Life and the dice scene's defender card its wounds while the attack's intro and dice were still playing (and the log the initiative result under its dice). Now, while a command's show plays (`held` in `useAttackShow`, from the first frame), the screen shows the game as it was before the command (`shown`): Life, the round bar's scores, the unit cards and the dice scene's cards; the log leaves the command's lines out; the dice panel, the game over panel and (during initiative) the turn sheet wait. All of it catches up as the wounds float up
- [x] Initiative on one device: nobody clicks to roll; the d20s are thrown by themselves in seat order, the result stays up a moment under a bar that runs down (`INITIATIVE_LINGER_MS`), and the show closes by itself (**Continue** closes it sooner). Online, each player still rolls their own. The shows close by themselves online too
- [x] Scrollbars: thin and brass on every panel that scrolls (`scrollbar-color`, and `::-webkit-scrollbar` for Safari), darker on parchment
- [x] Dialogs: one parchment look for every dialog, the sheet (`ui/sheet.css`), matching the play screen's ledger: Cinzel headings, brass buttons, a red button for a choice that cannot be undone, and warm dark backdrops. The pass screen (with the next player's colour across its top), initiative, dice only, the dice panel, game over, save, its notice and the credits use it
- [x] A confirm dialog of the game's own (`ui/ConfirmDialog.tsx`, `confirmChoice`) in place of every `window.confirm`: quitting, leaving an online game, loading over an unfinished game, deleting a save or a map, and discarding the map editor's changes. The focus starts on Cancel for a choice that cannot be undone; Escape or a click outside cancels
- [x] The draft, redesigned (`screens/DraftScreen.tsx`, `screens/draft.css`): a war room in the play screen's colours. The cards lie smaller on a dark wooden board under a parchment strip of filters (drop-downs with brass arrows, a count of the cards shown); a strip edged in the drafter's colour says whose pick it is, with **Random pick** and **Done drafting**; the side column reads the card under the pointer large, or the one clicked last, with a button to draft it; each army has a bar of points spent in its player's colour and its units with their faction emblems and costs. A card's own **Draft** button or a double click drafts it; a single click only keeps it at the side, as a draft cannot be undone
- [x] Browser tests: `full-game` checks the initiative dice need no click, the log keeps the initiative result and an attack's line back until their shows end, and the initiative show closes by itself; `saves`, `online` and `editor` answer the new confirm dialog by its role (`alertdialog`) where the browser's was accepted before
- [x] Nothing in the rules changed, so every save replays as before

### Hot-seat flow: name tags, the move range and board framing (done, #126)
The owner picked from the hot-seat items on the roadmap. They declined the parchment look for the remaining screens (they like the variety between the menus and screens), both token shortcuts ("same as last round" and auto-place) and the terrain tooltip on hover; those are closed in PLAN.md.
- [x] Name tags: the N key steps through all of them, only the one under the pointer, and none; **Name tags** under Display sets the same choice (`nameTags` in `settings.ts`, kept in the browser). The tag on hover shows at once, not after the hover card's delay, and a hidden tag keeps its place on screen, so it appears without waiting for a frame. The Keys tab lists N
- [x] The move range: rather than a filled hex with a glowing ring on every spot a figure may move to, one green outline runs round the whole area, just inside the tiles' edges and at each spot's height, and an orange outline sits inside each risky spot (lava or ice rolls, a fall, a passing strike), as the orange hexes did. Hovering a hex draws the suggested path from the figure through each step, ending in a small diamond, and tints the hex. The lines are made in `scene/moveRange.ts` (pure, `test/moveRange.test.ts`) and drawn by `scene/MoveLines.tsx` as two wide-line meshes, so a figure with many hexes in reach costs two draw calls instead of one per hex. The instanced rings (`MarkerRings`) went
- [x] Board framing: the turn sheet and log on the left and the unit cards on the right covered the board's edges, as the camera framed the board as if the whole window were free. Now the camera's picture is centred in the open space between the columns (`ViewInset` in `scene/BoardScene.tsx`, a sideways shift of the projection with `setViewOffset`, measured by `screens/play/useViewInset.ts`), and the first view pulls back, within the zoom limit, until the board fits across that space. Clicks, name tags and the test hook's `project` go through the same projection
- [x] The unit card folds to a tab: **Fold card** (or C) folds it to a leather tab on the right edge with the unit's seal and name, and the picture slides right into the space it leaves; the tab opens it again. It stays folded across turns (a new turn used to open it again), and is kept in the browser as before
- [x] The help line, How to play and the architecture notes describe the outline
- [x] Nothing in the rules changed, so every save replays as before

### Graphics: tile detail, outline choice, ambient occlusion and bloom (done, #127)
The owner went through the graphics ideas on the roadmap one by one in a form. They approved the tile variation and decorations, a choice of outlines under Display, and ambient occlusion and bloom; they declined colour grading, the tilt-shift blur, a base under the board and markings to tell armies apart.
- [x] Tile shades: at High in the detailed look, each tile is a little lighter or darker, warmer or cooler than the next (`tileShade` in `scene/tileDetail.ts`, seeded by the tile's place, as instance colours on the terrain meshes), so a field of grass is not one flat colour
- [x] Decorations on the tiles' tops (`tileDecals`, drawn by `scene/TileDecals.tsx`): tufts of grass on grass, forest and swamp, pebbles on sand, road, rock and snow (a few on grass), and lighter worn edges along one or two sides, as painted terrain rubs. Only the top tile of a hex, never where scenery stands or on a castle, and in the outer part of the top where a base leaves ground showing. Three instanced meshes: three draw calls and under 20,000 triangles on every premade map (`test/tileDetail.test.ts`)
- [x] **Tile outlines** under Display (`outlines` in `settings.ts`): Bold, the black outlines that make the levels easy to count, or Soft, thinner, brown and half see-through, so the tiles' pictures show. The detailed look only, at either quality
- [x] Post-processing (`scene/PostEffects.tsx`), at High in the detailed look: the board is drawn into an anti-aliased half-float target, ambient occlusion (three's GTAO at half resolution, its normals rebuilt from depth so the scene is not drawn twice) darkens where figures, scenery and raised tiles meet the ground and the gaps between tiles, and bloom adds a gentle glow to what is brighter than white. Lava's cracks already were; the chosen figure's ring, a target's ring, the selection arrow, the glyph runes and the move outline are drawn brighter while the board blooms (`useGlow`), so they glow and nothing else does. About fifteen full-screen passes a frame and no extra scene draws: 370 to 400 draw calls at High in the graphics test (its armies are random), within 600. `renderer.info` counts the whole frame's draw calls, so the budget stays true; its frame number goes up once a pass, so the test hook now counts drawn frames itself (`stats().frames`)
- [x] Low, and the classic look at any quality, draw as before
- [x] `graphics` checks the soft outlines within the budget, and waits up to a minute for a move to play out at High (CI draws a frame or two a second there in software); the router sends the new drawing files to the graphics test
- [x] Nothing in the rules changed, so every save replays as before

### Glow and tile detail, adjusted (done, #128)
The owner found the bloom on the figure's ring and the move outline far too strong, blinding, though fine elsewhere, and did not like the worn tile edges.
- [x] The glow: #127 drew a glowing marker's colour 2.2 times brighter. A light colour (the lime move outline, the gold ring) then went far over the bloom's threshold, and the bloom passes a colour's whole brightness once it is over. Now `glowing` (`scene/glow.ts`, pure, with tests) brightens a marker only until its luminance is just over the threshold, with each channel capped, so the chosen figure's ring and the move outline and path glow faintly, and a deep red (a target ring) stays under the threshold and does not glow. The selection arrow, glyph runes and lava keep their glow
- [x] The worn edges along the tiles' tops are gone; tufts and pebbles stay (two draw calls now)
- [x] Nothing in the rules changed, so every save replays as before

### Battle summary table alignment (done, #129)
The last fix from the #125 review: in the after-game summary's units table, the numbers sat right-aligned under left-aligned headings, so each number looked as if it belonged to the next column.
- [x] Each heading is a sort button with `display: block`, which a button does not stretch to fill its cell, so its right alignment did nothing. The buttons now fill their cells (`ui/summary.css`), so a number column's heading sits flush right over its numbers
- [x] In a number column the sort arrow goes before the heading, so the heading's text stays flush with the numbers
- [x] Nothing in the rules changed, so every save replays as before

### Online reliability (done, #130)
The owner had not yet had much chance to play online and asked for a review of its reliability, ease of use, stability and flow. The review (all its ideas are under "Online" in PLAN.md) found that a lost room lost the game, that dead connections went unnoticed and could let a free server fall asleep mid-game, and that nothing checked the game and the server were the same version. The owner asked for those three, and declined a build filter that would stop every merge from restarting the server.
- [x] Versions: `GAME_BUILD` is a fingerprint of the rules, content and protocol sources (`scripts/gameBuild.mjs`), stamped in by the client's and the server's Vite builds (and the Docker image). Every way into a room sends it; the server refuses another (`outdated`), and the client refuses a server with another. Either way the player reads that the game and the server are different versions, with a **Reload** button. `PROTOCOL_VERSION` is 2
- [x] Heartbeat: the client sends `beat` every 20 s and the server answers. A client that hears nothing for 45 s drops the connection and reconnects; the server cuts a connection silent for 60 s, so a player whose laptop slept shows as away. The beats keep a free Render service awake while anyone is in a room. The client also reconnects at once when the network comes back or the tab becomes visible
- [x] Lost rooms: the server sends the host the game (`saved` with `auto`) as each turn or phase begins, every 8 commands within one, when the host comes back and as the server shuts down (`RoomManager.shutdown`, then closing the connections with code 1012 and up to a second's grace). The host's browser keeps it. When a seat used in the last half hour finds its room gone (`noRoom`), the host's browser resumes the game under the old code, and the others (and spectators who were watching) knock every 3 s for up to 3 minutes. Saves now hold each seat as the SHA-256 of its token (`Replay.seats`, never the token), so a recovered room seats each player by their old token and carries on by itself once every army still in it has its player. The online bar and the connecting screen say what is happening. If the host never comes back, **Rejoin** tries again later, and the host's menu offers **Resume last online game**
- [x] Clearer messages: a seat from an old game says "Your last online game has ended" rather than "There is no room"
- [x] Tests: `apps/server/test/reliability.test.ts` (beats, silent connections, the version check, automatic and shutdown saves, recovery by old token, a taken code); `online` now stops the server mid-game as for an update, starts a new one and checks both players are back in the same room at the same round and can play on
- [x] Nothing in the rules changed, so every save replays as before. Saves made online now carry `seats`, which older versions of the game ignore

### Online ease of use (done, #131)
The owner went through the online review's ease-of-use ideas one by one in a form. They approved an invite link with sharing, waking the server early with its state shown, and the server's address under Advanced; they declined quick chat and moving a seat to another device.
- [x] Invite links (`invite.ts`): the lobby has **Copy invite link** and, where the browser can share (phones, mostly), **Share invite**. The link is the game's own address with `?join=CODE`, plus `&server=` when the room is on another server than the build's own. Opening it goes to the Online panel with the code filled in, a line saying which room the player is invited to and the name field ready, and takes the query off the address bar; a seat in another room is not rejoined automatically then
- [x] The server's state (`serverStatus.ts`): while the Online panel is open it asks the server's health page (`/health`, which now any page may read), which also wakes a free server that has gone to sleep. Beside the address it says Checking, Waking up (a slow answer), Not answering yet (a failed try, tried again every 5 s), Awake, or Unreachable after a minute and a half
- [x] The server's address is under **Advanced** once it is filled in (the build's own server, or the last one used); empty, the field shows at once. The address helpers moved to `serverUrl.ts`
- [x] Tests: `test/invite.test.ts` (links and health addresses); in `online`, Bob joins through Alice's invite link, and each player sees the server awake after opening Advanced; `menu` and `online` let the browser log a failed health request (the panel's check of a server that is not running), and nothing else
- [x] Nothing in the rules changed, so every save replays as before

### Online flow (done, #132)
The owner went through the last of the online review's ideas in a form: an online turn timer that cannot be turned off (15 minutes by default), connection dots and a waiting line, a title, chime and optional notice on their turn in a background tab, and the host's role handed on in the lobby. They declined editing the room's settings in the lobby.
- [x] Online games always have a turn timer: the Online panel offers 5, 10 or 15 minutes, 15 to begin with, and no Off; the server gives a room created without one `ONLINE_TURN_TIMER` (15). Hot-seat keeps Off as its default. A game resumed from an older save keeps the timer it was saved with
- [x] Who is connected: the room's members carry how long an away player has been gone (`awayFor`); the client keeps when each went (`online.away`). The round bar shows a dot by each name online (green, or a hollow red ring while away), and when the game waits on a player who has gone the online bar says "Waiting for Bob (away 2:13)", counting up
- [x] Your turn in a background tab (`turnAlert.ts`, `useTurnAlert` in `App.tsx`): when the game starts waiting on this player (`waitingOn`: their turn, tokens, initiative roll, deployment or draft) while the tab is hidden, its title says "Your turn", the glass ping chimes (`playSound` may now play in a hidden tab when asked) and, if the player allowed it, the browser shows a notice that brings the tab forward when clicked. The online bar offers **Notify me on my turn** once (browsers only ask after a click). The title goes back when the tab is looked at
- [x] The lobby: a host away for 30 seconds (`HOST_HANDOVER_MS`) before the game starts hands the role to the first player still there (`RoomManager.tick`)
- [x] Tests: server tests for the default timer, the time away and the handover (and none once the game is under way); `menu` checks online offers no Off and starts at 15 minutes; `online` checks both dots and that a background tab says "Your turn" and goes back once looked at
- [x] RULES.md and How to play say online games always have a turn timer. Nothing in the rules engine changed, so every save replays as before

### A cleanup before the next session (done, #133)
The owner asked for a cleanup of the docs, the code and CLAUDE.md to prepare for more work in another session.
- [x] PLAN.md: the roadmap's opening says what the two reviews built (#125 to #132) and what is left (loading, touch, and the two pieces on hold); "Done lately" holds #125 onwards; the notes before a change add the online build fingerprint and the online turn timer; the decisions on hosting, art and online play are brought up to date
- [x] README.md: the features and keys as they are now (graphics at High, outlines, online invite links, timer, connection dots and turn alert, restarts, the move outline and framing, the C and N keys)
- [x] ARCHITECTURE.md: the play screen's sections include `useViewInset`, and its size
- [x] CLAUDE.md: points to HOSTING.md, and a new "Working with the owner" section: ideas approved one by one in a form, the owner merges, checks in proportion, visual changes kept subtle
- [x] The code swept for leftovers: no export or file that nothing uses, no TODOs or stray logging, no throwaway test scripts

### Elemental Fracture (done, #134)
The owner asked for an elemental faction with at least one elemental for each special terrain (water, ice, lava and swamp), each with a bonus when standing on its matching terrain, and for the cards to be proposed before the models. The proposal (`docs/proposals/elemental-fracture.md`) was reviewed card by card in a form: the name Elemental Fracture, the Surgers' push replaced by Ebb and Flow, the Cinderhurlers at Range 3 and Attack 4, Pyroth made Huge on a 2x1 base, the swamp squad renamed Marsh Glimmers, and the Bogheart Behemoth replaced by the Rot Mother. Bonuses count only standing on the terrain.
- [x] Eight units, for 64 in 8 factions: Nerith, the Deep Current, Pyroth, the Walking Caldera, Vashka the Hoarfrost and the Rot Mother (heroes), and the Breakwater Surgers, Cinderhurlers, Rimehulks and Marsh Glimmers (squads, the Glimmers flying). Four ranged and four melee; points from the balance model
- [x] Every unit shrugs off its own terrain's hazard (water does not slow or stop it, lava does not destroy it, ice does not make it slip, swamp does not wound it) and has a bonus on it. Twelve new abilities, each on one unit: Ebb and Flow, Current Walk, Restoring Tide, Kindling, Molten Heart, Searing Hide, Frozen Shell, Frostbite, Bitter Cold, Fen Haze, Festering Touch and Choking Miasma (RULES.md, section 11). Most reuse an engine hook already there (Smoke Step's move after attacking, Treewalk's jump, Pin, Caustic Spores' poison, the Spawning Pool's return, Thick Hide, War Drums' aura, Will-o'-the-Wisp); Choking Miasma is new. Treewalk's jump now takes a terrain, and wading (Long Strides) a set of terrains
- [x] A card theme (light grey with an ember trim) and an emblem of a ring cracked into four; a drawing for every unit; the shots of the four ranged units; the ground on their bases
- [x] Classic and detailed models built from one set of poses (`models/units/elementals.ts`), with their hit shapes; new paints for water, foam, basalt, magma, ice, frost and mud
- [x] Tests: `abilities-elementals.test.ts` (each ability, where it works and where not); the roster counts in `content.test.ts`, `models` and `gallery`
- [x] After seeing the build, the owner asked for four changes: the card's colour went from teal (too close to the Nexus Collective's) to a light grey with the ember trim; the Cinderhurlers became heaps of boulders with molten seams rather than rocky men, in their drawing and models, at Move 3, Range 2 and Defense 4 (195 points), with Kindling needing 13; Fen Haze keeps everything from more than 2 hexes away off the Marsh Glimmers, the splash of blasts included (85 points); and Frostbite works on snow as well as ice
- [x] No existing card changed, so every save replays as before. CI's first run failed `full-game` in the test itself (a passing strike's intro matched the dice show's query); the test was fixed and TESTING.md has a row for it

### The server check in Brave (done, #135)
The owner found the Online panel saying "Not answering yet" and then "Unreachable" while the server's health page said it was up and rooms worked. A test against the live site, with the server left to fall asleep first, found the server, Render and the published game all answering as they should; the owner's browser was Brave, and with its Shields off the panel said Awake. The Shields block the panel's request for the health page from the game's page, but not the game's own connection.
- [x] `probeServer` (`serverStatus.ts`): one try asks the health page as before; if the browser blocks the request (or it fails outright), it opens a game connection to the server instead, counts the server awake once it opens, and closes it at once. The server takes a connection that says nothing and closes without touching any room. A connection also wakes a sleeping server
- [x] Tests: `test/serverStatus.test.ts` (the health page answering, an answer that is not the health page's, a blocked request with a connection that opens or fails, a closed panel); in `online`, the spectator's browser blocks the health page and still sees the server Awake
- [x] Nothing in the rules changed, so every save replays as before


### Card art redrawn: Dawnhold Covenant (done, #136)
The owner asked for an art pass on the unit cards: the drawings were fine but rough, built from few simple shapes. A proposal tried two upgrades on real cards: painting the same shapes with light, a bold outline, a rim of light and a glow behind; and redrawing the figures with curves and detail. The owner chose the redraw and declined the painting (the directional light washed the figures out), then asked for the hatched shadow to come off every card too, accepting that the figures look a little flatter. The redraw goes one faction per pull request, Dawnhold first.
- [x] The hatched shadow down each figure's side is gone from every card (`UnitArt.tsx`); the painting is otherwise as before: dark outlines and flat colours
- [x] Curved helpers in `ui/art/build.ts`: `swell` (a limb that swells and rounds off), `oval`, `fist`, `armC`, `legC`, `boot`, `kneeGuard`, `torsoC` (a waist), `pauldron`, `neck`, `face` (jaw, brows, eyes, nose and mouth, front or side on), `ring`, `mailRows` (chain mail) and `rays`
- [x] Every Dawnhold figure redrawn with them, in the same poses and holding the same gear: plate with knee guards and shoulder plates, heater shields bearing a rayed sun, mail shirts, fur collars and full beards on the Huscarls, curved kettle helms and tabards on the Crossbowmen, great helms with feathered plumes on the Knights, quilted coats on the Archers, flared robes and bell sleeves on the Acolytes, and Solenne's feathered wings
- [x] After seeing the cards, the owner asked for every figure to have a neck joining its head to its body (mail for the Knights under their great helms)
- [x] A quality pass, at the owner's request, redrew what a figure holds where it did not read: Sister Maren's pistol, the marching Crossbowman's crossbow (it looked like a pick), the Orc Raiders' axes, Nerith's ring of water, Vashka's snowflake, the Breachers' gauntlets, Vothrek's mind-light, the Spore Lobbers' tubes and Brannock's satchel charge; the Prowlers have bushy tails. `turned` (`build.ts`) draws a shape in a turned frame, for gear that points along an arm
- [x] Necks only on humanoid figures: the lava and ice golems, the Marsh Glimmers and the Rot Mother have none
- [x] Only the drawings changed: the models, hit shapes and rules did not, so every save replays as before

### Card art redrawn: the other seven factions (done, #137)
After the Dawnhold redraw (#136), the owner asked for the remaining seven factions in one pull request rather than one each.
- [x] The helpers every drawing uses are now curved (`ui/art/build.ts`): `arm`, `leg`, `torso` and `limb` draw limbs that swell and round off, with hands and shaped boots; `head` is a face (jaw, brows, eyes, nose and mouth), and `chest` a torso with its neck; `belt` has a buckle; `pts` rounds a polygon's blunt corners and keeps sharp ones (points, teeth, blade tips) sharp. The straight-sided versions are gone, so all 56 cards gained them at once
- [x] Necks under every head drawn by hand: skulls (vertebrae), orcs, ghouls, Hive aliens, Nexus helmets and the water and ice elementals
- [x] After the first pictures, the owner asked for weapons in front of the necks and necks that line up with the torso: a neck is now drawn with the body (`chest`, or `neck` just before a body drawn by hand), so it rises from behind the torso's top edge and everything held is drawn over it
- [x] Redrawn by hand: Lady Asagiri (curved lacquered plates and lacing, a face under the helmet), the Ashfang Oni (a muscled torso, a mane, a fanged jaw and curved horns) and the Duskfang Prowlers (haunches, paws, a ruff and an ear that joins the head); shakos with cords and plumes, mitre caps, cocked hats, coat cuffs, a beard and a shoulder plate for Brannock in Iron Concord
- [x] A quality pass, at the owner's request, redrew what a figure holds where it did not read: Sister Maren's pistol, the marching Crossbowman's crossbow (it looked like a pick), the Orc Raiders' axes, Nerith's ring of water, Vashka's snowflake, the Breachers' gauntlets, Vothrek's mind-light, the Spore Lobbers' tubes and Brannock's satchel charge; the Prowlers have bushy tails. `turned` (`build.ts`) draws a shape in a turned frame, for gear that points along an arm
- [x] Necks only on humanoid figures: the lava and ice golems, the Marsh Glimmers and the Rot Mother have none
- [x] Only the drawings changed: the models, hit shapes and rules did not, so every save replays as before

### Figure models to match the cards: Dawnhold Covenant (done, #138)
The card redraw (#136, #137) changed only the flat drawings, so the 3D models no longer matched them. The owner asked for the models to follow, Dawnhold first, to judge the look before the other seven factions.
- [x] All eight Dawnhold units rebuilt (`models/units/dawnhold.ts`) in their old poses, to look like their cards: ivory plate, red capes and tabards, amber trim and the rayed sun; great helms with gold feather crests, gauntlets and stepped plates on the Knights and Dame Rowena (now with an open helm, brown hair and a red cape); full beards, ragged fur collars, mail and quartered plank shields on the Huscarls; red tabards over mail on the Crossbowmen; red capes and strung bows on the Archers; folded robes, mantles and bell sleeves on the Acolytes and Orrin Vael (blue mantle and cap, gold lightning); layered feathers, long hair, a ring for a halo and a small sun in hand for Solenne
- [x] A `shaped` build for `human()`: limbs that swell, a waist, a face with a jaw, a neck that shows, and shaped hands and boots. Other factions keep the plain build. New shapes in `build.ts` (`lathe`, `tube`, `skirt`, `wrap`, `shell`), and the clothes, armour and gear in `dress.ts`, ready for the other factions
- [x] New paints: `plate`, `livery`, `amber`, `navy`, `hairBrown`, `skinTan` and `lip`. In player colours the red and blue cloth takes the player's colour and the plate turns to steel, so an army still reads at a glance
- [x] Both looks are built from one set of poses, so the classic look has the new shapes too, in one plain colour
- [x] Every figure keeps its Height, base and fit, and the budget of 3,000 triangles with its ground. At Low a figure is about 1,300 to 2,200 triangles, up from about 1,000 to 1,200, in the same number of draw calls
- [x] Dame Rowena's crest is now gear, as the Knights' plumes are, on the model and on her card's hit zone picture
- [x] The hit shapes of the eight Dawnhold units changed (`hitShapes.json`), so line of sight to and past them changes a little in games with hit zones, and a save with them may not replay exactly. No other unit's did

### Figure models to match the cards: the other seven factions (done, #139)
The owner liked Dawnhold's models (#138) and asked for the other seven factions the same way, and for the smaller faults found on the way to be fixed.
- [x] All 56 units rebuilt in much the same poses (Nerith now holds the ring overhead, as on the card), to look like their cards:
  - **Iron Concord:** cocked hats, shakos and mitre caps, coats with turned-back tails, crossbelts, braid and epaulettes, and a rounder horse
  - **House Kagero:** laced plates in rows, flat war hats and straw hats, robes with folds, a tiger pelt and beads on the Ashfang Oni
  - **Verdant Court:** a green dragon with fingered wings, golden-winged fae in petal gowns, blue-grey wolves with ruffs, a walking tree with a face, and a beast under a round mossy shell
  - **Nexus Collective:** round helmets with one lit slot, blocky pale shoulder plates, metal limbs, a boxy Sentinel with a hexagon of light, and a walker with a window, a badge and triple guns
  - **Ashen Host:** skulls with sockets and teeth, ribs showing through torn tunics, tusked orcs with mohawks and hide kilts, a crowned Vorhal, and a wyrm of ringed vertebrae
  - **Sunken Hive:** tall skulls that sweep back, feelers and slit eyes, plated jerkins with lime spines, an egg-shaped brain for Vothrek, and a great toad with teeth
  - **Elemental Fracture:** folded robes of water with foam hems and wave hair, boulders split by glowing cracks, slabs of ice with spikes, leaf-shaped marsh lights, and a bog hag with bulrushes on her hood
- [x] Every unit's classic and detailed models now come from one set of poses in its faction's file (`byLook` and `looks` in `dress.ts`); `detailed.ts`, which held about 1,800 lines of second models, only gathers them
- [x] The shared clothes, armour and gear moved to `dress.ts` (hats, robes, sleeves, hoods, quivers, straps, greaves, ragged cloth, slit eyes); `block` in `build.ts` makes boxy armour. The plain and hollow builds of `human()` and the old spears, bows and shields in `gear.ts` are gone, as nothing uses them
- [x] Flat pieces that were inside out, and so drawn dark or see-through (17 units, such as Cinderjaw's and Queen Ilyth's wings), are fixed: they are cut with `cut`, which takes an outline either way round
- [x] Paints for each faction's card colours. Cloth, fur and robes that are not the faction's colour on the card take the player's in player colours, so an army still reads at a glance. The Ruinmaw Raiders', Grubnak's and the Ghoul Pack's kilts do too, which shows more of it than the mohawk, loincloth and hips that did before
- [x] Every figure keeps its Height, base and fit, and the budget of 3,000 triangles with its ground
- [x] The Rot Mother's reeds are now gear, on the model and on her card's hit zone picture, as antlers and plumes are; so are the leaves on Sylvanne's crook on her card. Smoke, jet flames and sparks are only drawn at High and never block line of sight
- [x] The hit shapes of these 56 units changed (`hitShapes.json`), so line of sight to and past them changes in games with hit zones, and a save with them may not replay exactly. Dawnhold's did not change

### Figure models: the owner's feedback (#140)
After playing with the new models (#138, #139), the owner sent seven notes. No number divides Large from Huge: it is each card's own category (Large units are 6 to 8 tall, Huge ones 9 or 10, and the long, low Marrowcoil 6).
- [x] The **Brass Hussars** are Large 7 on 2 hexes (they were Large 6 on 1), so their horses are full size under their riders
- [x] The **Cinderhurlers** are Medium 5 (they were Medium 4)
- [x] **Cinderjaw** is Huge 9 on 2 hexes (it was Large 7 on 1), with a new model: a dragon on all fours, wings up, its tail trailing behind. Huge 9 is the middle of the Huge sizes
- [x] **Old Rootback** stands on 4 hexes (it had 2), broader and a third bigger: its shell now reaches Height 9 by itself. The saplings on its back stand above that and are gear, on the model and on the card's hit zone picture
- [x] Figures of any footprint can now fly and breathe fire; the engine allowed only one-hex figures to. A flight is counted from the front hex and may land facing any way; Fire Breath starts from the front hex and never goes through the figure itself. Pyroth and the other units play as before
- [x] Sentinel K-7's shield is fixed to its left fist; it floated in front of it
- [x] Archers of every faction (Sunbound Archers, Glade Wardens, Bonebow Archers, Lady Suzume, Ixaru) draw the string beside the face with the elbow out to the side; the hand went into the head
- [x] The spikes in the Briar Sprites' and the Rot Mother's hands are gone; so are the thorns in the Sprites' hands on their card, so that its hit zone picture matches
- [x] Points stay as they were: the balance model puts all four resized units within 7% of their cost
- [x] Tests: flying and breathing on several hexes (`multihex.test.ts`); the roster's footprints; the big units deployed in every start zone of every premade map
- [x] The hit shapes of the 12 units changed (`hitShapes.json`), and four of them their size or base, so a save with any of them may not replay exactly
- [x] Two browser tests fixed: `full-game` drafts a mix of units (it had drafted only Brass Hussars), and `graphics` checks that a hex shows its move before clicking it, as a big figure can stand over the hex on screen

### Lower walls (#141)
The owner asked how much of the roster each piece of scenery hides, and set a goal: against a Height 5 shooter, the most common Height, the large wall should protect most units but not all, and the small ruined wall only some. The shares below count a unit right behind the wall, in its best position, that a Height 5 shooter straight across cannot target.
- [x] The **small ruined wall** is 4 levels tall, down from 5: it protects 42% of the roster (27 of 64 units), down from 91%: every unit of Height 3 or 4, 16 of the 36 of Height 5, and 2 of Height 6
- [x] The **large wall** is 6 levels tall, down from 7: it protects 92% (59 of 64), down from 100%. Only the units of Height 8 or more show over it: the Siege Walker Atlas, Cinderjaw, Old Rootback, Pyroth and the Mossback Treefolk
- [x] A new rule option, `wallHeights: "low"`. Games saved before it keep the walls at 5 and 7 levels (their `oldHeight`) for line of sight and Fire Breath, so they replay as before, though the board draws the new heights
- [x] The small ruined wall is drawn fuller: shallower gaps (at least three quarters of its height; they were as low as half) and slimmer pillars, as at 4 levels the old drawing looked like a broken fence
- [x] A test holds both walls to the goal (`packages/content/test/walls.test.ts`)
- [x] `full-game` no longer counts a click that chooses another figure as a move, which made it fail in CI
- Found on the way, and not changed: a shot exactly along the join between two wall hexes slips through the wall, as each hex is checked a hair narrower than it is. The shares above leave those lines out

### No shots through wall joins (#143)
Found while measuring the walls (#141), and fixed at the owner's request: a shot exactly along the join between two hexes of a wall or cliff went straight through it, as each hex is checked a hair narrower than it is (so a line may still run along the face of a wall).
- [x] A new rule option, `wallJoins: "solid"`: a line that touches solid hexes on both its sides is blocked. A line along the face of a single hex still passes. Games saved before it leave it out and replay as before
- [x] The shares of the roster the two walls protect (#141) are the same with the joins counted
- [x] Tests: joins between hexes and the face of one hex (`los.test.ts`), and figures behind the large wall (`walls.test.ts`), which now also checks the lines along the joins

### Game flow: enemy reach, quick battle and more (#142)
The owner asked for ideas to polish the game's flow, menus and screens. A play-through found two bugs and ten ideas; the owner approved the fixes and six ideas, and declined four (under "Considered and closed" in PLAN).
- [x] Fixed: while the initiative dice were up, Space ended the first player's turn unseen. The dice cover the board from the first frame, no key reaches it until they are gone, and holding Space down counts once
- [x] Fixed: **Start draft** and the Test game replaced the unfinished game kept under **Continue** without a word. They ask first, as loading a save did; a game with nothing played, or already over, is replaced without asking
- [x] **Enemy reach**: a left click on an enemy (not hover, at the owner's request) outlines in red where it could move on its next turn, with a thinner line round what it could then attack (`figureReach` in the rules, which counts special actions and line of sight).
- [x] **Right click attacks**: a left click on a target used to attack it, which hid its reach. The owner chose to move attacking to the right click, with everything aimed in place of an attack (blasts, throws, Fire Breath, swaps, castle gates); a left click only chooses, moves and looks. A right drag still moves the camera
- [x] **End turn reminder**: with figures that have not moved or attacked and still could, End turn says how many and asks for a second press
- [x] The **initiative result** fades by itself after 5 seconds; attack dice still stay until closed
- [x] **Place the rest of my army** at deployment, hot-seat and online: each unit goes down as its turn comes, and Stop hands the placing back
- [x] **Undo pick** in the draft (`draftUndo`): in a snake draft the latest pick of all, in an open draft each player's own, "Done drafting" too. The pick that ends the draft asks first, as it cannot be taken back
- [x] **Quick battle** replaces the Test game: random armies and a random premade map for the players, points and rules chosen on the menu, opening at deployment
- [x] No older save plays differently: the draft's list of picks is new, and nothing else in the rules changed
- [x] Tests: `draft-undo`, `reach` and `quickBattle`; the browser tests cover each of the above, and `graphics` now drafts its own game on Twin Fords, with the same armies every run, and checks that its click made the move

### Hex Command's Quick battle hex (#144)
The owner saw the Quick battle hex lying over the Unit gallery and Map editor in the Hex Command menu.
- [x] Its place in the honeycomb was still written for the Test game it replaced (#142), so it fell to the corner; it is back at the bottom left
- [x] The `menu` browser test now checks that no two of the hexes overlap; it only looked for parts outside the window or under the sound controls

### Play against the CPU (#145)
The owner asked how good a CPU player could be in the browser, then approved building it: up to four players, army types, behaviors, good use of high ground and of cover from shooters, three difficulties that change the units' stats, and turns slow enough to follow without ever taking the camera away.
- [x] Menu: "Play on this device" is now **Hot seat**, and **Play against CPU** is a choice of its own in all four styles (an eighth hex in Hex Command). Two to four armies, each played by a person or a CPU, with an army and a behavior for each CPU and one difficulty for the game
- [x] The CPU (`packages/cpu`): weighs every place a figure could end by its best attack, height, glyphs and the points its enemies could take from it there, using the rules' own line of sight, so it takes hills and ends its moves behind walls and crests. It tries its likeliest actions on a copy of the game with fresh dice, which covers the special actions
- [x] It sees only what a player in its seat would (`viewFor`), so it knows no hidden token, glyph or coming die roll. A test changes the secrets and checks that it plays the same
- [x] Armies: balanced, melee heavy, ranged heavy, squad heavy, hero heavy, totally random. Behaviors: balanced, aggressive, defensive, opportunist, or a surprise
- [x] Easy and Hard: 1 less or more Life, Attack and Defense on every unit of the CPU's (`edge` in the setup; cards on the table and in the panel show the changed numbers)
- [x] Its turns: each figure ringed, its path and landing place drawn and its target ringed before it acts, 2 seconds by default (**CPU turns** under Display: Slow, Normal or Fast). Moving the camera by hand stops every glide until the CPU's turns are over, and its attacks do not cover the board
- [x] With one person at the screen there are no pass screens. Undo pick also takes back the CPU's picks made since. A quick battle against the CPU works too. No turn timer on a CPU's turns
- [x] The weights were found by playing hundreds of games between versions of the CPU: the balanced CPU now beats the first cautious version in 63% of 54 games; the other behaviors come within about 10 points of it. +1 to all three stats won 40 of 40 games against Normal at equal points, and -1 lost 53 of 57; +1 to a single stat wins about 60 to 80%
- [x] The thinking runs in a web worker. The search behind `moveOptions` is faster for figures on several hexes, with the same answers
- [x] Fixed on the way: a figure destroyed part way through its own Fire Breath (by the burst of what it destroyed) crashed the game
- [x] No older save plays differently, apart from that crash
- [x] Tests: `packages/cpu/test`, `edge`, `cpuSeats`, and a new browser test, `cpu`; `menu` checks the new panel in every style

### Big figures look the right way (#146)
The owner saw figures on several hexes often start a game facing the wrong way, and go on that way as they moved.
- [x] The cause: a big figure faces along its base, and nothing chose which way the base lay. Auto place, Place the rest of my army and a click without R all took the first way that fitted, which always looked west, so the player in the west started backwards. The CPU chose among ways to stand as if they were all the same, at deployment and on every move, so its big figures often walked backwards and ended with their backs to the enemy
- [x] Auto place, Place the rest of my army and the CPU's deployment pick a spot where the figure looks at the middle of the battlefield. So do the spots offered for a unit brought back by a Glyph of Resurrection, among those as near
- [x] Placing by hand: the figure looks at the battlefield by itself, and a see-through copy shows how it will stand before the click. The hex pointed at may be under any part of it, so it can look forward from the back row too. R steps through the ways that fit there, and the choice holds for the rest of the squad
- [x] The CPU counts looking away from the nearest enemy against a place. Over 18 games between CPUs with big units, moves that ended with the figure's back half to the nearest enemy (more than 90 degrees off) fell from 32% to 3%, and it won 19 of 32 decided games against the version before
- [x] A person's own moves already turned a big figure the way it travels, where its body fits; that is unchanged
- [x] No older save plays differently: only what is suggested and what the CPU chooses changed
- [x] Tests: `facing`, `placing`, `quickBattle` and `cpu`

### Easy and Hard reworked (#147)
The owner first asked for Easy and Hard to leave Life alone, then for no stat changes at all, since they made the army cards wrong. Instead Easy makes mistakes, Hard has a bigger army, and CPUs turn on a player who is far ahead.
- [x] No difficulty changes a unit's stats: every card reads true
- [x] Easy: about half the time the CPU settles for a decent choice instead of its best, it cares less for high ground and for staying out of danger, and it misjudges which units should go first (`beginner` in `packages/cpu/src/styles.ts`)
- [x] Hard: 15% more points to draft with (`armyBonus` in the setup, `budgetOf` in the rules), as far as the start zone has room. The draft shows each player's own points
- [x] In games of three or more, on every difficulty, a CPU counts the figures of a player far ahead (person or CPU) for twice as much and heads their way. Far ahead is a lead of a fifth of the average army
- [x] Measured between CPUs, 750 points and 12 rounds, against Normal: Easy won 5 of 24 games and Hard 17 of 24. With 1 less or more Attack and Defense alone, Easy had won 5 of 64 and Hard 54 of 64
- [x] Measured in 16 games of three and four CPUs: where one player was far ahead and could be attacked, the CPU chose them in 168 of 187 cases, against 156 without the lean
- [x] No older save replays differently. One with an Easy or Hard CPU keeps the changed stats it started with, and its Easy CPU does not make mistakes on top
- [x] Tests: `cpu`, `draft-points`, `cpuSeats` and `protocol`, and the `cpu` browser test

### CPU players in online games (#148)
The owner asked for online games with any mix of people and CPU players, once the difficulties were reworked.
- [x] In the lobby the host adds and removes CPU players and chooses each one's army and behavior, and one difficulty for all of them; everyone else sees the choices. They take the seats after the people's. Up to four armies in a game that has any, as on one device; games of people alone still go to six. One person may start alone against CPUs
- [x] The server plays the CPU's seats (`CpuSeats` in `apps/server/src/cpuSeats.ts`): it decides when they act, checks every command, waits for everyone to have watched an attack, and has each action pointed out on every screen first, for as long as the host's **CPU turns** setting says
- [x] It does not do the thinking. Measured on a fast machine, four armies of 1,000 points: about 0.2 seconds an action, up to 0.9 for nine in ten, 9 at worst; Render's free plan gives a tenth of a processor. So it asks a player's browser: the host's, which holds the whole game anyway in its automatic saves, or another player's if the host is gone. The browser gets only what the CPU's seat may see. With nobody connected the game waits
- [x] Online everyone drafts at once, so a CPU makes no more picks than the person who has made the most, until the people are done. No turn timer runs on its turns
- [x] Games with CPU players save, resume and come back after a server restart; nobody can take a CPU's army. A save of a game against the CPU on one device can now be hosted online
- [x] Fixed on the way: with the dice show off, a screen could roll for initiative twice when another player's roll arrived first, and show an error for it
- [x] No older save plays differently
- [x] Tests: `apps/server/test/cpu.test.ts` (whole games with the real CPU) and a new browser test, `online-cpu`

### A loading screen (#149)
The owner asked for a loading screen that feels epic, in the War Table look, with the game's name in flashing gold and their credit as the developer (ProtonNeutronElectron69) in shimmering silver; then for a hex tile background like Hex Command's, with the words on a see-through black panel.
- [x] The screen is plain HTML and CSS built into the page (`index.html`, `src/splash/splash.css`), so it is up before the game's script (2.9 MB) arrives. It looks the same whatever menu style is chosen
- [x] The picture (`src/splash/armies.webp`, 186 KB): thirty of the game's figure models in two armies, on either side of a river of lava, over a field of the board's own tiles. It was drawn once with the game's models, tile art and post-processing in a throwaway page, not by the game as it loads
- [x] The name, "Developed by" and the credit are shapes traced from the menu's Cinzel fonts, so they wait for no font. The gold flashes once every 1.7 seconds, well under the three a second that can harm; two streaks of light keep the silver shimmering
- [x] Only `transform` and `opacity` are animated, which a browser can keep moving while the script keeps the page busy. Under reduced motion everything holds still
- [x] It goes once the first screen is drawn behind it, the War Table menu's 3D board included (for at most 8 seconds), and no sooner than 5 seconds after the page opens (`LEAST_SECONDS` in `src/splash.ts`; 4 at first, 5 at the owner's request), the first time in a browser tab. A reload shows it only while the game loads. A click or a key skips the wait
- [x] The menu music starts while it is up, 8 seconds into The Fall of Arcana (`opensAt` in `musicTracks.ts`), where the owner heard a crescendo begin: it breaks about 5 seconds later, as the screen gives way to the menu. Later the track plays from its beginning
- [x] Most browsers play no sound before the player's first click or key. The screen then says "Click or tap for music", and that first press starts the music instead of skipping the screen; the next one skips. A tap now starts the music on a touch screen too (it took a second tap before)
- [x] After 20 seconds it says that the game is still loading, and to reload the page
- [x] Tests: `menu` checks that it fits a wide and an upright window, stays its time and goes, that the first key starts the music 8 seconds in and that the next takes it down; `jukebox` checks where a mood opens

### The loading screen's music starts on time (#151)
The owner reported that the music came in as the loading screen faded into the menu, not with the screen.
- [x] The cause: the game's script asked for the music and then built the War Table menu's 3D board, which keeps the page busy for seconds. The music's fade in, and the browser's own steps to open the file and find its place, had to wait until that was done. Measured without a graphics card, it was silent for the first 6 to 7 seconds
- [x] Now `index.html` starts the music itself, before the script arrives, at its full volume and with no fade; `music.ts` and `jukebox.ts` carry on with the same sound. Measured the same way, it plays 0.4 to 1.1 seconds after the page opens, and keeps playing while the board is built
- [x] The first screen is not drawn until the music plays and the next 6 seconds of it are loaded, or 1.5 seconds have passed (`openingUnderWay`). In the measurements it was always ready by then
- [x] Where the browser holds sound back, "Click or tap for music" now shows at once, and a press works before the script has arrived. A press made while the board is being built still waits for it
- [x] Tests: `menu` checks that the music sounds before the menu is drawn; `jukebox` checks that the page's music is carried on with, and that it matches `musicTracks.ts` and `settings.ts`

### A browser tab icon (#152)
The owner asked for mockups of a tab icon, and chose the letter A in the gold hex over the plain gold hex, a sword and a helmet.
- [x] The icon (`apps/client/src/icon/tab-icon.svg`) is the War Table's gold hex with a dark middle and the title's own A in it, traced from Cinzel and a little thickened so that it reads at 16 pixels, on light and dark tabs
- [x] A 96 pixel picture of it (`tab-icon.png`) is for browsers that take no SVG icon
- [x] Tests: `menu` checks that the built page names both icons and that they load
- [x] `online-cpu` failed once in CI because the test looked for a CPU's move after it had been made; each page now notes the moves it points out, and the test reads those
- [x] `full-game` failed once in CI because no enemy came into view for its reach check; it now brings one into view first

### An interactive tutorial (#153)
The owner asked for a tutorial where the player loads into special small maps and plays through some turns, with floating tips and highlighted buttons, covering the basic mechanics and controls (for cosmetic things, only pointing to the Display button). Asked first, the owner chose: each map under 100 hexes; guided, then free (only the highlighted action works, and the last battle is open); a very prominent place inside How to play rather than a new menu button; and no lesson on castles, flying or big figures, which the end leaves to How to play.
- [x] Six lessons, each playable on its own: look around and move; attack; close combat and squads; the ground; a full round; and a first battle, with a draft of 300 points against an Easy CPU
- [x] A tip floats beside what it is about, with an arrow: a button, which gets a pulsing gold ring, or a hex or a figure, which glows on the board. It follows as the camera turns, and hides while an attack is shown
- [x] In the guided lessons anything but the step's own action is refused, and the tip gives a shake. The camera is always free; a step about looking can be skipped, as not every mouse has a wheel to press
- [x] The dice of the guided lessons are arranged so that each roll shows what its tip explains (a block, a miss, a slip on ice); the last battle's are not. The tips explain skulls and shields but never the chances
- [x] How to play opens on the tutorial until every lesson is finished, with a check mark by each finished one. A new player is offered it once on the main menu
- [x] A lesson is never saved and does not touch the unfinished game or the saved ones. It cannot be started over another game
- [x] No rule, card or map of the game changed, so saves and online games are not affected
- [x] Tests: `tutorial.test.ts` plays every guided step by the rules, so a change that breaks a lesson fails, and the last battle to its end; a new browser test, `tutorial`, plays the lessons on screen

### Advanced lessons (#154)
After seeing the tutorial, the owner asked for the lessons it had left out, on castles, flying and big figures, as playable scenarios of their own.
- [x] Three lessons under **Advanced lessons**, below the tutorial's in How to play, to play in any order. Each is guided first, as the tutorial's are, then ends in a small battle against an Easy CPU with both armies already in place
- [x] **Storm the castle:** over the wall by ladder, breaking the gate and running in under the arch; then a siege, with the gate half broken
- [x] **Take to the air:** up a crag and down again without harm, shooting from above, and taking off from an enemy's side; then an army that flies against one that walks
- [x] **Big figures:** steering a figure on two hexes, choosing which way it stands, riding enemies down, and the Siege Walker's stomp; then cavalry and Old Rootback in a stampede
- [x] The maps stay under 100 hexes, the tips never give odds, and nothing is saved, as in the tutorial. No rule, card or map of the game changed
- [x] Tests: `tutorial.test.ts` plays their guided steps by the rules too, and a new browser test, `advanced`, plays them on screen; it shares its helpers with `tutorial` (`e2e/lib/lessons.mjs`)

### No browser menu during a game (#158)
The owner saw the browser's right-click menu come up now and then while right clicking to attack or dragging to move the camera.
- [x] The cause: the menu was kept off the board only. A right click that landed on a panel, or a right drag that ended over one (Windows opens the menu as the button comes up), still opened it
- [x] While a game is open, from the draft to the last screen, the menu stays shut over the whole page (`browserMenu.ts`). Boxes a player types in keep it, for paste, and so do the main menu and the lobby
- [x] Tests: `full-game` right clicks a panel during a game

### Readable cards (#156)
After a full online game against another person, the owner noted that the cards were too small during the draft, that the cards on the table should show their real text, that glyphs should say whether they affect one figure or all the figures on an army card, and that the points in the top bar needed a tooltip.
- [x] The draft lays its cards out larger: three across in most windows (at 1920 by 1080, 413 pixels wide, up from 233). After trying it, the owner asked for a choice of size as in the unit gallery: **Size** is Small (five across), Medium (three, the default) or Large (two), fewer in a narrow window and more in a very wide one, and the browser remembers it. The gallery and the draft share the control (`ui/CardSize.tsx`) and each keeps its own choice
- [x] The card read at the side is up to 530 pixels wide, up from 300. A click on it opens it larger still
- [x] The cards on the table are painted with everything the screen's card has: the real rules text, wrapped as on the card, in the card's own lettering, at a finer resolution. Before, ability names had plain lines under them in place of the text (`scene/cardTexture.tsx`)
- [x] A stat glyph now lies over its card's lower right edge, as it would have covered the end of the text
- [x] Each glyph carries a label in the Glyphs tab, How to play and RULES.md: "Army card", "Destroyed figures" (Resurrection), "One figure" (the two traps) or "Initiative roll" (the Herald). The owner set the words: "army card" always means every figure on that card, and anything that reaches fewer says "figure"; every glyph's text follows it. The glyphs in play list what they give. The Glyph of Resurrection's text now says that it also brings back a squad's lost figures. How glyphs play has not changed
- [x] Every ability on the 64 army cards was read against what the engine does, and 30 were reworded to the owner's words: "its unit's next turn" is now "its army card's next turn", "its squad" is "its army card", and "an enemy" that is one figure is "an enemy figure". Bonuses that count only figures of the same card (Shield Wall, Swarm Bite, Salvage Protocol) now say so. Only words changed: the cards play as before
- [x] Pointing at a score in the top bar shows the points won and lost, where they come from and how the game ends, and pointing at the point goal ("first to 230") says what reaching it does
- [x] Tests: `glyphs.test.ts` holds each glyph's words to its scope and numbers; `content.test.ts` keeps vague words ("unit", "an enemy") off the cards; `full-game` checks the score's tooltip and the draft's card sizes, and `saves` the point goal's tooltip
- [x] A server test of the CPU's answers failed in CI in about 1 random game in 15, when the CPU had just attacked: the server waits for everyone to watch the attack, and the test never said they had. It does now

### Move warnings, Grapple Line and token order (#157)
The owner played a full online game against another person and sent notes. Three of them are here: better warnings for tiles that draw a passing strike and for special tiles, with a click to confirm; an attack after Proxima's Grapple Line; and tokens placed in order when few unit cards are left.
- [x] The rules now work out everything a move could set off (`moveRisks` in `game/risks.ts`): each passing strike and whether it comes from leaving an enemy or from another step beside it, each fall, each hex of lava or ice, water and swamp that stop the move, swamp at its end, and an enemy with Lurk beside it. Before, only passing strikes, falls, lava and ice were marked, with no word of which. A figure that a terrain cannot harm or stop gets no warning
- [x] A tag by the hex says in plain words what may happen, never how likely it is, and the dangerous tiles and the enemies that would strike are tinted orange
- [x] A risky move takes a second click on its hex. The first only asks; Esc cancels, and another hex may be picked instead. A figure dragged onto a risky hex goes back and asks too. The orange outlines ring exactly the hexes that ask; every other move still takes one click
- [x] Proxima's Grapple Line comes before her attack: after the pull she may turn and make her normal attack, but not move or pull again. The owner then asked for the same on Gulpmaw's Tongue Lash, the same ability by another name. Both stay at 105 points: the balance model puts them at 103 and 107 (it does not count the extra attack), and over 62 games between CPUs with the same armies but for Gulpmaw's old and new card, the new one won 28 and the old one 34. A CPU pulls and then attacks
- [x] A player with fewer living units than tokens places 1 before 2, 2 before 3 and so on, so the highest numbers stay off; the X can go on once the 1 is down. The rule is an option (`tokenOrder`) that new games set; older saves choose freely, as before. The token panel greys out the numbers that cannot go down yet
- [x] The tutorial's steps on passing strikes, water, ice and taking off now ask for the second click, and How to play and the Keys tab explain it
- [x] Tests: `risks.test.ts`, `moveWarnings.test.ts`, and new cases for the tokens, the pull and the CPU; the `tutorial` test checks the warning, the second click, a drop that asks and Esc

### The arrow and pings online (#155)
From the owner's notes after a full online game against another person.
- [x] Both players see the red arrow over the active figure. Which figure is chosen was known only to the acting player's own screen; it now goes to the others as a small message outside the game (`chosen`), so the arrow and the yellow ring follow each choice, for spectators and after a reload too
- [x] A new ping animation. The old one was an arrow that flew in and was gone in half a second. Now a crystal in the player's colour drops onto the spot with a trail of light, springs back to hover while three ripples spread over the ground and a few sparks fly, then rises away, in about two seconds. Low leaves out the trail and the sparks, and reduced motion only fades it in and out
- [x] It plays from its beginning on a slow computer too: its time starts once its first frame is drawn
- [x] The choice, pings and "finished watching" are sent only once the player is in their seat. Sent sooner, while coming back after a server restart, the server's refusal would have put the player out of the game; `online` now restarts the server on the host's turn, which caught it
- [x] The protocol gains a message, so the game and the server must both be updated, as after any protocol change. No rule, card or map changed, so saves are not affected
- [x] Tests: the server's tests check who may choose, who is told and when it is forgotten; `pings.test.ts` checks that the motion never jumps; `online` checks that both screens have the arrow over the same figure at every action

### An icon and a name for special attacks (#159)
The owner asked for a new icon in the attack intro when a special attack is made, beside the sword and shield and the bow, with the ability's name floating over it in the loading screen's gold lettering. Shown four in the game, the owner chose a starburst over a flaming sword, a lightning bolt and a star in a gold hex.
- [x] An attack made with an ability (Arc Lightning, Fire Breath, Circle Cut, Mortar Barrage, Satchel Charge, Life Tap and the rest that roll attack dice) shows a gold and white starburst in a gold ring, whether from range or in melee. An ordinary attack keeps its icon
- [x] The ability's name, as on the unit's card, stands over the icon in Cinzel Decorative and the title's gold. It flashes white-gold once as it appears, then cools; under reduced motion it does not flash. It shows at both graphics qualities and takes no extra time
- [x] The name stays on the icon however the camera is tilted, and both come down the screen when they would sit behind the title at its top
- [x] The icons moved out of `FightFx.tsx` into `scene/fightIcons.ts`, with the lettering
- [x] The owner then asked for the same for the specials that roll no attack dice, so that players see what is happening on the map. Hurl, Quake Stomp, Lantern Gaze, Mind Tether, Constrict, Grapple Line, Tongue Lash, Fae Step, Bonecall and Call to Arms now open with a two-second intro too: the camera frames it, with the auras, the arrow, the starburst and the name. Before, they had none
- [x] Used on a friend (Fae Step, Bonecall, Call to Arms), it is gold in place of red and blue. Quake Stomp and Call to Arms, which go out all round, have no arrow, and light up everyone they reach. Quake Stomp's ring of dust, drawn in #112, now plays: it waited for an attack roll that a stomp never makes
- [x] Until the intro ends nothing gives the result away: figures stay where they were, then slide to where they were pulled or thrown, change sides or come back, and the d20's result comes after
- [x] Online these count as shows, as attacks do: everyone sees them to the end unless all skip, and a CPU waits for them (`opensShow` in `packages/content/src/shows.ts`, which the screens and the server share)
- [x] No rule or card changed, so saves play as before. The rules' and content's sources changed (Call to Arms's event names the squad), so the game and the server must both be updated
- [x] Tests: `fight.test.ts` checks what the intro shows for a special with and without attack dice, and `shows.test.ts` which commands open a show

### Wildlands Beasts (#160)
The owner asked for a faction of wild animals, with a polar bear hero and an animal from each of the seven continents, and few or no ranged units. The animals were chosen first, then which are heroes, then each card was approved, changed or sent back.
- [x] Eight units, for 72 in 9 factions. Heroes: Hrimgar, the Pale Hunter (polar bear, the Arctic), Tembara, the Matriarch (elephant, Africa) and Quillara, Shadow of the Canopy (harpy eagle, South America). Squads: Silentstripe Tigers (Asia), Saltjaw Crocodiles (Australia), Thornwood Boars (Europe), Thunderplain Bison (North America) and Emperor Penguins (Antarctica)
- [x] The owner's changes: Hrimgar has 4 Life, 4 Move and Height 7; Quillara and the Boars are Height 3, and the Boars have 4 Move; the Crocodiles have 2 Move on land and 4 in water (Swimmer, a trait that does not count as their ability, like Flying)
- [x] Eleven new abilities ([RULES.md](RULES.md), section 11): Sea Ice Hunter, Blood Scent, Herd Mother, Back to the Perch, Carry Off, Pounce, Swimmer, Death Roll, Spiteful Tusks, Stampede and Huddle. Tembara's Trunk Toss is Hurl by another name. The turn now keeps where each figure started (`startedAt`)
- [x] Carry Off, as the owner set it: it takes the place of Quillara's attack, it and Back to the Perch cannot be used in the same turn, and the player chooses where the enemy is set down. On the play screen the player picks the enemy, the landing, then an orange hex beside it. It opens with the starburst and its name, as every special does (#159); the two figures stay where they are until that ends, then fly
- [x] A saddle brown card theme with a paw emblem; a drawing, a classic and a detailed model for every unit; tufts and stones on their bases. The animals keep their natural colours, leaning a little to the player's in player colours
- [x] The owner's rule for every figure: tusks and horns are gear, like weapons, so they are no part of the hit zone. That covers Tembara, the Boars and the Bison, and seven older units: Lady Asagiri (her helmet's horns), Ashfang Oni, Cinderjaw, Old Rootback, Ruinmaw Orc Raiders, Marrowcoil and Grubnak. Horns no longer count towards Height, so Lady Asagiri, the Oni, Marrowcoil and Grubnak stand a little bigger, their horns above it
- [x] The faction is all melee, the one exception to "every faction has ranged units". The roster is now 32 heroes and 40 squads, 32 ranged and 40 melee. Points follow the balance model (0.99 to 1.10 of its suggestions)
- [x] The CPU drafts and plays them, with run-ups for Stampede, Pounce and the flight back. It does not use Carry Off, as it does not use Wings of Refuge
- [x] No older card, rule or map changed. The seven older units' hit shapes did, so a saved game with hit zones that has one of them may see its line of sight change and replay differently
- [x] Tests: `abilities-wildlands.test.ts`, the content, model and hit shape tests, and `saves`, which plays Carry Off on screen from a save file it writes

### New sounds: swamp, healing, specials, blocked attacks and gates (#161)
The owner asked for a splash on water and swamp, a burning sound on lava, a sound as a special ability's intro begins, and ideas for others, chosen from recordings in open libraries rather than made for the game. The options were offered on a page to listen to, beside the sounds in the game, in three sets: the owner found the second too short and simple, so the third layers longer recordings, with a little echo.
- [x] Swamp has a sound of its own, a splash into mud; it shared water's splash before
- [x] A figure that heals or comes back from the dead has one, a warm glow. It plays as the green motes rise, once the attack's or special's show has ended, and whatever the graphics quality
- [x] Water keeps its heavy splash and lava its fireball: the owner preferred them to the other options
- [x] Every special ability opens with a sound of its own: power gathers, then strikes 1.25 seconds in. If it also attacks, the sword or bow follows half a second after it begins. Skipping the intro fades it out
- [x] An attack that hurts nobody rings off a shield, once the dice have told the result
- [x] A castle gate has a heavy blow and a creak when it is struck, and splintering timber when it breaks, in place of nothing
- [x] Fixed on the way: a gate that was struck floated "0" and a glint whatever its wounds; it now shows its wounds and throws splinters
- [x] A sound file made from several recordings lists each of them in the Credits panel (`with` in `soundEffects.ts`)
- Declined: sounds for a slip on ice, a hard fall and a flyer taking off
- [x] Tests: `soundEffects.test.ts` checks each terrain's landing sound, and that every file is listed and credited; `fight.test.ts` which sound each result makes, a gate's included

### Liquid held in by the ground (#162)
The owner asked that water, lava and swamp never stand higher than the ground beside them, since they are liquid.
- [x] A new map rule ("spill"): above the first level, water, swamp and lava need solid ground or more liquid at their own level on every side. Terrain says whether it is `liquid`; ice is solid and is left alone
- [x] Random battlefields: more than a third of them (67 of 180 tried) had a pool standing proud of the ground beside it. Each pool now lies level and sinks to the lowest ground round it. A map number whose pools were already held in still makes the same map; the others change
- [x] Premade maps: Riverbend's lava vent, and the lava, swamp and pond of the Proving Grounds, are sunk one level, flush with the ground
- [x] The map editor lists such a pool as a problem, and "Fix problems" removes it. A player's own map that has one cannot be hosted online until it is fixed
- [x] Saved games keep the map they were made with, and one with a raised pool can still be continued, online too
- [x] The rules and content changed, so the game and the server must both be updated
- [x] Tests: the rule and its fix in `editor-tools.test.ts`, pools on 75 random maps in `generate.test.ts`, the server's check for new games and saves, and a raised pond in the `editor` browser test

### Quicker, clearer initiative (#163)
From the owner's notes after a game against three CPUs: roll everyone's initiative dice together, keep the result up longer with more players, and list the players from highest to lowest. On seeing it, the owner chose that turns follow the rolls too.
- [x] **Turns go from the highest initiative roll to the lowest** (`turnOrder: "rolls"`, in every new game). Before, only the highest roll counted, and play then passed to the left by seat. Every tie is now rolled off, not only one for the highest. The draft's roll-off is as it was
- [x] On one device every player's d20 is thrown at once, people's and CPUs' alike; they were thrown one by one. Online they already were, once everyone had rolled. A tie still throws only the tied dice again
- [x] The result stays up 1.5 seconds for each player (3 seconds for two, 6 for four, 9 for six); it was 2.6 seconds for any number. **Continue** still closes it sooner
- [x] Once the dice are down the players are listed in one row, highest first from left to right, each with their roll underneath, in the show and the result strip; the log lists them in the same order. The owner preferred the row to a list, which made the window too tall
- [x] A tie-breaker only decides which of the tied players stands before the other: both keep their first roll in the row, and the log has every roll ("18 then 9"). While the dice roll the row stays in seat order, so it gives nothing away
- [x] The line under the dice that said who goes first, second and so on is gone, as the owner asked
- [x] With Dice rolls off, the result strip stays 5 seconds, or 1.5 seconds a player if that is longer
- [x] Online, a CPU waits until the longer result has gone before it acts (`initiativeTime`)
- [x] Older saves leave the option out, keep the order by seat and replay as before. The rules and content changed, so the game and the server must both be updated
- [x] Tests: the turn order, new and old, in `engine.test.ts`; the list and the times in `initiative.test.ts`, and the order on screen in `full-game`

### CPU shooters keep back (#166)
After a game against three CPU players, the owner noticed that they tend to rush their ranged figures forward rather than keeping them back and on high ground. Measured in games between CPUs with four armies, more than half of the moves their shooters made (57%) ended where an enemy fighter could charge them next.
- [x] The causes: a CPU counted little of a charge's danger when the enemy could as well strike another figure, it did not know that a shooter caught in a fight can no longer shoot past it, it measured the way to the enemy on foot even when it could already shoot, and it had no notion of standing behind its own fighters
- [x] A shooter now stays out of reach of enemy fighters, and behind its own, unless a good hill or a good shot makes up for it; it makes more of high ground; and it stops coming closer once it can shoot. The longer a unit's Range, the more this counts (wholly from Range 6), and the behaviors and Easy still differ
- [x] From round 6 to round 10 this fades out: at first, careful armies of shooters waited for each other, and a battle to the last army took about twice as many rounds. It now takes a little longer than before (a median of 20 rounds, from 16, between two Defensive CPUs)
- [x] Played against the old CPU, both ways round, on maps not used to choose the numbers: with four armies, 40% of shooters' moves end within a charge (from 57%), 10% next to an enemy (from 16%) and they shoot from further off; it won 8 of 16. With two armies it won 17 of 28, and lost 32% of its shooters, from 50%
- [x] The rules, cards and maps did not change, so saved games replay as before
- [x] Tests: in `cpu.test.ts`, shooting from beyond a charge, staying out of one unless there is a hill, staying behind a fighter, and two armies of shooters that fight to the end

### Glyphs nearer the middle (#167)
After a game against three CPUs, the owner asked that glyphs cluster a bit towards the middle of the map, and never lie in a start zone or within 3 hexes of one.
- [x] A new rule option, `glyphPlacement: "middle"`, that every new game takes. No glyph lies within 3 hexes of a start zone, as grown to fit the armies, and a hex is likelier to get one the nearer it is to the middle. Older saves leave it out and replay with their glyphs where they were
- [x] Measured on every premade map with 500-point armies deployed: all 11 glyphs always fit. With the usual 4, a glyph lies about a third nearer the middle than before (6.3 hexes from it on the Proving Grounds with two players, down from 8.6)
- [x] They still keep 3 hexes apart where there is room. Riverbend, and the Proving Grounds with six players, are too tight for that with all 11, so there some lie closer together
- [x] Both numbers are tuning (`zoneGap` and `middlePull` in `TUNING.glyphs`)
- [x] Fixed on the way: two careful CPUs could wait for each other for dozens of rounds, wherever the glyphs lay, because the last move's worth of ground to the enemy counted for nothing to them. After round 12 it counts more each round, and every CPU presses harder (`closing` and `pressing` in `packages/cpu/src/turn.ts`). Of 100 games between two Defensive CPUs on Twin Fords, 11 went past 30 rounds before the fix and none after. Nothing changes before round 13
- [x] The rules and the protocol changed, so the game and the server must both be updated
- [x] Tests: `glyphs.test.ts` (the gap, the lean, older games) and `glyphPlacement.test.ts`, which lays all 11 on every premade map with as many players as it hosts

### CPU turns easier to follow (#165)
After a game against three CPUs the owner found it hard to keep track: everything happened faster than they could read it or find the units. They asked for a pause, a camera that follows the CPUs, attacks that stay in view while the dice roll, results that stay up longer, and what the CPU turns setting does.
- [x] **Pause CPUs** in the round bar, or K: the CPUs do nothing while the player moves the camera and reads cards. What a CPU had pointed out stays up, and shows a second more once they go on. Online (chosen here, as the request did not say) any player may pause them for everyone and any may resume, so nobody who leaves can stall the game
- [x] **Camera follows each CPU figure** under Display, on by default: the camera goes to each figure a CPU acts with, with the pan, rotate and zoom the player has ticked, and the CPU waits a second more before that figure's first action. This replaces the older rule that a camera moved by hand was left alone for the rest of the CPU's turn; with the box unticked the camera never moves for a CPU's figures
- [x] **Camera shows attacks and specials between CPUs** under Display, on by default. An attack or special that a person's figures make or take always brings the camera
- [x] An attack's auras, arrow and icon stay on the board until the wounds float up. With dice only, the picture slides up so the fight stands clear above the dice
- [x] Two sizes of the full dice scene, as the owner set it: it fills the screen of a person whose figure attacks or is attacked, and is a small dice board at the bottom, with the fight in sight above it, on everyone else's. So a fight between CPUs is always on the small board; online, when one person attacks a CPU the other people see the small board, and when two people fight both have the full screen. On a shared device any person's fight fills the screen
- [x] An attack's result stays up 6.9 seconds, 3 more than before; a click still skips it. The server gives people longer to watch before a CPU goes on
- [x] The pace is **CPU turn speed** under a **CPU players** heading, still Slow, Normal and Fast (the owner's choice over a new name), with a line saying what each does
- [x] The protocol changed (`pauseCpus`, `cpusPausedBy`, `follow`), so the game and the server must both be updated. No rule changed: saved games replay as they did
- [x] Tests: the server's pause and the longer wait in `apps/server/test/cpu.test.ts`; the pause, both camera boxes and the fight in sight above the dice in the `cpu` browser test

### The Siege Walker Atlas on four legs (#169)
The owner asked for the Atlas to be a four-legged walker: another leg in front and behind, and the legs bent the other way, so that it looks like a spider-like robot.
- [x] Four legs, one on each hex of its base, each rising from under the hull to a high knee and then reaching down and out to a clawed foot. The two old legs bent backwards at the knee and stood on the side hexes only
- [x] The hull sits higher to make room, with the flank guns a little higher on it; the badge moved from the hull, where the front leg would hide it, to the front shin
- [x] The same Height, base and card. Some rounder parts (gun barrels, exhausts, the window's frame) have fewer faces, so the figure stays within 3,000 triangles at High
- [x] The hit shapes were written again, so line of sight to the Atlas, and past it, changes a little in games with hit zones: there are legs in front and behind, and more open space under the hull. The content changed, so the game and the server must both be updated
- [x] The card art is as it was, with two legs

### Big figures move by any hex of their base (#164)
In a game against three CPUs the owner's Pyroth stood at the edge of the board with a wall beside him and Dame Rowena at his back, and could do nothing at all. A first version let a big figure turn right about for 1 Move; the owner then asked for more: turning on the same hexes must be free, a big figure should move by carrying any part of its base towards free hexes that hold it, and figures of more than 2 hexes felt clunky.
- [x] Any hex of the base may lead a move: it walks as a single-hex figure does, and the rest swings and slides round it for free. The same hex leads all turn; with free turns, changing ends would otherwise be free walking (`game/bigWalk.ts`)
- [x] Turning round on the hexes it covers is free and not a move, at any time until it attacks. No big figure can be stuck with nothing to do
- [x] Higher ground under the base is paid for once a turn, by its height above the leading hex. The base never passes over enemies or scenery, but for a low wall
- [x] The owner's terrain rules: water and swamp stop a big figure, and ice is rolled for, only when its whole base is on them; any hex on lava means a roll, one for each step
- [x] Measured at random places on the nine premade maps, next to an enemy: figures on 2 by 2 hexes cover about 50% more ground in a move (Tembara 62 hexes, from 41), Marrowcoil 41% more and figures on 2 hexes 10 to 20% more, and none was stuck (Tembara was, twice in 36). It works out no slower than before
- [x] On the play screen a click picks any hex for the figure to cover, and R which way it faces. R with the pointer on the figure turns it where it stands, then a click makes the turn. The path is drawn along the leading hex's way, and the figure hops as its base goes
- [x] CPU players use it all; the Big figures lesson, How to play and the keys list explain it
- [x] A new rule option, `bigMoves`, for new games only: saved games play and replay as before, with the front hex leading. The game and the server must both be updated
- [x] Tests: `big-walk.test.ts` for the rules, `big-moves.test.ts` for every big unit on every premade map (each move offered is one the rules take, at its cost and with its dangers), a CPU with an enemy at its back in `cpu.test.ts`, and turning with R and a click in the `saves` browser test

### One of each unit, a smaller bonus from behind, glyph text and American English (#168)
Four items from a list of feedback after more games; the others on the list are separate pull requests.
- [x] Each unit, unique or common, can be drafted only once in a game, in a hot-seat snake draft and quick battles as it already was online, so no two armies share a unit and no army has two of one. A new rule option, `draftPool: "once"`; the draft screen says so, and a taken card shows who has it
- [x] A consequence to know: with One faction per army on, a faction has only 8 units (765 to 1,015 points), so an army may run out of units before a large budget is spent, and two armies of one faction share those 8
- [x] A strike from behind rolls 1 more attack die, down from 2. A new rule option, `behindBonus: "low"`; the number is `behindBonus` in the tuning, and games saved before roll its `oldBehindBonus`
- [x] The name on a glyph's face ran over the hex's lower edges. It is now in two lines, "Glyph of the" and "Bulwark", higher up where the hex is at its full width, each centered and sized to fit, with the art a little smaller above it (`glyphFace` in `scene/Table.tsx`)
- [x] American English in all text for players: color, gray, center, toward, canceled, "look around", "right away", "checked". Cards and maps too, with no change to what any of them does. `wording.test.ts` reads every string in the sources, the cards and the maps and fails on a British spelling; code comments and the other docs were left as they are
- [x] The Sunburnt battlefields of the random maps are named Sunbaked; a map number still makes the same map
- [x] More music and a rebalance of ranged against melee are on the roadmap for later (PLAN, Next)
- [x] Saved games play and replay as before. The rules and the protocol changed, so the game and the server must both be updated
- [x] Tests: `setup-phases.test.ts` (the draft, and older games), `facing.test.ts` (both bonuses), `wording.test.ts`

### Big figures go as far as their Move (#170)
In play the owner's Siege Walker Atlas, with Move 3, was offered hexes 5 away. Since #164 a move counted only the steps of the hex that leads, and the rest of the base swung out ahead of it for free. The owner asked that his base go as far as his Move and no further, with a free turn only changing which end gets there.
- [x] No hex of the base ends further from where the base stood than the Move: a move costs 1 for each step of the hex that goes furthest, round whatever bars the way (`reach` in `game/bigWalk.ts`). Climbs, slow ground and lifting the base over high ground cost what they did, and are added to that
- [x] Turning round on the same hexes is still free at any time, and everything else from #164 stands: any hex may lead, and the terrain rules are the same
- [x] Flying big figures (Cinderjaw) and the Silentstripe Tigers' Pounce had the same fault, and count to the furthest hex they land on
- [x] Measured at 72 places on the nine premade maps: Atlas covers 34 hexes in a move, from 53, and never one more than 3 away, from 5. Working it out takes about as long as before
- [x] `bigMoves` has a new value, `"wholeBase"`, for new games. Saved games keep the movement they began with and replay as before. The game and the server must both be updated
- [x] Tests: the reach of each kind of base, on foot, flying and leaping, turned round and in pieces in `big-walk.test.ts`; every big unit on every premade map in `big-moves.test.ts`

### A clearer combat dice screen (#172)
From the owner's notes after more play: show how long an attack's result stays up, show bonus dice on the dice screen, show the dice of Volatile Core and the like, and fix the initiative row, which kept showing the first roll after a tie-breaker.
- [x] The bar that runs down under the initiative result now runs under each attack's result too (6.9 seconds a roll), in all three sizes of the show
- [x] **Bonus dice** as a number on each unit's card, red for attack and blue for defense: what the roll gained or lost against the card from high ground, cover, glyphs, a strike from behind and abilities, in one sum, and nothing when there is none. The owner chose the cards from four mock-ups (the others: over the tray, over the figures, beside the line of results). With dice only, which has no cards, the badges sit in the tray's top corners
- [x] **Volatile Core, Quake Stomp, Searing Hide and Trample** throw their defense dice in the tray. Everyone who rolls for one use rolls at once, and each is named under the tray with their die and their wound. Before, only the log told what came of it. Trample (Old Rootback, the Brass Hussars) opens with an intro of its own, as a passing strike does in a move. With Dice rolls off, the dice panel lists them
- [x] A player who tied for initiative shows every roll, the tie-breaker in bold ("15 then **19**"), in the show and the result strip. Players are still listed in turn order, so a low tie-breaker may stand before a higher single roll; the first roll beside it says why (#163 showed the first roll only)
- [x] Fixed: the full scene opened with its picture about a twelfth too small and off to the left, as it was measured while it zoomed in
- [x] No rule changed and saved games replay as they did, but the events did (`abilityUsed` carries `defense` and `wounds`), so the game and the server must both be updated
- [x] Tests: the dice in each ability's event (`packages/rules/test`), the order of throws in `shows.test.ts`, `rollTotals` in `initiative.test.ts`, the bonus numbers and Trample's intro in `fight.test.ts`, and the bar in the `full-game` browser test

### The attack arrow and shots (#171)
Two of the owner's feedback items: the curved red arrow of an attack cut into the models at both ends, and a shot that followed its curve was hard to see.
- [x] The red arrow starts a little above the attacker, whatever it holds up (`crown` in `scene/FightFx.tsx`, from the hit shapes), and comes steeply down to a little above the target's head (`brow`). A first version hovered over the target's lance too and came in at a slant; the owner saw it seem to point at the figure behind. The tip of its head, not the middle, marks the end, and the gap grows with the line's width when the camera is far back
- [x] Every shot flies straight from the attacker's body to the target's, under the arrow: arrows, bolts, bullets, lasers, magic, blades, spores and embers. The arrow still fades while the shot flies
- [x] Mortar Barrage and Lobbed Grenade keep a curve, below the arrow: they reach figures behind a hill or a wall, and a straight shot would go through it
- [x] The bow, the sword and shield or the starburst floats above the arrow, never on it
- [x] A figure destroyed by an attack keeps its hit shape until it leaves the board, so the token view no longer changes it to a plain token
- [x] Nothing in the rules changes. Tests: the arrow's height and each path in `shots.test.ts`

### CPU players use their specials, and the defensive one comes out (#173)
After more games against CPUs the owner asked whether they use their figures' special abilities, for ranged figures not to move for the bonus for striking from behind, and for a defensive CPU that does not sit near its start zone for much of the game.
- [x] Measured first, in whole games between CPUs with armies full of specials: most were used, but never Carry Off, Fae Step, Wings of Refuge or Constrict, and the CPU misjudged Charge (it did not see the extra die), Steady Aim and Twin Cannons (it did not see what moving costs)
- [x] All of those are used now. Quillara drops enemies in lava or beside her own side's fighters, Queen Ilyth swaps fighters to the front or out of trouble, and Solenne takes a friend along. A CPU is now and then in the mood for a special action even if a plain attack should do a little better, so the gambles are seen too
- [x] Abilities tied to a place count: swamp, ice, forest and lava that a unit's ability works on, wounds healed as the turn ends, friends near enough to help, and a squad held back for its Spawning Pool
- [x] Shooters got no credit for striking from behind before this either (#166 and the rules see to that), but they walked up close for no gain and often ended at an enemy's back. With an enemy to shoot at, coming nearer than 5 hexes now costs them. In test games between ranged armies, shots from behind within 3 hexes after a move fell by two thirds
- [x] The defensive CPU moved its figures far fewer hexes than their Move and bunched them, as the owner saw. Measured: with the enemy a move or two from being struck, each of its figures came nearer by only a quarter of its Move a turn, and a third did not move. Each stopped just outside the enemy's reach as if it were alone, and a squad's first figure waited for the others. Now friends near enough to strike back make a place less dangerous to it, and a squad follows whoever leads. Its figures come nearer by half of their Move, one in seven stays put, and the army stands further apart
- [x] A first version gave more turns to units still at the back, for every behavior. The owner had not meant that, so it was taken out
- [x] Strength, over pairs of games with the sides swapped: the new defensive CPU won 14 of 30 against the old one, with 1 drawn, and 30 of 60 against a balanced one, with 1 drawn. A bolder version came further forward and won only 20 of 60, so it was not kept. Games to the last army end sooner than before; two healers left alone can still keep each other alive, which the owner has put off
- [x] What a CPU is about to do is said right: a special action is named ("Queen Ilyth uses Fae Step on Dame Rowena", no longer "attacks"), and so is a figure carried along
- [x] `turn.ts` was split: `places.ts` (what a place is worth), `specials.ts` and `haunts.ts`. No rule changed, and saved games replay as they did; the defensive behavior's description changed, so the game and the server must both be updated
- [x] Tests in `cpu.test.ts`: keeping off an enemy's back, lava for Carry Off, Fae Step, Wings of Refuge and Constrict, Twin Cannons, and a defensive army that uses its Move
