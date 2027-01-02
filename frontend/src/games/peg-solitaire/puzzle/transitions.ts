import type { PegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireJump } from "@/games/peg-solitaire/puzzle/rules";

function replacePegs(
  pegs: PegSolitairePegs,
  changes: ReadonlyMap<number, boolean>,
): PegSolitairePegs {
  return pegs.map((peg, holeIndex) => changes.get(holeIndex) ?? peg);
}

/** `jump` は、今の盤で跳べる手を渡す。 */
export function applyPegSolitaireJump(
  pegs: PegSolitairePegs,
  { from, over, to }: PegSolitaireJump,
): PegSolitairePegs {
  return replacePegs(
    pegs,
    new Map([
      [from, false],
      [over, false],
      [to, true],
    ]),
  );
}

/** `jump` は、最後に跳んだ手を渡す。 */
export function revertPegSolitaireJump(
  pegs: PegSolitairePegs,
  { from, over, to }: PegSolitaireJump,
): PegSolitairePegs {
  return replacePegs(
    pegs,
    new Map([
      [from, true],
      [over, true],
      [to, false],
    ]),
  );
}
