import { useState } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type {
  FleetPuzzleBoard,
  FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import { listFleetPuzzleNewlyFoundShips } from "@/games/fleet-puzzle/puzzle/rules";

/** 遊ぶ人の操作で、船が1隻だと決まった知らせ。`id` は知らせごとに増やす。 */
export type FleetPuzzleShipDecision = {
  id: number;
  /** 同時に決まった船の、それぞれのマス。左から、または上から並べる。 */
  ships: readonly (readonly number[])[];
  /** 同じ瞬間に知らせる操作の `id`。置いた後の待ち時間が過ぎて決まったときは `null`。 */
  operationId: number | null;
};

type ShipDecisionInput = {
  board: FleetPuzzleBoard;
  /** 知らせに使う盤面。海へ進める途中かもしれない船を含めない。 */
  settledMarks: FleetPuzzleMarks;
  /** 待った・盤面を戻す・リセットの後は `null`。 */
  operation: Pick<FleetPuzzleOperation, "id"> | null;
  playing: boolean;
};

type ObservedBoard = ShipDecisionInput & {
  decision: FleetPuzzleShipDecision | null;
  nextId: number;
};

function hasSameMarks(left: FleetPuzzleMarks, right: FleetPuzzleMarks) {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((mark, cellIndex) => mark === right[cellIndex]))
  );
}

function observe(previous: ObservedBoard, input: ShipDecisionInput) {
  const { board, settledMarks, operation, playing } = input;
  if (operation === null || !playing || board !== previous.board) {
    return { ...previous, ...input, decision: null };
  }
  const ships = hasSameMarks(previous.settledMarks, settledMarks)
    ? []
    : listFleetPuzzleNewlyFoundShips(
        board,
        previous.settledMarks,
        settledMarks,
      );
  if (ships.length === 0) {
    return { ...previous, ...input };
  }
  return {
    ...input,
    decision: {
      id: previous.nextId,
      ships,
      operationId:
        operation.id === previous.operation?.id ? null : operation.id,
    },
    nextId: previous.nextId + 1,
  };
}

/**
 * 盤面の移り変わりから、新しく決まった船を知らせる。
 * 開いたときにすでに決まっている船と、待った・盤面を戻す・リセットで決まった姿へ戻った船と、クリアした手で決まった船は知らせない。
 */
export function useShipDecision(
  input: ShipDecisionInput,
): FleetPuzzleShipDecision | null {
  const [observed, setObserved] = useState<ObservedBoard>(() => ({
    ...input,
    decision: null,
    nextId: 0,
  }));
  const changed =
    input.board !== observed.board ||
    input.operation?.id !== observed.operation?.id ||
    input.playing !== observed.playing ||
    !hasSameMarks(input.settledMarks, observed.settledMarks);
  if (!changed) {
    return observed.decision;
  }

  // 船の姿が変わるのと同じ描画で知らせるため、描いた後の effect ではなく、描いている間に比べる。
  const next = observe(observed, input);
  setObserved(next);
  return next.decision;
}
