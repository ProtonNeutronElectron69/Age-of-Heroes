# Age of Heroes: Rules

This is the working rules specification. The rules engine (`packages/rules`) implements what is written here. Numbers marked *(tunable)* live in data files and may change during playtesting. Items marked **Assumption** were decided by default and are open to change.

## 1. Overview

Age of Heroes is a turn-based tactics game for 2 to 6 players. Each player commands an army of heroes and squads drawn from every era and genre, fighting on a 3D battlefield built from stacked hex pieces.

In short:
- Each unit card has Life, Move, Range, Attack, Defense, Points, traits and abilities.
- Armies are drafted within a points budget: a snake draft on one device, an open draft online.
- Players score points for enemy figures they destroy and lose 0.8 of the points of their own that fall; the best score wins when one army is left, at the round limit or at the point goal.
- Higher ground gives combat bonuses, long drops cause falling damage, and a figure cannot climb a single step taller than its Height.
- Line of sight is a strict 3D check, and other figures block it. The attacker must see at least a fifth of the target's body; shields and weapons block the view but cannot be hit.
- Figures next to enemies are engaged and draw passing strikes when they leave, or when they keep moving beside them after one free step (zone of control).
- Figures face a way: an attack needs its target in front of the attacker, and a melee attack from behind rolls 1 more attack die.
- Every unit has special abilities, and terrain has its own effects.

## 2. Unit cards

Every unit has one card.

Left panel (identity and synergy tags):
- **Faction**: the warlord or ideology the unit fights for.
- **Unit type**:
  - *Unique Hero*: a named single figure. Abilities that take control of a figure, carry it off or destroy it outright do not work on it.
  - *Common Hero*: a generic single figure.
  - *Unique Squad*: a named group of figures, with the same protection.
  - *Common Squad*: a generic group of figures.
- **Species**, **Class**, **Personality**: tags that abilities can refer to, for example "all friendly Disciplined units get +1 Defense".
- **Size and Height**: a category (Small, Medium, Large, Huge) and a number (for example Medium 5, Huge 9). Height is the figure's height in terrain levels. It limits climbing, sets falling thresholds, sets the height of its eye for line of sight (and, in games saved before hit zones, how tall the token is that others see), and decides engagement across height differences. Size decides immunity to some abilities (for example, a Small figure cannot pick up and throw a Huge one).
- **Footprint**: the hexes the figure occupies: 1 hex, 2x1, 3x1 or 2x2.

Right panel (stats):
- **Life**: wounds the figure can take; it is destroyed when its wounds reach its Life. Heroes have 2 to 8 Life. Most squad figures have 2; the most fragile squads have 1, and a few tough squads of only 2 or 3 figures have 3 Life per figure.
- **Move**: hexes the figure can travel per turn.
- **Range**: how many hexes away it can attack. Range 1 means melee only.
- **Attack**: attack dice rolled.
- **Defense**: defense dice rolled.
- **Points**: drafting cost.
- **Abilities**: special powers that change or break the core rules.

## 3. The battlefield

### Hexes, levels and pieces
- The battlefield is built from hex **pieces** in these shapes: 1-hex, 2-hex, 3-hex line, 3-hex triangle, 2x2 (4-hex), 7-hex and 24-hex. Pieces are unlimited in the editor.
- Pieces stack. Each piece is one **level** thick. A piece placed directly on the table is at layer 0; a figure standing on top of it is at **elevation 1**. A figure standing on a stack three pieces tall is at elevation 3.
- A piece must be **held up**, as a real block would be. **Assumption.**
  - Its **contact points** are the middle of each of its hexes that rests on the table or on a held-up piece, and the middle of each side where it touches a held-up piece at its own level.
  - Its middle (the average of its hex centers) must sit over the area, or the line, between its contact points. A piece of more than one hex needs at least 2 contact points.
  - A run of pieces joined side by side that cannot stand piece by piece is checked as one body. That is how a **bridge** stands: held at both ends, with its middle on the line between them.
  - So a bridge between two pillars and a roof over a cave stand, but a slab held by two points at one edge, a piece hanging off one pillar, or a 3-hex line balanced on its middle hex does not.
- Every piece must touch the rest of the map, side by side or one on another. A piece off on its own is a problem.
- No **sealed spaces**: an empty space inside the terrain must have a way out to the open air, sideways, up or down. Caves and the space under bridges are open, so they are fine.
- **Liquid is held in**: water, swamp and lava above the first level need something solid, or more liquid, at their own level on every side, so a pool never stands higher than the ground beside it. On the first level a river may run off the edge of the battlefield. Ice is solid and may stand anywhere. Saved games from before this rule keep their maps as they were.
- Pieces that break these rules are problems, and a map with any problem cannot be played.
- Gaps are allowed, so pieces can form **bridges and overhangs**. A hex can have more than one standing surface, for example the water under a bridge and the road on top of it. A figure fits under an overhang only if the room above the surface is at least its Height. **Assumption.**

### Terrain types

Standard terrain has no special rules: **grass, sand, rock, snow, forest**.

Special terrain:

| Terrain | Effect |
|---|---|
| **Water** | Entering water from a hex that is not water or swamp ends the figure's movement (a multi-hex figure's only once its whole base is in it). Each water hex costs 2 move. |
| **Swamp** | Entering swamp from a hex that is not water or swamp ends the figure's movement. Each swamp hex costs 2 move. A figure that ends its turn on swamp rolls a d20: on 1 to 5 it takes 1 wound *(tunable)*, on 6 or more nothing happens. (Games saved before this rule roll 1 attack die against the figure instead, with 0 defense dice, 1 wound per skull.) |
| **Lava** | Each time a figure enters a lava hex, roll a d20: on 1 to 12 the figure is destroyed *(tunable)*. Any hex of a multi-hex figure's base will do. |
| **Ice** | Each time a figure enters an ice hex, roll a d20: on 1 to 10 it **slips** *(tunable)*. A multi-hex figure rolls only when its whole base is on ice. It stops on that hex and can do nothing more this turn: no more moving or turning, no attacks and no special attacks or other abilities it would use (its passive abilities still work). The rest of its unit may still act. If a slip leaves the figure on a hex it was only passing over (another figure is there), it goes back to the last free hex on its path. (Games saved before this rule slip on 1 to 5 instead, and the figure slides 1 more hex in the direction it was moving and its movement ends, though it may still attack. It slides onto the highest surface in that hex that is not above it. If that hex is blocked, taken or off the battlefield it stays where it is. A slide never causes a second slip, but sliding into lava means a lava roll. If a slip leaves the figure on a hex it was only passing over, it goes back to the last free hex on its path.) |
| **Road** | A figure that starts its turn on road, moves only through road hexes and ends its turn on road gets +3 move that turn *(tunable)*. |

Water and swamp form one "wet" group: moving from water into swamp (or the reverse) does not stop movement, but each hex still costs 2.

A figure that starts its turn in water or swamp can keep moving through it, paying 2 move per wet hex.

"Ends its turn" means the end of that unit's activation. Every figure of the unit that is standing on swamp at that point rolls, whether or not it moved. **Assumption.**

### Scenery

Scenery stands on the terrain and fills one hex or more:

| Scenery | Height | Fills |
|---|---|---|
| **Tree** | 9 levels | 1 hex |
| **Ruined wall** | 3 levels | 1 hex |
| **Boulder** | 2 levels | 1 hex |
| **Large tree** | 14 levels (12 in games saved before tree shapes) | 4 hexes (a 2 by 2 block) |
| **Large wall** | 6 levels (7 in games saved before it was lowered) | 3 hexes in a line |
| **Small ruined wall** | 4 levels (5 in games saved before it was lowered) | 2 hexes in a line |
| **Low wall** | 3 levels | 3 hexes in a line; gives cover |
| **Castle wall** | 10 levels | 1 hex; walkable on top (see Castles) |
| **Castle gate** | 10 levels | 2 hexes in a line; walkable on top, a door under it (see Castles) |
| **Ladder** | as high as the face it stands against | nothing: it is fixed upright to the side of a hex (see Castles) |

- No figure can enter or stand on a hex that scenery fills (at that level), except that figures that walk can **climb across a low wall**: entering one of its hexes costs **1 extra move**, and no figure may end its move on it. Trees, the small ruined wall and the large wall cannot be crossed.
- Walls do not make figures engaged: figures on opposite sides of a wall are at least 2 hexes apart.
- Scenery blocks line of sight just like terrain. A short wall or boulder can be seen over by taller figures.
- **Trees** block line of sight as they are drawn: a **trunk** from the ground up to where the leaves start, and a **cone of leaves** from there to the treetop, widest at the bottom. A tree's leaves reach **1.2** from its trunk *(tunable)*, where a hex is 1.73 across, so the leaves of neighboring trees overlap and a ring or line of trees hides what is behind it; near its top a tree narrows, so tall figures may see past it. A large tree is one trunk and cone over the middle of its block, its leaves filling the block across its narrow width. A tree still fills only its own hex: figures stand under the leaves that reach over theirs. (Games saved before tree shapes see a tree as an upright column in each hex it fills, 0.55 across a tree's hex and 0.8 across each of a large tree's, and large trees 12 levels tall.)
- Scenery must stand on terrain and fit under anything above it. Scenery bigger than one hex needs level ground under all of it.
- Flying figures fly over scenery but cannot land on it (see Flying in section 7).

**Cover (low walls):** a figure standing on a hex next to a low wall, below its top, rolls **1 extra defense die** against an attack from range when the line from the attacker to it passes over the wall. An attack from a neighboring hex is not from range and gets no cover. Several walls do not add up.

### Castles

Castle walls, gates and ladders are scenery that figures use, not just go around. **Assumption** for all of this section; the numbers in brackets are on the scenery's data and *tunable*.

**Castle walls**
- A castle wall fills one hex and is **10 levels** tall (10). Walls are placed one hex at a time; walls beside each other at the same level join into one wall. Along a wall, a **post** (a squat tower) stands at each end, at each bend or fork, and on every fourth hex of a straight stretch, though not on the hex beside a post at the far end. Posts only look different: they play like the rest of the wall.
- A wall is solid from its foot to its top, like terrain: it blocks movement and line of sight. Its top is ground (rock): the **battlements**, which figures stand and walk on.
- No figure can climb a step taller than its Height, so figures reach the battlements by ladder, from terrain as high as the wall, or by flying.
- **Battlements:** being up on a castle wall or gate gives no defense bonus of its own; a figure there gets the usual higher-ground bonus against a lower attacker.
- Start zones may not hold castle pieces, and the editor's random fill never scatters them.

**Castle gates**
- A gate fills **2 hexes in a line** and is **10 levels** tall (10), with battlements on top like a wall. Under them is a passage **9 levels** high (9), closed by a door.
- A gate **faces** one way (its rotation): the side it faces is **outside**, where its studded side shows; the other side is **inside**.
- **Closed:** a figure may step into the door from a hex inside the gate, at the gate's level, and walk on through it, but **no figure may come in** from outside, and no figure may end its move in the door. Figures bigger than one hex pass too, a hex at a time, each hex entering the door from inside (a figure turning in place may swing a hex into the door only if the hex it turns about is in the door or inside). Any figure must fit the passage: one taller than 9 levels never does. The door blocks line of sight up to the passage's top.
- **Attacking a gate:** any player's figure may make its normal attack on any gate, from either side. The gate is a target of Height 9 on its two hexes: the attack needs range, a melee attack needs to reach (as engagement would), the gate must be in front of the attacker, and some of the door must be in sight. An engaged figure cannot attack a gate (it may only attack the enemies it is engaged with). The attacker rolls its Attack, plus the higher-ground bonus and a Glyph of Fury; abilities do not change it. The gate rolls **2 defense dice** (2), plus the higher-ground bonus if it stands higher. Each wound stays on the gate.
- **Area attacks:** a blast whose landing hex is a door hex or next to one rolls its splash dice against the gate as well (once per gate, the gate's defense as above). Fire Breath burns a closed gate whose door is in its row or stops the flames, if the door stands no higher than the breather's head, rolling its full dice. Quake Stomp shakes a gate next to the stomper: the gate rolls the stomp's defense dice like a figure would, and takes its wound on no shield.
- **Broken:** a gate with **10 wounds** (10) is broken. Its door is gone: its two hexes are open ground under the arch, 9 levels of headroom, that any figure may cross either way or stop on, and line of sight passes through. Figures taller than 9 levels never fit through the passage.

**Ladders**
- A ladder stands on the ground of one hex, fixed upright to the side of the next hex it faces: a cliff of stacked terrain or a castle wall at least **2 levels** higher than its foot, solid all the way up. It reaches the first ground on that side. It fills no space: figures stand at its foot as usual, it never blocks line of sight, and only one ladder stands in a hex.
- A ladder has a **rung every 2 levels** (2) between its foot and its top. Only single-hex figures climb ladders.
- **Climbing:** a rung up costs **1 move** (half the levels climbed), and the step from the top rung onto the ground at the top costs 1 plus half the levels left, rounded up. So climbing a 10-level wall costs 6 move, where climbing 10 levels without a ladder would cost 11, if the figure were tall enough. The Height climbing limit does not apply.
- **Climbing down:** the step from the top onto the top rung costs 1 move, and each rung down costs nothing. A figure climbing down a ladder never falls. (Stepping from the top straight down to the foot of a ladder with rungs is not climbing: it is an ordinary drop, and can fall.)
- **Stopping on a rung:** a figure may end its move on any rung, and climb on in a later turn (or a later piece of the same move). From a rung it can only go up or down the ladder. A figure on a rung stands at that height for line of sight, engagement and height bonuses, and can be attacked there.
- **Holding on:** a figure on a rung **cannot attack or use its abilities**: no normal or special attack, blast, power or attack on a gate, no passing strike at a figure walking away, and no strike from Lurk or Last Stand. Its passive abilities (defense bonuses, auras) still count. At the foot of a ladder or at its top a figure acts as usual.

### Start zones
Each map has up to 6 start zones. The map says which zones are used for each player count, so that, for example, two players start in opposite corners. Start zones do not affect the turn order. Players set up their figures only in their own zone. Start zones may not hold scenery, and a zone that grows at deployment never grows onto scenery. A map can be played by any number of players it has a separate start zone for.

### Glyphs
Glyphs are small hex tiles scattered face down on the battlefield after every unit has been deployed. The game options say how many: none, or 1 to 11 (all of them); new games start at 4, and games saved before glyphs existed have none. There is one of each kind. Each lies on a random open hex of standard terrain, never under a figure or on scenery (a castle's battlements included), and at least 3 hexes from any other glyph where the board allows. None lies in a start zone or within 3 hexes (3) of one, counting the zones as they stand once every army is deployed, and glyphs lean toward the middle of the battlefield: the nearer a hex is to it, the likelier it gets one. On a very small map with no hex far enough from the start zones, fewer glyphs are laid. (Games saved before this rule lay them evenly, anywhere outside the start zones.)

**Picking up**: a figure picks up a glyph by ending its turn on the glyph's hex (a flying figure too): when its unit's turn ends, every figure of that unit standing on a glyph takes it. A figure that stops on a glyph and then moves on, in a later piece of its move, leaves it where it lies. (Games saved before this rule pick a glyph up as soon as a move ends on it.) Its player learns what it is; the other players are only told that a glyph was picked up, until it is used. A held glyph sits off to the side of the board with its player.

**Using**: a player can use any glyph they hold at any time during their own turn, before or after moving and attacking, even with a unit other than the one taking the turn. A used glyph is gone. The number in brackets is tunable (`TUNING.glyphs`). A stat glyph lies face up on the card of the unit it was played on, for everyone to see, until it ends.

In the table, **army card** means every figure on that card; a glyph that reaches fewer says so in figures.

| Glyph | Reaches | Effect |
| --- | --- | --- |
| Glyph of Fury | Army card | Stat glyph: +1 attack die (1) |
| Glyph of the Bulwark | Army card | Stat glyph: +1 defense die (1) |
| Glyph of the Herald | Initiative roll | Stat glyph: +8 to its player's next initiative roll (8), rerolls in that roll-off included. Once that roll is made it is spent, and the unit can take another glyph. It is lost if the unit is destroyed (or the glyph canceled) before the roll |
| Glyph of the Hawk | Army card | Stat glyph: +3 range for normal attacks (3), only on a unit whose card has a Range above 1; special attacks keep their own range |
| Glyph of the Stag | Army card | Stat glyph: +2 move (2) |
| Glyph of Mending | Army card | Heals every wound on one of the player's living units |
| Glyph of Resurrection | Destroyed figures | Brings back the figures one of the player's units has lost: a destroyed unit returns whole and unwounded, and a squad that still has figures standing gets back every figure it lost, unwounded (its survivors keep their wounds). The player places each returning figure, one hex at a time as at deployment, on a free spot within 3 hexes (3) of another of the player's figures on the battlefield, the squad's own survivors included (**Auto place** fills the nearest spots). The unit can be chosen only if all its returning figures fit. A destroyed unit's old stat glyph does not come back; a squad that never left the battlefield keeps its glyph |
| Glyph of Blight | Army card | One enemy unit: a squad takes 1 wound on every figure; a hero loses half the Life it has left, rounded down, but at least 1 |
| Glyph of Undoing | Army card | Cancels the stat glyph on one enemy unit |
| Glyph of the Pit | One figure | A trap: the figure that picks it up takes 1 wound (1) at once |
| Glyph of Doom | One figure | A trap: the figure that picks it up is destroyed at the end of its player's second turn after the one it was picked up in (2) |

- **Stat glyphs** go on one of the player's own living units and boost every figure on that card until the whole unit is destroyed (or the glyph is canceled); the Herald lasts for one initiative roll only. A unit can hold only one glyph at a time.
- **Traps** are sprung when picked up and are not held. Everyone sees what a trap was. A Doom figure's countdown is shown beside the board; only the turns of the figure's own player count. **Assumption.**

## 4. Setting up a game

Game options:
- **Players**: 2 to 6, each in a seat (default 2). Seat order is the "to the left" order: it decides the draft and deployment order after the roll-off, but not the turns (section 5.2).
- **Map** (default Proving Grounds): a premade map, one of the player's own, or a **random battlefield** (below).
- **Army points**: a points budget per player (default 1000; the menu offers 500, 750, 1000 and 1500), any whole number from 50 to 9999, or **no limit**. With no limit, players draft until they choose to stop or their start zone is full.
- **Faction-pure mode** (optional): every unit in an army must share the faction of that player's first pick. There is no extra reward; it is a theme restriction. **Assumption.**
- **Round limit**: none (the default), or a number of rounds.
- **Point goal**: none (the default), or 25%, 50% or 75% of the average army's points *(tunable)*. With neither a round limit nor a point goal, the game goes on until only one army is left (see Winning).
- **Glyphs**: how many glyphs are scattered on the battlefield, from none to all 11 (default 4; see Glyphs).
- **Turn timer**: off (the default), or 5, 10 or 15 minutes for each turn. It does not run on a CPU player's turns. A turn's time starts when the turn begins; when it runs out, the turn ends at once, as if its player had ended it, and the log says so. Taking back a move does not start the time again. Hot-seat, the screen keeps the time; online, the game server does. A game loaded from a save starts the current turn's time again. Games saved before the timer existed have none.

### Playing against the CPU
The players can pause the CPU players at any time (**Pause CPUs**, or K); online, any player may pause them for everyone and any player may let them go on. A pause does not stop a person's turn or its timer.

On one device or online, up to four armies may be led by any mix of people and CPU players, with at least one person. Online, the host adds the CPU players in the lobby; in the draft, where everyone picks at once, a CPU makes no more picks than the person who has made the most, until the people have finished. Every rule is the same for a CPU player: it drafts, deploys, places its tokens and takes its turns with the actions a person has.
- **What it knows**: only what a player in its seat could see. It does not know where a rival's tokens lie or their numbers, which glyphs a rival holds, what a face-down glyph is, or how any dice will fall.
- **Army**: each CPU drafts the kind of army it is given: balanced, melee heavy, ranged heavy, squad heavy, hero heavy or totally random.
- **Behavior**: balanced (weighs each attack against the danger), aggressive (closes in fast and trades blows), defensive (comes forward with care, from high ground to cover), opportunist (hunts the wounded and grabs glyphs), or a surprise, which picks one of them and does not say which. Every CPU seeks high ground and tries to end its moves out of its enemies' sight. Its shooters keep their distance: they shoot from as far as they can, stay out of reach of enemy fighters and behind their own, and give up some of that only for a good hill or a shot well worth it. With an enemy to shoot at, they do not walk up to it, and never for the bonus for striking from behind, which a shot does not get. From round 6 to round 10 they grow bolder, until they take the same risks as anyone. Every CPU uses its units' special actions, now and then even when a plain attack should do a little better. A defensive CPU comes forward boldly only with friends near enough to strike back at whoever attacks it; a figure that has lost half its Life, or stands alone, keeps out of reach. The longer a game lasts, the harder every CPU presses forward, so a game always comes to an end.
- **A player far ahead**: with three or more players still in the game, a CPU would rather attack a player well ahead of everyone else, person or CPU. It counts bringing down that player's figures for twice as much and heads their way, but still takes a clearly better target elsewhere. Well ahead means leading the next player by at least a fifth of the average army's points *(tunable)*: by score when a round limit or a point goal ends the game, otherwise by the army left on the battlefield.
- **Difficulty**: one for all the CPU players in the game. Their units always have the stats on their cards. On **Normal** the CPU plays its best. On **Easy** it makes mistakes: it often settles for a decent action instead of its best, cares less for high ground and for staying out of danger, and misjudges which units should go first. On **Hard** it plays as on Normal, with 15% more points to draft with *(tunable)*, as far as its start zone has room. With no points limit, it drafts until its army is about 15% bigger than the biggest of the people's. Games saved when Easy and Hard changed the units' stats keep those stats.

### Random battlefields
A random battlefield is made from three choices and a map number (the seed), so the same choices and number always make the same battlefield. It is an ordinary map: it plays, saves and replays like any other, and can be changed and saved in the map editor.
- **Size**: small (22 by 14 hexes, for 2 to 4 players), medium (26 by 19) or large (32 by 25), both for 2 to 6 players. Hot-seat, the battlefield is made for the number of players chosen, and a size too small for them is not offered; online, for as many players as its size hosts.
- **Ground**: flat (rises of a level at most), moderate (hills of 5 or 6 levels on most maps, climbs of 1 or 2) or mountainous (ridges and peaks up to about 12 levels, with cliffs of up to 4).
- **Cover**: low, medium or high: about one piece of scenery for every 45, 20 or 10 hexes of open ground. Trees stand in copses, boulders and ruined walls in small groups, and low walls alone or in pairs.
- **What else it may have**: a river from edge to edge, crossed at sandy fords and, where a road meets it, by a bridge; roads from each start zone to the middle; ponds, ice or swamp, and lava pools on hot hills. The climate (green, highland, frozen, marshy or sunburnt) comes from the map number: it sets the main ground (grass, snow or sand) and the other grounds that lie in patches across the land (dry sandy stretches in a green land, grass where the snow has gone, scrub and oases in the desert), how much rock juts out in outcrops (most of them on high and steep ground), forest and water. On moderate ground the highest peaks are capped with snow (bare rock in the desert); on mountains the ground is bare rock from 8 levels and snow from 10. The sides of raised ground show its own ground near the top and rock only deep down, and a little sand lines the water. Water, swamp and lava lie level and never higher than the ground round them.
- **Start zones** lie at the corners and the middles of the short sides, 18 flat hexes each, with gentle ground around them, and grow at deployment like those of the premade maps. Two players always start at least 12 hexes apart.
- **Fair and open**: a battlefield is kept only if every start zone can walk to the middle and back with no climb over 3 levels (so the smallest figures can), the slowest zone's walk to the middle is at most about a third longer than the quickest's, no scenery cuts a zone off, and the map has no problems (section 3). Otherwise the next one from the same number is made instead. **Assumption.**

### Drafting
Armies are drafted from a shared pool. Hot-seat games use a **snake draft** (online games use an open draft; see Playing online): the pick order reverses each round of picks (seat 1, 2, 3, 3, 2, 1, 1, 2, 3 and so on). The first picker is decided by a d20 roll.
- **Points**: each pick must fit within the player's remaining points. A player may press "Done drafting" to stop; a player who cannot afford anything that fits is skipped. The draft ends when nobody can or will pick.
- **Undo**: until the draft ends, the latest pick (or "Done drafting") can be taken back, then the one before it, and so on. In a snake draft that is the last one anyone made, and that player picks again; in an open draft each player takes back their own latest.
- **One of each unit**: each unit, unique or common, can be drafted only once in a game, so no two armies share a unit and no army has two of one. (Games saved before this rule let common units be drafted any number of times in a snake draft.)
- **Room to deploy**: an army can never need more hexes than its start zone has (a multi-hex figure needs one hex per footprint hex). The draft does not allow a card that would not fit, and a player with no room left skips their remaining picks. On a map whose zones grow (all premade maps), a zone counts as 40 hexes here, since it grows at deployment.

### Deployment
After the draft, units are deployed one at a time in the order they were drafted (after an open draft online, one unit each in turn; see Playing online). (With preset armies, players take turns around the table, one unit each.) Each figure goes on a free spot in its owner's start zone where it fits.
- **Growing zones**: on maps that allow it (all premade maps; custom maps choose in the editor), each start zone grows before deployment until it has a little more room than the army needs: the hexes the army covers, plus a quarter more, plus 2. Players take turns adding one hex at a time, in seat order. A zone grows into free, standable neighboring hexes, keeping close to its own center and away from other zones, and never takes another player's hexes. If a unit still has no spot where it fits when its turn to deploy comes, the zone grows again, up to 40 more hexes. **Assumption.**
- **Facing**: each figure starts facing the middle of the battlefield (the nearest eighth; a multi-hex figure along its base). **Assumption.**
- **No room**: if a unit cannot be placed at all (a map whose zones do not grow, or a board with no space left), it sits the game out and counts as destroyed. **Assumption.**

### Playing online
Online, the host picks the options above and shares a room code. Seats and colors follow the order players join, and the host can start once the room holds a player count the map supports. The rules are the same, with these differences:
- **Who acts**: each device acts only for its own player. The game server checks every action, so nobody can move another player's units.
- **Hidden information**: each device sees only what that player could see at a table. Other players' activation tokens and held glyphs stay hidden until revealed or used, glyphs on the battlefield stay face down, and the dice are rolled on the server, so no device can predict them.
- **Open draft**: everyone drafts at the same time instead of in snake order, and once someone takes a unit it is grayed out for everyone. The points, faction and room rules are the same. Each player presses "Done drafting" when finished (or is finished for them when nothing left fits), and the draft ends when everyone is done. The d20 roll-off still happens: its winner deploys first, and then players deploy one unit each in turn, in roll-off order, each in the order they drafted their units.
- **Rolling initiative**: each player rolls their own d20 (section 5.2), and no roll is made, or shown to anyone, until every player has rolled.
- **Pinging**: a player can press P to point at the spot under their pointer, on the battlefield in play or on the map during the draft. A crystal in their color drops onto it and sends ripples over the ground on every screen in the game, for about two seconds; the player who pinged sees it at once, everyone else a moment later. A player looking at the draft cards rather than the map is told who pinged it. Each player can ping once a second; spectators see pings but cannot make them. A ping is not part of the game: it is not saved or replayed.
- **The chosen figure**: the red arrow over the figure the acting player has chosen shows on every screen, spectators' too, and moves as they choose another. Like a ping, it is not part of the game.
- **Watching attacks**: every attack opens with a short intro on each screen, then the dice (as each player's **Dice rolls** setting says). Clicking skips the rest of it only once every player has clicked (a player whose show has already ended counts as having clicked), so nobody's view of an attack is cut short; until then the screen says whose click it is waiting for. The player whose turn it is cannot act until everyone has finished watching or skipped, or 20 seconds after their own show has ended, whichever is first. A player who switches away from the game counts as finished. Spectators skip for themselves only.
- **Turn timer**: online games always have one, 15 minutes a turn unless the host picks 5 or 10, so a player who has gone does not stall everyone. The server keeps each turn's time and ends the turn when it runs out, so every screen agrees; each screen counts down the time left. (A game resumed from an older save keeps the timer it was saved with.)
- **Who is connected**: a dot by each name in the round bar shows who is connected. When the game waits on a player who has gone, the screen says so and for how long. Before the game starts, a host away from the lobby for 30 seconds hands the host's role to the next player there.
- **Leaving**: leaving a game in progress concedes (section 12). A dropped connection or a page reload does not: the player returns to the same seat.
- **Spectators** can watch with a room code. They see what a player outside the game would see: no secret tokens.
- **Saving**: the host can save the game at any time and download it. To continue later, the host resumes the save in a new room, each player picks their army again, and play continues from the same moment with the same dice. The save holds the whole game, hidden tokens included, so only the host gets it.

## 5. Rounds

Each round has three parts.

### 5.1 Place activation tokens
Each player has numbered tokens for **half the unit cards their army starts the game with, rounded up**, plus a bluff token **X**: an army of 9 cards has tokens **1 to 5** and X. The number is fixed when the first round begins, so it stays the same when units are destroyed. **Assumption** for armies that gain a unit later (mind control): the count does not change.

In secret, each player places their tokens on their own living units' cards, **one token per card**. A player with at least as many living units as tokens places them all. A player with fewer places one token on each unit and leaves the highest numbers off: **1 goes down before 2, 2 before 3, and so on**. X may be placed in place of the last number, but not before the 1 is down. The X token does nothing; it hides which units will act.

The tokens stand on the cards on the table, so everyone can see which cards hold one. A player sees the numbers on their own; the others see only the backs until a token is revealed, and a revealed token stays face up on its card until the round ends.

Older saves keep their rules: a player with fewer units than tokens chooses freely which to leave off; before that, three numbered tokens and X; and in the oldest, all four placed with stacking allowed.

### 5.2 Roll initiative
Every player rolls a d20; a player whose unit holds the Glyph of the Herald (played in an earlier round) adds its bonus to each roll of this roll-off, rerolls too, and the glyph is then spent. Turns then go from the highest roll to the lowest for the whole round. Players who tie, for any place, roll again until the tie is broken; a tie-breaker only decides which of them goes before the other, and never moves anyone above or below another player. Older saves keep their rule (`turnOrder` left out): only a tie for the highest is rolled again, and after the highest roller play passes to the left (increasing seat order, wrapping around). Online, the round waits until every player has rolled before any roll is made or shown (see Playing online).

### 5.3 Take turns
1. In initiative order, each player reveals their **1** token and takes a turn with the unit holding it.
2. Then each player, in the same order, reveals their **2** token and takes a turn.
3. And so on, up to the highest numbered token any player has. A player with fewer tokens is passed over once theirs run out.
4. Finally all X tokens are revealed, and a new round begins with token placement.

If the unit holding a token has been destroyed by the time the token is revealed, **that turn is lost.** A token that was left off gives that player no turn at that step.

If a player loses their last figure during their own turn (to lava, a fall or a passing strike), they are out and play moves straight on to the next turn.

## 6. Taking a turn

The revealed unit **activates**. Each of its figures may make one move and one attack.
- A hero moves and then attacks.
- A squad's figures act in any order: figure A can move, figure B can move and attack, then figure A attacks, and so on. Each figure's move must come before its own attack. **Assumption.**
- **A move may be made in pieces**: a figure can move some of its Move, then move again with what is left (for example 3 hexes, then 2 more), as long as it has not attacked. Each piece is checked and resolved as a move of its own (passing strikes, falls, terrain, glyphs). Entering water or swamp ends the figure's movement for the turn, and slipping on ice ends everything it does that turn. A terrain bonus for staying on one kind of terrain counts only if every piece stayed on it. **Assumption.**
- Moving and attacking are both optional.
- **Undo**: each player may take back 3 moves a game, at any time during their own turn. Undo takes back the latest move: the game goes back to just before it, so the figure stands where it was, facing as it did, with its movement to use again. Used again, it takes back the move before that, and so on; each costs one undo. Attacks cannot be taken back, nor can a move that rolled any dice (lava, ice, a fall, trampling, a passing strike, a lurking enemy) or did anything more than move figures (picking up a glyph in older games), and nor can any move made before an attack, a power, a used glyph or such a move. The undos left show on the Undo button. Games saved before undos existed have none. **Assumption.**

## 7. Movement

- Each hex moved costs 1 move, plus terrain costs (water and swamp cost 2).
- **Climbing up** costs 1 extra move for every level climbed.
- Moving down costs nothing extra.
- A figure can only stand where the open space above the ground is at least its Height (this matters under bridges). Climbing needs that much headroom where the figure starts, and dropping down needs it where the figure lands.
- A figure can move through hexes holding **friendly** figures but not **enemy** figures, and cannot end its move on an occupied hex.
- A figure cannot climb a single step taller than its Height. **Assumption.**

### Multi-hex figures

Some figures cover 2 or more hexes (2x1, 3x1 or 2x2 footprints). **Assumption** for all of this section.
- **Standing:** the figure's front hex stands at one height. Each of its other hexes uses the ground nearest that height, at most 1 level up or down *(tunable)*. Every hex needs room for the figure's Height and no scenery. The figure's height for line of sight, height bonuses and falling is that of its highest hex.
- **Moving:** one hex of the base, any of them, **leads**. It walks as a single-hex figure does, and the rest of the base comes along, swinging and sliding around it. The same hex leads for the rest of the figure's turn. At every step the whole base must have somewhere to lie: on the battlefield, not on an enemy, and not on scenery.
- **Distance:** no hex of the base may end farther from where the base stood than the figure's Move, so a figure with Move 3 reaches 3 hexes past its base on any side and no farther, whichever end goes first. Turning around before, during or after the move adds nothing. Each hex counts its steps from the nearest hex the base set out on, around whatever bars the way.
- **Cost:** 1 move for each step of the hex that goes furthest, plus what the leading hex pays for terrain and climbing, as any figure does. The game uses whichever leading hex makes the best way.
- **Uneven ground:** where the base cannot help passing over ground higher than its leading hex, the figure pays 1 move for each level of the highest of it, **once a turn**, however many such places it passes. It cannot pass ground higher above its leading hex than its own Height. If it set out with its base higher than the leading hex, that much is free.
- **Scenery:** the base can never pass over scenery, whatever its height, but for a low wall, which it climbs across as any figure does. A closed gate lets it out, from inside the castle, but never in.
- **Turning around** on the very hexes it covers is free, and not a move: it draws no passing strike, may be done at any time until the figure attacks (even once its movement has ended, or while it is pinned), and walls, edges and enemies cannot stop it. Only uneven ground can: its new front may stand no more than 1 level *(tunable)* above or below its other hexes.
- **Choosing a move:** the player picks any hex for the figure to cover and which way it faces there (on screen, a see-through copy shows both; R picks another facing). The game then suggests the safest way there, then the shortest.
- **Water and swamp** end the figure's movement only where its **whole base** is in them; it wades through a hex or two with the rest on dry ground. Each such hex its leading hex enters still costs 2.
- **Ice:** the figure rolls only where its **whole base** is on ice. If it slips it stays there, done for the turn.
- **Lava:** a step in which **any hex** of its base must touch lava it did not touch before is rolled for, once for the step.
- Games saved when only the leading hex's steps counted (#164) keep that: swinging the base ahead of it was free, and carried the figure up to 2 hexes past its Move.
- Games saved before these rules keep the old ones: the front hex always leads, the whole base steps with it one hex at a time or turns 60 degrees around it for free, each hex newly covered applies its terrain, and it never slips on ice.
- **Other figures:** nothing can stand on any of its hexes. It can pass through friendly figures but not enemies, like any figure.
- **Deploying:** all of its hexes must be in the start zone. It can face any direction; on screen it is offered looking at the middle of the battlefield, and R turns it.

### Facing

New games give every figure a **facing**: the way it looks. Games saved before this rule have none. **Assumption** for all of this section.
- **Front cone**: a figure sees the half of the battlefield in front of it, 180 degrees, the side line included. Behind it is the other half.
- **Turning**: until it attacks, a single-hex figure of the unit taking its turn may be turned to any of the eight directions, before it moves or after (the R key, 45 degrees a press; Shift+R the other way). Turning is free: it uses no Move, and the figure may still move and attack afterward. Once it attacks it can no longer turn (a move after attacking, such as Smoke Step's, lets it turn again).
- **After a move**: a single-hex figure faces along its last step, to the nearest eighth of a turn.
- **Multi-hex figures** face along their base, from its middle to its front hex. They turn by turning their base, as they move or on the hexes they cover (see Multi-hex figures).
- Figures pushed, pulled or swapped by abilities keep their facing. A figure brought back faces the middle of the battlefield.
- **Eye view** shows only what is in front of the figure: the view turns no farther than the edge of its front cone.

### Flying (ability)
- A flying figure's move is counted in hexes **straight to where it lands**. Terrain, height, scenery and figures on the way do not matter, and climbing costs nothing.
- It can land on any free spot within its Move where it fits, at any height (not on scenery or another figure).
- Terrain affects it only where it lands: lava rolls as usual and swamp hurts at the end of its turn. It never slips on ice and **never takes falling damage**.
- A flying figure on several hexes (such as Cinderjaw) counts its move to the furthest hex it lands on, from the nearest hex of its base, and may land facing any way it fits. Lava is rolled for once if any of its hexes lands on some. Turning in place is free. **Assumption.** (Games saved before count to the nearest hex it lands on, or older still, from front hex to front hex.)
- It still takes passing strikes when it takes off from beside an engaged enemy and lands out of reach.

## 8. Attacking

### Range and targets
- Range is counted in hexes from the attacker to the target. For multi-hex figures, count between the nearest hexes of each.
- Range 1 means the target must be adjacent.
- An attack at range 1 needs the two figures to be engaged (see 9).
- **Facing**: every attack, melee or ranged (blasts and other powers aimed at a figure or a hex included), needs some part of the target in the attacker's front cone (see Facing).

### Line of sight
Every figure has an **eye point**: the center of the top of a token as tall as its Height, on each hex it covers. What it must see depends on the game.

**Hit zones (new games).** Each figure is a set of boxes made from its figure model, turned the way it faces: its **body** (head, torso, arms, legs, a mount, a beast's whole body) and its **gear** (weapons, shields, flight stands, and tusks and horns, a helmet's too).
- Only the body can be hit. The attacker needs a clear straight line from its eye point to at least **20%** *(tunable)* of the target's body. The game measures the share with lines to points spread evenly through the body; a multi-hex attacker sees from the best of its hexes.
- Terrain, scenery, other figures' bodies and gear (friend or enemy), and the target's own gear block the lines. So a shield held toward the attacker hides part of its bearer, and the attacker can see between another figure's legs or past its spear.
- The token view (T) draws every figure as these boxes: the body in its player's color, gear in gray. Hovering an enemy with a figure chosen says how much of its body that figure sees.
- The shapes are rule data, made from the models (see CONTENT.md); the figures drawn on the board never change what is seen.

**Tokens (games saved before hit zones).** Every figure is a token as tall as its Height, whether the board shows a model or the token. Its **hit band** is the colored band around its upper part (the top 40%). The attacker needs a clear straight line from its eye point to some part of the target's hit band. Terrain, scenery and other figures' tokens block the line.

Either way:
- The game checks this automatically; a figure's-eye camera shows the player what the figure sees.
- The ground each figure stands on never blocks the line, so a figure at the edge of a cliff can see the figure at its foot. A bridge or overhang above either figure still can.
- Aiming at a hex (a blast, a throw, a Blink) needs a line to a Height 1 token standing there, past the figures as the game sees them.

### Rolling
1. The attacker rolls attack dice equal to its Attack, plus any bonuses.
2. The defender rolls defense dice equal to its Defense, plus any bonuses.
3. Each skull is a hit; each shield is a block. If hits are more than blocks, the difference is dealt as wounds.

Dice:
- **Attack die**: 3 skull faces, 3 blank faces.
- **Defense die**: 3 shield faces, 3 blank faces.

### Elevation
Compare the elevations of the surfaces the two figures stand on (for a multi-hex figure, its highest hex).
- If the attacker is higher: **+1 attack die**, and **another +1** if the difference is at least the defender's Height.
- If the defender is higher: **+1 defense die**, and **another +1** if the difference is at least the attacker's Height.

### Strike from behind
A **melee** attack (an adjacent target) from wholly outside the defender's front cone rolls **+1 attack die** *(tunable)*. It adds to the higher-ground bonus and any others. A figure on the side line of the cone is in front, not behind. Only units whose card has a Range of 1 get it: a unit with a longer Range never does, from range or from right next to its target. (Games saved before this rule give it to any attack from an adjacent hex, and games saved before it was lowered roll +2.) **Assumption.**

### Wounds and destruction
- Wounds stay on the figure; when its wounds reach its Life it is destroyed. A destroyed figure is removed from the battlefield.

## 9. Engagement

- Two enemy figures are **engaged** if a hex of one is next to a hex of the other and the difference in those hexes' elevations is less than the Height of the lower figure. **Assumption** (this is the "too high to fight across" rule).
- An engaged figure's normal attack may only target figures it is engaged with: it cannot shoot at distant targets. Its special actions (blasts, mind control, pulls and the like) are not limited: it may use them on any target in their range. (Games saved before this rule limit special actions the same way.)
- **Passing strike**: when a step takes a figure out of engagement with one or more enemies, each of those enemies rolls 1 attack die *(tunable)* against it before it leaves. The moving figure does not roll defense. Each skull is 1 wound. A figure destroyed this way falls where it stood.
- **Zone of control**: a figure may take one step a turn that keeps it engaged with an enemy it was already engaged with for free. Every later such step that turn draws a passing strike from each enemy it stays engaged with, as leaving would. A move made in pieces counts as one: the free step is used once a turn, not once a piece. For a multi-hex figure the steps are its leading hex's; swinging or turning its base where it stands is not a step. On the way only its leading hex counts as beside an enemy; as it sets out and where it ends, its whole base does. **Assumption.** (Games saved before this rule have no zone of control: moving while staying engaged with the same enemy draws no strike.)
- **Riding through**: an enemy that a figure moves through with Trample (Ride Them Down and the like) makes no passing strikes on that figure for the rest of its turn, as it is being ridden down. The suggested path for a trampler therefore goes straight through such enemies rather than around them. Games saved before zone of control keep the strikes.
- The game suggests the safest path to each hex and marks the risky moves in orange: those that draw a passing strike, fall, cross lava or ice, enter water or swamp (the move ends there), end on swamp, or stop beside an enemy with Lurk. A figure that a terrain cannot harm or stop gets no warning for it.
- **A risky move asks first.** Hovering its hex marks what is dangerous on the way and says what may happen, without the chances. The first click (or dropping a dragged figure there) only asks; a second click on the same hex makes the move, and Esc cancels it.

## 10. Falling

Falling is checked on every step of a move. When a figure's highest hex moves down by a drop of:
- at least its Height: roll 2 attack dice against it, 1 wound per skull, no defense roll *(tunable)*;
- at least double its Height: roll 4 attack dice instead *(tunable)*.

Flying figures never take falling damage.

## 11. Abilities

Each ability has a name and rules text on the card, and is implemented in code as a set of hooks into the rule steps (before movement, during each step, before an attack roll, after wounds, at the end of a turn, and so on). An ability may change any rule. When an ability contradicts the core rules, the ability wins.

General rulings:
- Numbers in abilities (ranges, dice, bonuses, rolls needed) are on the card data and *tunable*.
- **Army card or figure.** On the cards, "army card" means every figure on that card; text that reaches fewer says "figure" or "figures". "From its army card" means that one card: a second copy of the same squad does not count.
- **Auras do not stack.** A figure gets each named bonus at most once, however many sources are nearby.
- Bonus dice from abilities add to height bonuses. Every roll lists why its dice changed.
- **Special actions** (Ember Spit, Mortar Barrage, Arc Lightning, Lantern Gaze, Grapple Line, Fae Step, and their renamed copies such as Mind Tether, Spore Pod and Tongue Lash) are used **instead of** the figure's normal attack (Grapple Line and Tongue Lash are the exception: the figure attacks afterward), and follow the normal attack rules (engagement, line of sight) unless they say otherwise.
- **Blasts** (Ember Spit, Mortar Barrage, Arc Lightning, and the units' own blasts such as grenades) hit the target and every other figure next to the hex the blast lands on. A target on one hex is hit on that hex. Against a target on several hexes, the player picks which of its hexes to aim at (click the target, then one of its red hexes); that hex must be within the blast's range, and only figures next to it are caught. No figure is hit twice by one blast: the target takes the full dice once, however many of its hexes touch the aimed hex, and every other figure caught takes the splash dice once. A blast whose card says it may be aimed at a hex (`hexTarget`) can instead land on an empty hex in range and, unless it ignores sight, in sight; it then hits only the figures next to that hex, with the splash dice. Games saved before aiming existed have no aimed hex: they replay as they were played, splashing round every hex of a big target.
- **Forced moves** (Shove, Grapple Line, Hurl) move a figure without walking: there are no passing strikes and no ice slips, but the figure takes falling damage if it drops far enough and rolls for lava where it lands. **Assumption.**
- **Powers** (Hurl, Quake Stomp, Fire Breath, Bonecall) are special actions aimed at a place or a squad rather than at a figure; like the others they are used instead of the normal attack. Life Tap, Constrict and Circle Cut are aimed at a figure like any attack. Call to Arms is not instead of attacking.
- **Extra attacks** (Blood Surge, Second Arrow, Twin Cannons) are normal attacks only, never special actions, and the figure still cannot move after attacking.
- **Grave Dread** is rolled before an attack or special action a figure makes on its own turn; reactions (Last Stand, Lurk, Harry) are not checked.

| Ability | What it does |
|---|---|
| **Flying** | See 7. |
| **Trample** | May move through Small and Medium enemies (not end on them). Each one moved through rolls 1 defense die; on no shield it takes 1 wound. |
| **Smoke Step** | After attacking, the figure may move up to 2 hexes, drawing no passing strikes. |
| **Massed Volley** | The third and later attacks by figures of the same army card on the same target in one turn get +2 attack dice. |
| **Grove Song** | Other friendly Elves within 3 hexes of the singer get +1 attack die. |
| **Rally the Line** | Friendly Disciplined squad figures within 4 hexes of the commander get +1 defense die. |
| **Deflector Field** | Friendly figures next to the guardian (not the guardian itself) get +1 defense die against attacks from 3 or more hexes away. |
| **Hidden in the Leaves** | On forest, +2 defense dice against attacks from 4 or more hexes away. |
| **Moss Armor** | +1 defense die against attacks from 4 or more hexes away. |
| **Brace** (on no card now) | +2 defense dice when attacked by an adjacent enemy that moved this turn. |
| **Answering Blade** | When defending against an adjacent attacker and rolling more shields than it rolled skulls, the attacker takes 1 wound. |
| **Thick Hide** | Attacks from 3 or more hexes away deal 1 less wound. |
| **Salvage Protocol** | When a figure of the squad destroys an enemy, one destroyed figure of that army card returns, unwounded, on a free spot next to the attacker. |
| **Field Dressing** | At the end of the medic's turn, remove 1 wound from the most wounded friendly hero next to her (or herself). |
| **Ember Spit** (special action) | Range 3: 2 attack dice against the target, and 1 attack die against every other figure next to the target (friend or foe, never the attacker). Each defends normally. |
| **Mortar Barrage** (special action) | Range 3 to 8, **needs no line of sight**: 3 attack dice against the target and 1 against every other figure next to it. |
| **Lantern Gaze** (special action) | Range 4, in sight: target an enemy Small or Medium figure that is not unique and roll a d20. On 16 or more it leaves its army card and joins your army as an army card of its own (you can place tokens on it from the next round). |
| **Arc Lightning** (special action) | Range 5, in sight: 3 attack dice against the target, and 1 attack die against every other figure next to the target (friend or foe, never the attacker). Each defends normally. |
| **Charge** | +1 attack die when attacking an adjacent enemy after moving this turn. (Brace answers it.) |
| **Steady Aim** | +1 attack die if the figure has not moved this turn. |
| **Longshot** (on no card now) | +1 attack die against a figure 5 or more hexes away. |
| **Pack Hunt** | +1 attack die when another figure of the same army card is next to the target. |
| **Way of the Blade** (duelist) | +1 attack die when attacking an adjacent hero. |
| **Bloodrage** (on no card now) | +1 attack die once any figure of the squad has been destroyed. |
| **Smite the Unholy** | +2 attack dice against Undead and Oni figures. |
| **Command the Dead** (on no card now) | Other friendly Undead figures within 4 hexes of the necromancer get +1 attack die (an aura). |
| **Shield Wall** | +1 defense die while another figure of the same army card stands next to the defender. |
| **Soul Reap** | When the figure destroys a figure with an attack, it removes 1 wound from itself. |
| **Reboot** | When a figure of the squad is destroyed by an attack, roll a d20. On 17 or more it stands back up where it fell, with no wounds. |
| **Reassemble** | At the end of the army card's turn, if any of its figures are destroyed, roll a d20. On 15 or more one of them returns, with no wounds, next to one of its figures still standing. |
| **Fury** | +1 attack die while the figure has at least 1 wound. |
| **Pin** | A figure this figure wounds but does not destroy cannot move on its army card's next turn (it can still attack). The pin ends when that turn ends. |
| **Shove** | After a normal attack on an adjacent single-hex enemy that is not Huge and survives, push it 1 hex straight back, onto the highest ground there no higher than it stands, if it fits and the spot is free. |
| **Grapple Line** (special action) | Range 2 to 3, in sight: pull a Small or Medium single-hex enemy into the free hex next to the figure that is nearest to where it stood. It comes before the figure's attack: the figure may then make its normal attack, on the pulled enemy or another, but cannot move or pull again that turn. |
| **Last Stand** | When an attack destroys a figure of the squad, it makes a normal attack on its attacker as it falls, if the attacker is within its range (and engaged with it, for melee) and in sight. |
| **Fae Step** (special action) | Swap places with a friendly single-hex figure up to 5 hexes away, if each fits where the other stands and neither is pinned. No line of sight is needed. |
| **Will-o'-the-Wisp** | The figure cannot be the target of an attack or special action from more than 4 hexes away. Blasts aimed at others still catch it. |
| **Regrowth** | At the end of the army card's turn, each of its wounded figures standing on forest removes 1 wound. |
| **Volatile Core** | When an attack destroys a figure of the squad, every other figure next to it, friend or foe, rolls 1 defense die; on no shield it takes 1 wound. |
| **War Drums** | Other friendly Orc figures that start a move within 3 hexes of the drummer get +2 Move for that move (an aura). |
| **Corpse Feast** | When a figure of the squad destroys a figure with a normal attack, it may move up to 2 hexes, drawing no passing strikes. |
| **Challenge** | An enemy figure next to this figure may only target this figure with its attacks and special actions. |
| **Piercing** (on no card now) | The target rolls 1 fewer defense die (never fewer than none). |
| **Mending Hymn** | At the end of the army card's turn, the most wounded friendly hero within 3 hexes of any of its figures removes 1 wound. |
| **Hive Command** | Other friendly Alien figures within 3 hexes of the overmind get +1 attack die (an aura). |
| **Mire Skin** (bog-skin) (on no card now) | On water or swamp, +2 defense dice. Swamp never wounds the squad. |
| **Long Strides** (amphibious) | Water and swamp cost no extra Move to enter and do not end the figure's move, so it wades through them as through open ground. Swamp never wounds it. |
| **Numbing Glare** | Before a normal attack on a Small or Medium figure, roll a d20. On 14 or more the target rolls no defense dice against that attack (cover and other bonuses included). Large and Huge targets are not rolled for. |
| **Spawning Pool** (spawn-pool) | At the end of the army card's turn, if none of its figures attacked (special actions count as attacks), roll a d20 for each standing figure of the squad in turn, while any are destroyed. On 16 or more (12 or more for a figure on water or swamp) one destroyed figure returns, with no wounds, on a free spot next to the figure that rolled (if there is none, that roll is lost). |
| **Blood Surge** (blood-surge) | After a figure's first normal attack in a turn, roll the d20. On 15 or more it may make one more normal attack this turn. |
| **Second Arrow** (second-arrow) | Once a turn, when the figure destroys a figure with a normal attack, it may make one more normal attack this turn. |
| **Twin Cannons** (twin-cannons) | If the figure has not moved this turn, it may make two normal attacks, at the same target or different ones. |
| **Life Tap** (special action) | Range 4, in sight: roll 2 attack dice against an enemy (it defends normally). The figure heals 1 wound for each wound dealt. |
| **Constrict** (special action) | Against an adjacent Small or Medium enemy that is not unique: roll the d20. On 16 or more it is destroyed outright. |
| **Circle Cut** (special action) | A normal attack on every enemy next to the figure, one after another, whichever way it faces. |
| **Hurl** (power) | Pick up an adjacent Small or Medium single-hex enemy and throw it onto a free hex up to 3 hexes away that the figure can see. It lands as a forced move and takes 1 wound. |
| **Quake Stomp** (power) | Every other figure next to the figure, friend or foe, rolls 1 defense die. On no shield it takes 1 wound and cannot move on its army card's next turn. |
| **Fire Breath** (power) | Aimed through one of the hexes next to the figure's front hex, in front of it: a straight row of 4 hexes, never through the figure itself. Roll 3 attack dice against every figure in the row (each defends normally), friend or foe. Terrain or scenery higher than the figure's head stops the flames there. |
| **Bonecall** (power) | One destroyed figure from a friendly Orc or Undead squad's army card returns unwounded on a free hex next to the figure. |
| **Call to Arms** | Once a round, the player picks a friendly Disciplined squad's army card with a figure within 4 hexes of the figure. When this turn ends, if that army card is still in reach, it takes a turn right away without a token; then play moves on as it would have. |
| **Grave Dread** (grave-dread) | An enemy figure next to the figure rolls the d20 before it attacks or uses a special action; on 1 to 6 the attack is lost (it still counts as made). |
| **Mist Form** (mist-form) | Attacked from 2 or more hexes away, the figure takes no wounds if it rolls at least one shield. |
| **Shieldbearers** | When a friendly hero next to a figure with this ability takes wounds from an attack, that figure takes 1 of them instead. |
| **Second Wind** (second-wind) | Once a game, when wounds would destroy a friendly hero within 2 hexes of the figure (the figure included), it is left with 1 Life. |
| **Lurk** | When an enemy figure ends a move next to the figure while it stands on water or swamp, it attacks that enemy at once, whichever way it faces; each figure does this once a turn. Swamp never wounds it. |
| **Harry** | A passing strike from the figure is a full normal attack (the mover defends as usual). |
| **Caustic Spores** (caustic-spores) | A figure that takes at least one skull from the attack is poisoned: at the end of each of its army card's next two turns it rolls the d20, and on 1 to 7 takes 1 wound. Poisoning again starts the count again. |
| **Piercing Bolts** (bolt-through) | After a normal attack by a single-hex figure on a single-hex target along a straight row of hexes, the next figure behind the target on that row, within range and in sight, is also attacked with 1 fewer attack die, friend or foe. |
| **Spotter's Call** (spotters-call) | A normal attack may target an enemy the figure cannot see if another friendly figure within 3 hexes of that enemy can see it; it rolls 1 fewer attack die. Range and facing still apply. |
| **Blink** | Instead of walking, a single-hex figure that has not moved this turn may reappear on a free hex up to 4 hexes away that it can see. That ends its movement for the turn: no passing strikes, lava where it lands. |
| **Treewalk** | From a forest hex, one step of 1 Move may reach any forest hex within 8. |
| **Phase Walk** (phase-walk) | The figure moves through any figure, friend or foe, and never takes passing strikes. It still cannot end on another figure. |
| **Mag-Lock Boots** (mag-lock-boots) | The figure climbs any height in one step, with no extra Move for the climb, and never takes falling damage. |
| **Wings of Refuge** (wings-of-refuge) | When the flying figure flies, it may carry one friendly Small or Medium single-hex figure that stands next to it and is not pinned, setting it down on a free hex next to where it lands. The carried figure takes no passing strikes and rolls for lava where it is set down. |
| **Ebb and Flow** (ebb-and-flow) | Water costs the figure no extra Move and does not end its move. A figure that attacks while standing in water may then move up to 2 hexes, only through water, drawing no passing strikes. |
| **Current Walk** (current-walk) | Water costs the figure no extra Move and does not end its move. From a water hex, one step of 1 Move may reach any water hex within 6 (as Treewalk does in forest). |
| **Restoring Tide** (restoring-tide) | At the end of the figure's turn, the most wounded other friendly Elemental figure within 3 hexes removes 1 wound; squad figures count as well as heroes. |
| **Kindling** (kindling) | Lava never destroys the squad's figures. At the end of the army card's turn, while any of its figures are destroyed, each figure standing in lava rolls the d20 in turn: on 13 or more one destroyed figure returns, unwounded, on a free spot next to it (if there is none, that roll is lost). |
| **Molten Heart** (molten-heart) | Lava never destroys the figure. At the end of its turn, if any of its hexes stands in lava, it removes 2 wounds. |
| **Searing Hide** (searing-hide) | After an adjacent enemy attacks the figure, that enemy rolls 1 defense die; on no shield it takes 1 wound. |
| **Frozen Shell** (frozen-shell) | The figure never slips on ice. While it stands on ice, every attack deals it 1 less wound. |
| **Frostbite** (frostbite) | The figure never slips on ice. While it stands on ice or snow, an enemy figure it wounds but does not destroy cannot move on its army card's next turn (as Pin). |
| **Bitter Cold** (bitter-cold) | Enemy figures that start a move within 2 hexes of the figure have 2 less Move for that move (an aura; it counts once, however many are near). |
| **Fen Haze** (fen-haze) | Swamp never wounds the figure. While it stands on swamp, nothing from more than 2 hexes away reaches it: no attack or special action may target it, and the splash of a blast, flames along a row (Fire Breath) and a bolt flying on (Piercing Bolts) from a figure farther away pass it by. |
| **Festering Touch** (festering-touch) | Swamp never wounds the figure. While it stands on swamp, a figure that takes at least one skull from its attack is poisoned, as by Caustic Spores. |
| **Choking Miasma** (choking-miasma) | Enemy figures next to the figure cannot use special actions or powers (they may still make normal attacks). |
| **Sea Ice Hunter** (sea-ice-hunter) | The figure never slips on ice, and water costs it no extra Move and does not end its move. While it stands on ice, snow or water, it rolls 1 extra attack die. |
| **Blood Scent** (blood-scent) | The figure has 2 more Move for a move it starts within 8 hexes of a wounded enemy figure. |
| **Herd Mother** (herd-mother) | Other friendly Beast figures within 3 hexes of the figure roll 1 extra defense die. |
| **Back to the Perch** (back-to-perch) | After a normal attack, a flying figure that has moved this turn may fly back to the spot where it started the turn, if that spot is free, and nowhere else. It draws no passing strikes. |
| **Carry Off** (carry-off) | Before it moves, a flying figure that has not attacked may grab an adjacent (engaged) Small or Medium single-hex enemy figure that is not unique, in its front cone. This is its attack for the turn, whatever the roll, so Back to the Perch cannot follow. It rolls the d20: on 11 or more it carries the enemy along and sets it down on a free hex next to where it lands, which its player chooses. The enemy is set down gently (no fall), but rolls for lava there. On a lower roll the flying figure makes its flight alone. |
| **Pounce** (pounce) | Instead of walking, a figure that has not moved this turn may leap onto free hexes up to 4 hexes away (every hex it lands on), over anything, landing up to 4 levels higher or lower. That ends its movement for the turn: no passing strikes and no fall, and lava where it lands. |
| **Swimmer** (swimmer) | Water and swamp cost the figure half a Move a hex (so it swims 2 hexes for 1 Move) and do not end its move. Swamp never wounds it. |
| **Death Roll** (death-roll) | After the figure's attack wounds a Small or Medium figure, it rolls the d20: on 11 or more that figure takes 1 more wound, and it rolls again, until a roll fails or the figure is destroyed. |
| **Spiteful Tusks** (spiteful-tusks) | When an adjacent enemy figure's attack wounds the figure but does not destroy it, it makes a normal attack on that enemy at once, whichever way it faces. Each figure does this once a turn. |
| **Stampede** (stampede) | While the figure stands at least 3 hexes from where it started the turn, its attacks on adjacent figures roll 1 extra attack die, and a Small or Medium single-hex figure that survives one is shoved 1 hex straight back (as by a Shoulder Barge), if that hex is free and no higher; it can fall. |
| **Huddle** (huddle) | The figure rolls 1 extra defense die for each other living figure of its army card next to it, up to 3. It never slips on ice. |

**Elemental Fracture's home terrain.** Each of its units belongs to a special terrain (water, lava, ice or swamp): its terrain's hazard does not touch it (water does not slow or stop it, lava does not destroy it, ice does not make it slip, swamp does not wound it), and its bonus works while it stands on that terrain (Frostbite on snow too). A figure on several hexes stands on a terrain when any of its hexes does. These figures still take falling damage, and other terrain affects them as usual.

Every squad has 1 special ability and every hero has 2; Flying and Swimmer come on top and do not count. Many cards give one of these rules a name of their own, and the card text spells it out. For example:
- Flying: Jet Packs (Skyhook Raiders).
- Smoke Step: Hit and Run (Skyhook Raiders), Drifting Lantern (Kenzo).
- Charge: Lightning Draw (Lady Asagiri).
- Hurl: Trunk Toss (Tembara).
- Way of the Blade: Officer's Sabre (Captain Vance).
- Steady Aim: Targeting Array (Sentinel K-7).
- Moss Armor: Ember Scales (Cinderjaw).
- Hidden in the Leaves: Forest Veil (Sylvanne).
- Trample: Crushing Stride (Siege Walker Atlas), Crushing Coils (Marrowcoil).
- Thick Hide: Bone Plates (Marrowcoil).
- Smite the Unholy: Blessed Rounds (Sister Maren).
- Answering Blade: Grave Riposte (Vorhal).
- Field Dressing: Benediction (Solenne).
- Deflector Field: Arcane Ward (Orrin Vael).
- Ember Spit: Grave Blight (Morvane), with range 4.
- Fury: Oni Fury (Ashfang Oni).
- Ember Spit: Satchel Charge (Sergeant Brannock), with range 2 and 3 dice.
- Mortar Barrage: Lobbed Grenade (Concord Grenadiers), with range 1 to 3 and 2 dice.
- Arc Lightning: Thornburst (Queen Ilyth) and Hex Bolt (Grubnak), with range 4 and 2 dice.
- Trample: Ride Them Down (Brass Hussars).
- Longshot: Whistling Arrow (Lady Suzume).
- Massed Volley: Volley Fire (Teppo Gunners), from the second attack, +1 die.
- Pin: Pinning Shot (Lady Suzume), Shock Gauntlets (Nexus Breachers).
- Shove: Shoulder Barge (Sergeant Brannock).
- Last Stand: Last Volley (Bonebow Archers).
- Smoke Step: Phase Shift (Proxima).
- Smite the Unholy: Righteous Fury (Dame Rowena).
- Piercing: Piercing Bolts (Covenant Crossbowmen).
- Lantern Gaze: Mind Tether (Vothrek the Overmind), with range 1 and 15 or more.
- Mortar Barrage: Spore Pod (Spore Lobbers), with range 2 to 6 and 2 dice.
- Grapple Line: Tongue Lash (Gulpmaw).
- Thick Hide: Rubbery Hide (Gulpmaw).
- Field Dressing: Mending Ooze (Ulshae, Brood Tender).
- Pin: Sticky Bile (Ulshae, Brood Tender).
- Pack Hunt: Swarm Bite (Fen Leapers).

A figure taken by mind control counts as taken from its first owner for battle scoring (see Winning).

## 12. Winning

### Score
New games score **points won less points lost**. Games saved before this rule leave it out and score the points still on the battlefield (see the end of this section).
- Every player starts at **0**. Each figure is worth its card's points shared among the card's figures (a 3-figure squad of 60 points: 20 each; a hero: its card's points).
- **Points won**: destroying an enemy figure wins its worth, shared among the players who brought it down by the wounds each dealt it. Only wounds up to its Life count, so a killing blow's extra wounds win nothing more. Life it still had when it was destroyed outright (lava, Constrict, the Glyph of Doom) goes to whoever destroyed it: the player who shoved, pulled or threw it into lava, for example, and no one if it walked in. Wounds from no one (terrain, falls it made itself, traps) and from its own side win nothing.
- **Points lost**: each of a player's own figures that falls costs them **0.8** of its worth *(tunable)*, so an even trade still gains a little, while a careless loss still hurts. A unit that had no room to deploy never fell and costs nothing.
- **Who dealt a wound**: an attack, a special action or a power is its figure's player's; a passing strike is the striking enemy's; a fall or lava after a forced move (Shove, Grapple Line, Hurl) is the player who moved it; Answering Blade, Volatile Core and Trample are the player whose figure has the ability; poison is the poisoner's; the Glyph of Blight is the player who used it. Swamp, falls the figure made itself, lava it walked into, the Pit and the Glyph of Doom are no one's.
- **Revival undoes it**: a figure that comes back (Reboot, Reassemble, Spawning Pool, Salvage Protocol, Bonecall, the Glyph of Resurrection) undoes the points its fall won and lost. If it falls again, only the wounds dealt to it since it came back count.
- **Healing**: a figure healed of every wound starts afresh, so the wounds dealt to it before win nothing. A figure healed of only some keeps them, and they share its worth with later wounds.
- **Mind control**: a figure taken by mind control costs the player it was taken from 0.8 of its worth and wins the taker its worth, for as long as the taker holds it. If it falls later, it is scored as the taker's figure.
- Scores are shown in whole points: points won and points lost are each rounded, and the score is the difference.

### The end
- **Elimination**: when a player has no figures left, they are out. When at most one player still has figures on the battlefield, the game ends.
- **Round limit** (optional): the game ends when the last round ends.
- **Point goal** (optional): the game ends when a turn ends with any player who has not conceded at or above the goal. The goal is the chosen share of the average army's points, worked out as the first round begins from the units on the battlefield, rounded up. It is checked only as a turn ends, so a revival at the end of a turn counts first.
- However the game ends, the **best score wins**. A player who is out keeps their score and can still win; a player who conceded cannot. Ties share the win.
- A player may **concede** at any time. They are out of the game, their remaining turns are skipped, and they cannot win.
- **Point goals** *(tunable)*: in a 2-player game, 25% is about a leader at mid-game (60% of the enemy destroyed for 40% lost), 50% a clear win, and 75% needs a near-total win; it is meant for 3 or more players, who have more armies to score from.

### Older games
Games saved before battle scoring score the points still on the battlefield: each surviving squad figure is worth its share of the card's points (for example 2 of 3 figures left scores 2/3 of the points, rounded down), and a figure taken by mind control scores its share for its new owner. Elimination's last player standing wins; at the round limit the player with the highest score wins.

## 13. Point costs

Point costs are checked against a balance model in `packages/content/src/balance.ts`: expected damage dealt and attacks survived, worked out exactly from the dice odds, adjusted for range, Move, size and abilities. Every unit must cost between 70% and 130% of what the model suggests (a test enforces it). Run `BALANCE_REPORT=1 pnpm test balance` to print the table.
