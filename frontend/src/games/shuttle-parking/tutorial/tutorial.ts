import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import { createShuttleParkingClearability } from "@/games/shuttle-parking/puzzle/clearability";
import type {
  ShuttleParkingCarId,
  ShuttleParkingColor,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  isShuttleParkingCleared,
  isShuttleParkingStuck,
  type ShuttleParkingBoardingEvent,
  type ShuttleParkingExitBlock,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/** `sameColor` は手順で教えず、解き終えたときの振り返りでだけ見せる。 */
export type ShuttleParkingTutorialRuleId =
  | "board"
  | "path"
  | "bays"
  | "sameColor";

export type ShuttleParkingTutorialAction =
  | { type: "exit"; carId: ShuttleParkingCarId }
  | { type: "undo" };

export type ShuttleParkingTutorialStep =
  TutorialStep<ShuttleParkingTutorialRuleId> & {
    /** `null` の手順では印を付けず、どの車を出すかを自分で選ばせる。 */
    carId: ShuttleParkingCarId | null;
  };

export type ShuttleParkingTutorialMove =
  | {
      type: "exited";
      id: number;
      carId: ShuttleParkingCarId;
      side: ShuttleParkingSide;
      before: ShuttleParkingState;
      events: readonly ShuttleParkingBoardingEvent[];
    }
  | ({
      type: "blocked";
      id: number;
      carId: ShuttleParkingCarId;
    } & ShuttleParkingExitBlock)
  /** 印と違う車を押した。 */
  | { type: "off-step"; id: number; carId: ShuttleParkingCarId }
  | { type: "undone"; id: number };

export type ShuttleParkingTutorialBoardState = {
  state: ShuttleParkingState;
  history: readonly ShuttleParkingState[];
  lastMove: ShuttleParkingTutorialMove | null;
};

export type ShuttleParkingTutorialSituation = TutorialSituation<
  ShuttleParkingTutorialRuleId,
  ShuttleParkingTutorialStep
>;

/**
 * ```text
 * 450..     車0 赤3人  車1 青2人  車2 黄3人
 * 450..     車3 黄3人  車4 黄2人  車5 黄2人
 * .203.
 * .213.
 * .213.
 * ```
 *
 * 車5・車2を出すと、待機枠2つのうち1つに黄の車2が残り、先頭は赤になる。
 * 赤の車0を出せば続けられ、黄の車3・4は最後の待機枠を埋めて手詰まりになる。
 */
export const shuttleParkingTutorialProblem: ShuttleParkingProblem = {
  lot: {
    size: 5,
    openSides: ["top"],
    cars: [
      { row: 0, column: 2, orientation: "vertical", capacity: 3, color: "a" },
      { row: 3, column: 2, orientation: "vertical", capacity: 2, color: "b" },
      { row: 2, column: 1, orientation: "vertical", capacity: 3, color: "c" },
      { row: 2, column: 3, orientation: "vertical", capacity: 3, color: "c" },
      { row: 0, column: 0, orientation: "vertical", capacity: 2, color: "c" },
      { row: 0, column: 1, orientation: "vertical", capacity: 2, color: "c" },
    ],
  },
  passengers: Array.from("cccaccaccabcbcc") as ShuttleParkingColor[],
  bayCount: 2,
};

export const SHUTTLE_PARKING_TUTORIAL_SOLUTION = [5, 2, 0, 3, 1, 4] as const;

const steps: readonly ShuttleParkingTutorialStep[] = [
  {
    message: {
      headline: "車をタップして待機枠へ出します",
      detail: "列の先頭から順に同じ色の乗客が乗ります",
    },
    introducedRuleId: "board",
    carId: 5,
  },
  {
    message: {
      headline: "前に車があると出られません\n前が空いた黄の車を出します",
      detail: null,
    },
    introducedRuleId: "path",
    carId: 2,
  },
  {
    message: {
      headline: "待機枠は2台までです\n先頭の乗客が乗れる車を選んで出します",
      detail: "待機枠が全部埋まって誰も乗れないと手詰まりです",
    },
    introducedRuleId: "bays",
    carId: null,
  },
];

const GUIDED_EXIT_COUNT = steps.filter(({ carId }) => carId !== null).length;

const clearability = createShuttleParkingClearability(
  shuttleParkingTutorialProblem,
);

function createGoalState(): ShuttleParkingState {
  return SHUTTLE_PARKING_TUTORIAL_SOLUTION.reduce((state, carId) => {
    const exit = exitShuttleParkingCar(
      shuttleParkingTutorialProblem,
      state,
      carId,
    );
    if (exit.outcome !== "exited") {
      throw new Error(`Tutorial car ${carId} must exit`);
    }
    return exit.state;
  }, createShuttleParkingInitialState(shuttleParkingTutorialProblem));
}

export function isShuttleParkingTutorialStuck({
  state,
}: ShuttleParkingTutorialBoardState): boolean {
  return isShuttleParkingStuck(shuttleParkingTutorialProblem, state);
}

export function canUndoShuttleParkingTutorial(
  board: ShuttleParkingTutorialBoardState,
): boolean {
  return board.history.length > GUIDED_EXIT_COUNT;
}

function perform(
  situation: ShuttleParkingTutorialSituation,
  board: ShuttleParkingTutorialBoardState,
  action: ShuttleParkingTutorialAction,
): {
  state: ShuttleParkingTutorialBoardState;
  outcome: TutorialMoveOutcome;
} {
  const id = (board.lastMove?.id ?? 0) + 1;
  if (action.type === "undo") {
    if (!canUndoShuttleParkingTutorial(board)) {
      return { state: board, outcome: "ignored" };
    }
    return {
      state: {
        state: board.history.at(-1)!,
        history: board.history.slice(0, -1),
        lastMove: { type: "undone", id },
      },
      outcome: "continued",
    };
  }

  const { carId } = action;
  const exit = exitShuttleParkingCar(
    shuttleParkingTutorialProblem,
    board.state,
    carId,
  );
  if (exit.outcome === "not-parked") {
    return { state: board, outcome: "ignored" };
  }
  if (exit.outcome === "blocked") {
    const { outcome: _, ...block } = exit;
    return {
      state: { ...board, lastMove: { type: "blocked", id, carId, ...block } },
      outcome: "violated",
    };
  }

  const { step } = situation;
  const stepCarId = step?.carId ?? null;
  if (stepCarId !== null && stepCarId !== carId) {
    return {
      state: { ...board, lastMove: { type: "off-step", id, carId } },
      outcome: "violated",
    };
  }

  const state: ShuttleParkingTutorialBoardState = {
    state: exit.state,
    history: [...board.history, board.state],
    lastMove: {
      type: "exited",
      id,
      carId,
      side: exit.side,
      before: board.state,
      events: exit.events,
    },
  };
  if (isShuttleParkingCleared(shuttleParkingTutorialProblem, exit.state)) {
    return { state, outcome: "solved" };
  }
  if (isShuttleParkingTutorialStuck(state)) {
    return { state, outcome: "violated" };
  }
  if (step) {
    return { state, outcome: "stepped" };
  }
  return { state, outcome: "continued" };
}

const freePlay: TutorialMessage = {
  headline: "先頭の乗客に合わせて残りの車も出し\n全員を送り出します",
  detail: null,
};

function describeViolation(
  situation: ShuttleParkingTutorialSituation,
  board: ShuttleParkingTutorialBoardState,
): TutorialMessage {
  if (isShuttleParkingTutorialStuck(board)) {
    return {
      headline: "待機枠が全部埋まって誰も乗れず\n手詰まりです",
      detail: `「${PLAY_OPERATION_LABELS.undo}」で戻して別の車を出します`,
    };
  }
  const move = board.lastMove;
  switch (move?.type) {
    // 待機枠がいっぱいで出せない盤面は必ず手詰まりなので、ここへは来ない。
    case "blocked":
      return {
        headline: "前に車があるので\nこの車はまだ出られません",
        detail: null,
      };
    case "off-step":
      return { headline: "指さしている車をタップします", detail: null };
    default:
      return situation.step?.message ?? freePlay;
  }
}

export const shuttleParkingTutorial = {
  intro: {
    purpose: "駐車場の車を出して\n列の乗客を同じ色の車で送り出すパズルです",
    goalCaption: "全員を送り出せばクリアです",
  },
  rules: [
    { id: "board", label: "乗客は列の先頭から順に同じ色の車に乗る" },
    { id: "path", label: "前に車があると出られない" },
    { id: "bays", label: "待機枠が全部埋まって誰も乗れないと手詰まり" },
    { id: "sameColor", label: "同じ色が2台なら先に入った車から乗る" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "全員を送り出しました",
      detail:
        "本番は待機枠が4つで、列はもっと長くなります\n列の先を読んで、車を出す順を決めます",
    },
    play: {
      headline: "全員を送り出しました",
      detail: "プレイに戻って続けましょう",
    },
  },
  start: () => ({
    state: createShuttleParkingInitialState(shuttleParkingTutorialProblem),
    history: [],
    lastMove: null,
  }),
  goal: () => ({ state: createGoalState(), history: [], lastMove: null }),
  perform,
  describeViolation,
} as const satisfies Tutorial<
  ShuttleParkingTutorialRuleId,
  ShuttleParkingTutorialStep,
  ShuttleParkingTutorialBoardState,
  ShuttleParkingTutorialAction
>;

export function getShuttleParkingTutorialStepCarId(
  situation: ShuttleParkingTutorialSituation,
): ShuttleParkingCarId | null {
  return situation.step?.carId ?? null;
}

export function findShuttleParkingTutorialHintCarId(
  board: ShuttleParkingTutorialBoardState,
): ShuttleParkingCarId | null {
  return (
    board.state.parkedCarIds.find((carId) => {
      const exit = exitShuttleParkingCar(
        shuttleParkingTutorialProblem,
        board.state,
        carId,
      );
      return exit.outcome === "exited" && clearability.canClear(exit.state);
    }) ?? null
  );
}

export const SHUTTLE_PARKING_TUTORIAL_PROGRESS_STEP_COUNT =
  shuttleParkingTutorialProblem.lot.cars.length;

export function getShuttleParkingTutorialProgressRatio({
  state,
}: ShuttleParkingTutorialBoardState): number {
  return (
    (SHUTTLE_PARKING_TUTORIAL_PROGRESS_STEP_COUNT - state.parkedCarIds.length) /
    SHUTTLE_PARKING_TUTORIAL_PROGRESS_STEP_COUNT
  );
}
