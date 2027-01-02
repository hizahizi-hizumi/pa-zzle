import {
  createShuttleParkingExitTimeline,
  isShuttleParkingDeparture,
} from "@/games/shuttle-parking/play/exit-timeline";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  exitShuttleParkingCarGuarded,
  type ShuttleParkingGuardedExitBlock,
} from "@/games/shuttle-parking/puzzle/guarded-exit";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  type ShuttleParkingPuzzle,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

export type ShuttleParkingHowToPlayExample = {
  puzzle: ShuttleParkingPuzzle;
  /** この順に出した盤面から例を始める。 */
  setup: readonly ShuttleParkingCarId[];
  hintCarId: ShuttleParkingCarId;
};

export type ShuttleParkingExampleBoard = {
  puzzle: ShuttleParkingPuzzle;
  state: ShuttleParkingState;
  operation: ShuttleParkingOperation | null;
};

function exitInOrder(
  puzzle: ShuttleParkingPuzzle,
  carIds: readonly ShuttleParkingCarId[],
): ShuttleParkingState {
  return carIds.reduce((state, carId) => {
    const exit = exitShuttleParkingCar(puzzle, state, carId);
    if (exit.outcome !== "exited") {
      throw new Error(`Example car ${carId} must exit`);
    }
    return exit.state;
  }, createShuttleParkingInitialState(puzzle));
}

export function createShuttleParkingExampleBoard({
  puzzle,
  setup,
}: ShuttleParkingHowToPlayExample): ShuttleParkingExampleBoard {
  const state = exitInOrder(puzzle, setup);
  return { puzzle, state, operation: null };
}

export function tapShuttleParkingExampleCar(
  board: ShuttleParkingExampleBoard,
  carId: ShuttleParkingCarId,
  operationId: number,
  tappedAt: number,
): ShuttleParkingExampleBoard {
  const exit = exitShuttleParkingCarGuarded(board.puzzle, board.state, carId);
  switch (exit.outcome) {
    case "not-parked":
      return board;
    case "blocked": {
      const { outcome: _, ...block } = exit;
      return {
        ...board,
        operation: { id: operationId, type: "blocked", carId, ...block },
      };
    }
    case "exited":
      return {
        ...board,
        state: exit.state,
        operation: {
          id: operationId,
          type: "exited",
          carId,
          timeline: createShuttleParkingExitTimeline(
            board.state,
            carId,
            exit.events,
          ),
          startedAt: tappedAt,
        },
      };
  }
}

export type ShuttleParkingExampleVerdict = {
  exitable: boolean;
  tried: boolean;
  reason: ShuttleParkingGuardedExitBlock["reason"] | null;
  boardedCount: number;
  departedCount: number;
};

export function judgeShuttleParkingExample(
  board: ShuttleParkingExampleBoard,
  hintCarId: ShuttleParkingCarId,
): ShuttleParkingExampleVerdict {
  const { operation } = board;
  // ほかの車を押した後は、今の盤面で手がかりの車を出せるかを答える。
  if (operation?.carId === hintCarId && operation.type === "exited") {
    const { frames } = operation.timeline;
    return {
      exitable: true,
      tried: true,
      reason: null,
      boardedCount: board.state.boardedCount - (frames[0]?.boardedCount ?? 0),
      departedCount: frames.filter((frame, index) =>
        isShuttleParkingDeparture(frames[index - 1], frame),
      ).length,
    };
  }
  const exit = exitShuttleParkingCarGuarded(
    board.puzzle,
    board.state,
    hintCarId,
  );
  return {
    exitable: exit.outcome === "exited",
    tried: operation?.carId === hintCarId,
    reason: exit.outcome === "blocked" ? exit.reason : null,
    boardedCount: 0,
    departedCount: 0,
  };
}

const blueVertical = {
  row: 1,
  column: 1,
  orientation: "vertical",
  capacity: 2,
  color: "b",
} as const;

/** 前が空いた例、前を塞がれた例の順。 */
export const exitRuleExamples = [
  {
    puzzle: {
      lot: { size: 3, openSides: ["top", "right"], cars: [blueVertical] },
      passengers: ["b", "b"],
      bayCount: 2,
    },
    setup: [],
    hintCarId: 0,
  },
  {
    puzzle: {
      lot: {
        size: 3,
        openSides: ["top", "right"],
        cars: [
          blueVertical,
          {
            row: 0,
            column: 0,
            orientation: "horizontal",
            capacity: 2,
            color: "a",
          },
        ],
      },
      passengers: ["a", "a", "b", "b"],
      bayCount: 2,
    },
    setup: [],
    hintCarId: 0,
  },
] as const satisfies readonly ShuttleParkingHowToPlayExample[];

/** 赤の車を出すと、待っていた青の車にも続けて乗り、2台とも出発する。 */
export const boardRuleExample = {
  puzzle: {
    lot: {
      size: 4,
      openSides: ["top", "right"],
      cars: [
        {
          row: 1,
          column: 0,
          orientation: "horizontal",
          capacity: 2,
          color: "a",
        },
        {
          row: 0,
          column: 3,
          orientation: "vertical",
          capacity: 2,
          color: "b",
        },
        {
          row: 3,
          column: 1,
          orientation: "horizontal",
          capacity: 3,
          color: "c",
        },
      ],
    },
    passengers: ["a", "a", "b", "b", "c", "c", "c"],
    bayCount: 2,
  },
  setup: [1],
  hintCarId: 0,
} as const satisfies ShuttleParkingHowToPlayExample;

/** 赤の車が2台待つ所へ青の車を出すと、赤の乗客は先に入った2人乗りから乗る。 */
export const boardOrderExample = {
  puzzle: {
    lot: {
      size: 4,
      openSides: ["top", "right"],
      cars: [
        { row: 0, column: 0, orientation: "vertical", capacity: 2, color: "a" },
        { row: 0, column: 1, orientation: "vertical", capacity: 3, color: "a" },
        {
          row: 3,
          column: 2,
          orientation: "horizontal",
          capacity: 2,
          color: "b",
        },
      ],
    },
    passengers: ["b", "b", "a", "a", "a", "a", "a"],
    bayCount: 3,
  },
  setup: [0, 1],
  hintCarId: 2,
} as const satisfies ShuttleParkingHowToPlayExample;

/** 青の車が最後の待機枠を埋める例、枠が2つ空いていても、次の車で枠が全部埋まる例の順。先頭はどちらも赤。 */
export const baysRuleExamples = [
  {
    puzzle: {
      lot: {
        size: 4,
        openSides: ["top"],
        cars: [
          {
            row: 0,
            column: 0,
            orientation: "vertical",
            capacity: 2,
            color: "c",
          },
          {
            row: 0,
            column: 1,
            orientation: "vertical",
            capacity: 2,
            color: "b",
          },
          {
            row: 1,
            column: 3,
            orientation: "vertical",
            capacity: 2,
            color: "a",
          },
        ],
      },
      passengers: ["a", "a", "b", "b", "c", "c"],
      bayCount: 2,
    },
    setup: [0],
    hintCarId: 1,
  },
  {
    puzzle: {
      lot: {
        size: 4,
        openSides: ["top"],
        cars: [
          {
            row: 0,
            column: 0,
            orientation: "vertical",
            capacity: 2,
            color: "c",
          },
          {
            row: 0,
            column: 1,
            orientation: "vertical",
            capacity: 2,
            color: "b",
          },
          {
            row: 0,
            column: 3,
            orientation: "vertical",
            capacity: 2,
            color: "c",
          },
          {
            row: 2,
            column: 3,
            orientation: "vertical",
            capacity: 2,
            color: "a",
          },
        ],
      },
      passengers: ["a", "a", "b", "b", "c", "c", "c", "c"],
      bayCount: 3,
    },
    setup: [0],
    hintCarId: 1,
  },
] as const satisfies readonly ShuttleParkingHowToPlayExample[];

export const exitOperationExample = {
  puzzle: {
    lot: {
      size: 4,
      openSides: ["top"],
      cars: [
        { row: 1, column: 1, orientation: "vertical", capacity: 2, color: "a" },
        { row: 0, column: 3, orientation: "vertical", capacity: 3, color: "b" },
      ],
    },
    passengers: ["a", "b", "a", "b", "b"],
    bayCount: 2,
  },
  setup: [],
  hintCarId: 0,
} as const satisfies ShuttleParkingHowToPlayExample;
