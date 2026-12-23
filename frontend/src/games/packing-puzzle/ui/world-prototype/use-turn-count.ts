import { useState } from "react";

import {
  countPackingPuzzleOrientations,
  type PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** 180度で同じ形に戻る形は `rotation` が2で一周する。回すたびに絵が90度ずつ進むよう、回した回数を足していく。 */
export function useTurnCount(
  shape: PackingPuzzleShape,
  rotation: number,
): number {
  const [turn, setTurn] = useState({ rotation, count: rotation });
  if (turn.rotation === rotation) {
    return turn.count % 4;
  }
  const orientationCount = countPackingPuzzleOrientations(shape);
  const step = (rotation - turn.rotation + orientationCount) % orientationCount;
  const count = turn.count + step;
  setTurn({ rotation, count });
  return count % 4;
}
