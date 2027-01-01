import type { Tuning } from "@aoh/rules";

/** Rule numbers tuned by playtesting. See docs/RULES.md for what each one does. */
export const TUNING: Tuning = {
  falling: { minorDice: 2, majorDice: 4 },
  passingStrikeDice: 1,
  elevationBonus: { higher: 1, extreme: 1 },
  // A melee attack from behind the defender's front cone (games with facing). It was 2 dice
  // (`oldBehindBonus`, games without the `behindBonus` option).
  behindBonus: 1,
  oldBehindBonus: 2,
  maxStraddle: 1,
  // Maps whose start zones grow: the most hexes of figures one army may draft (a 600-point army of
  // 4-figure squads needs 32).
  grownZoneSize: 40,
  // Glyphs: what the stat glyphs add, the pit trap's wounds, the curse's countdown in its
  // player's turns, and how near another friendly figure a summoned unit appears.
  // Then where they are scattered: how many hexes round each start zone stay clear, and how strongly
  // they lean towards the middle of the battlefield (0 for not at all).
  glyphs: { attack: 1, defense: 1, initiative: 8, range: 3, move: 2, pitWounds: 1, curseTurns: 2, summonRange: 3, zoneGap: 3, middlePull: 2 },
  // Hit zones: the attacker must see at least this share of the target's body.
  sightShare: 0.2,
  // Battle scoring: a player gains 1 point for each point of enemy figures they destroy and loses
  // 0.8 for each point of their own that falls, so an even trade still gains a little. The point
  // goals offered at setup are percentages of the average army's points: in a 2-player game 25% is
  // about a leader at mid-game (60% of the enemy destroyed for 40% lost), 50% a clear win, and 75%
  // is for 3 or more players, who have more armies to score from.
  battleScore: { kill: 1, loss: 0.8, goals: [25, 50, 75] },
};
