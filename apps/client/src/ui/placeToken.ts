import { BLUFF_TOKEN, type TokenAssignment, type TokenId } from "@aoh/rules";

/**
 * The tokens on a player's units after a click on one beside a unit. A second click takes a token
 * off again. With `spread` a unit holds one token, so the one it had goes back. With `inOrder` the
 * numbers go down from 1 without a gap and the bluff only once the 1 is down: a unit that takes a
 * token from another gives it its own, and a token left with a gap below it comes off too.
 */
export function placeToken(assigned: TokenAssignment, token: TokenId, unitId: string, ids: readonly TokenId[], spread: boolean, inOrder: boolean): TokenAssignment {
  const next: TokenAssignment = { ...assigned };
  if (assigned[token] === unitId) delete next[token];
  else {
    const held = spread ? ids.find((t) => t !== token && assigned[t] === unitId) : undefined;
    const from = assigned[token];
    next[token] = unitId;
    if (held !== undefined) {
      if (inOrder && from !== undefined) next[held] = from;
      else delete next[held];
    }
  }
  if (!inOrder) return next;
  const numbered = ids.filter((t) => t !== BLUFF_TOKEN);
  const gap = numbered.findIndex((t) => next[t] === undefined);
  if (gap >= 0) for (const t of numbered.slice(gap)) delete next[t];
  if (gap === 0) delete next[BLUFF_TOKEN];
  return next;
}
