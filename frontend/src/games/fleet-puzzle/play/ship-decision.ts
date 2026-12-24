import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type {
  FleetPuzzleBoard,
  FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import { listFleetPuzzleDecidedShips } from "@/games/fleet-puzzle/puzzle/rules";

/** 遊ぶ人の操作で、船が1隻だと決まった知らせ。`id` は知らせごとに増やす。 */
export type FleetPuzzleShipDecision = {
  id: number;
  /** 同時に決まった船の、それぞれのマス。左から、または上から並べる。 */
  ships: readonly (readonly number[])[];
  /** 同じ瞬間に知らせる新しい操作の `id`。置いた後の待ち時間が過ぎたときと、指を離したときは、新しい操作が無いので `null`。 */
  operationId: number | null;
};

export type ShipDecisionInput = {
  board: FleetPuzzleBoard;
  /** 知らせに使う盤面。海へ進める途中かもしれない船を含めない。 */
  settledMarks: FleetPuzzleMarks;
  /** 待った・盤面を戻す・リセットの後は `null`。 */
  operation: Pick<FleetPuzzleOperation, "id"> | null;
  playing: boolean;
  /** 盤面を戻す・リセット・もう一度で変わる値。変わると、知らせた船を忘れる。 */
  round: string | number;
};

export type ShipDecisionState = {
  observed: ShipDecisionInput;
  /** 知らせ終えた船。1隻を、マスの並びの文字列で表す。 */
  announcedShips: ReadonlySet<string>;
  decision: FleetPuzzleShipDecision | null;
  nextId: number;
};

function listDecidedShipKeys({ board, settledMarks }: ShipDecisionInput) {
  return listFleetPuzzleDecidedShips(board, settledMarks).map(String);
}

/** 始めたときに決まっている船は、知らせ終えたものとする。 */
export function startShipDecisions(
  input: ShipDecisionInput,
): ShipDecisionState {
  return {
    observed: input,
    announcedShips: new Set(listDecidedShipKeys(input)),
    decision: null,
    nextId: 0,
  };
}

/**
 * 今の盤面で決まっている船のうち、まだ知らせていない船を知らせる。
 * 待ったで決まった姿へ戻った船と、クリアした手で決まった船は、知らせずに知らせ終えたものとする。
 */
export function updateShipDecisions(
  state: ShipDecisionState,
  input: ShipDecisionInput,
): ShipDecisionState {
  const { observed, announcedShips, nextId } = state;
  const { board, settledMarks, operation, playing, round } = input;
  if (board !== observed.board || round !== observed.round) {
    return { ...startShipDecisions(input), nextId };
  }
  const ships = listFleetPuzzleDecidedShips(board, settledMarks).filter(
    (ship) => !announcedShips.has(String(ship)),
  );
  const next = {
    ...state,
    observed: input,
    announcedShips:
      ships.length === 0
        ? announcedShips
        : new Set([...announcedShips, ...ships.map(String)]),
  };
  if (operation === null || !playing) {
    return { ...next, decision: null };
  }
  if (ships.length === 0) {
    return next;
  }
  return {
    ...next,
    decision: {
      id: nextId,
      ships,
      operationId:
        operation.id === observed.operation?.id ? null : operation.id,
    },
    nextId: nextId + 1,
  };
}
