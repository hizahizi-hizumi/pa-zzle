import { useState } from "react";

import {
  type FleetPuzzleShipDecision,
  type ShipDecisionInput,
  startShipDecisions,
  updateShipDecisions,
} from "@/games/fleet-puzzle/play/ship-decision";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";

function hasSameMarks(left: FleetPuzzleMarks, right: FleetPuzzleMarks) {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((mark, cellIndex) => mark === right[cellIndex]))
  );
}

function hasSameInput(left: ShipDecisionInput, right: ShipDecisionInput) {
  return (
    left.board === right.board &&
    left.round === right.round &&
    left.playing === right.playing &&
    left.operation?.id === right.operation?.id &&
    hasSameMarks(left.settledMarks, right.settledMarks)
  );
}

/** 盤面の移り変わりから、新しく決まった船を知らせる。 */
export function useShipDecision(
  input: ShipDecisionInput,
): FleetPuzzleShipDecision | null {
  const [state, setState] = useState(() => startShipDecisions(input));
  if (hasSameInput(state.observed, input)) {
    return state.decision;
  }

  // 船の姿が変わるのと同じ描画で知らせるため、描いた後の effect ではなく、描いている間に求める。
  const next = updateShipDecisions(state, input);
  setState(next);
  return next.decision;
}
