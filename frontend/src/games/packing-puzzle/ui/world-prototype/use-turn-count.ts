import { useState } from "react";

/**
 * 回しても同じ形に戻るピースは `rotation` が4より早く一周する（正方形は変わらない）。回すたびに絵が90度ずつ進むよう、回した回数を数える。
 *
 * `turnedOperationId`: このピースを回した直前の操作。ほかの操作なら `null`。
 */
export function useTurnCount(
  rotation: number,
  turnedOperationId: number | null,
): number {
  const [turn, setTurn] = useState({
    rotation,
    turnedOperationId,
    count: rotation,
  });
  const turned =
    turnedOperationId !== null && turnedOperationId !== turn.turnedOperationId;
  if (!turned && turn.rotation === rotation) {
    return turn.count % 4;
  }
  const count = turned ? turn.count + 1 : rotation;
  setTurn({
    rotation,
    turnedOperationId: turnedOperationId ?? turn.turnedOperationId,
    count,
  });
  return count % 4;
}
