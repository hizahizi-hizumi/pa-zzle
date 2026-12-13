import {
  type IceFloorMazeBoard,
  parseIceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import {
  applyIceFloorMazeSlide,
  type IceFloorMazeDirection,
  slideIceFloorMazePiece,
} from "@/games/ice-floor-maze/puzzle/rules";
import {
  createIceFloorMazeInitialState,
  type IceFloorMazeState,
} from "@/games/ice-floor-maze/puzzle/state";

export type IceFloorMazeExampleCaptionKind =
  | { kind: "outcome"; focus?: IceFloorMazeExampleEffect }
  | { kind: "goal" }
  | { kind: "verdict"; move: IceFloorMazeExampleMove }
  | { kind: "cover" };

export type IceFloorMazeExampleMove = "crumble" | "push-snow" | "push-block";

export type IceFloorMazeExampleEffect = "crumble" | "crack" | "cover";

export type IceFloorMazeHowToPlayExample = {
  board: IceFloorMazeBoard;
  start: number;
  goal: number | null;
  hints: readonly IceFloorMazeDirection[];
  caption?: IceFloorMazeExampleCaptionKind;
};

function parseMarkedBoard(rows: readonly string[]): {
  board: IceFloorMazeBoard;
  start: number;
  goal: number | null;
} {
  const width = rows[0]?.length ?? 0;
  let start: number | null = null;
  let goal: number | null = null;
  const plainRows = rows.map((row, y) =>
    Array.from(row, (notation, x) => {
      if (notation === "S") {
        start = y * width + x;
        return ".";
      }
      if (notation === "G") {
        goal = y * width + x;
        return ".";
      }
      return notation;
    }).join(""),
  );
  if (start === null) {
    throw new RangeError("How-to-play board needs a start");
  }
  return { board: parseIceFloorMazeBoard(plainRows), start, goal };
}

function defineExample(
  rows: readonly string[],
  hints: readonly IceFloorMazeDirection[],
  caption?: IceFloorMazeExampleCaptionKind,
): IceFloorMazeHowToPlayExample {
  return { ...parseMarkedBoard(rows), hints, caption };
}

export function applyIceFloorMazeHowToPlayDirections(
  board: IceFloorMazeBoard,
  origin: IceFloorMazeState,
  directions: readonly IceFloorMazeDirection[],
): IceFloorMazeState {
  return directions.reduce((state, direction) => {
    const slide = slideIceFloorMazePiece(board, state, direction);
    return slide.status === "slid"
      ? applyIceFloorMazeSlide(state, slide)
      : state;
  }, origin);
}

function createGoalFigure() {
  const { board, start, goal } = parseMarkedBoard([
    "...S.#",
    "#.....",
    "..#...",
    "...G#.",
    "......",
    ".#..#.",
  ]);
  if (goal === null) {
    throw new RangeError("How-to-play goal figure needs a goal");
  }
  const solution: readonly IceFloorMazeDirection[] = [
    "down",
    "left",
    "up",
    "right",
  ];
  return { board, start, goal, solution };
}

export const goalFigure = createGoalFigure();

export const slideRuleExample = defineExample(
  [".....", "S..#.", "....."],
  ["right"],
  { kind: "outcome" },
);

export const goalRuleExamples = [
  defineExample(["....", "S.G#", "...."], ["right"], { kind: "goal" }),
  defineExample(["....", "S.G.", "...."], ["right"], { kind: "goal" }),
] as const;

export const floorRuleExample = defineExample(
  [".....", "S.o..", "....."],
  ["right", "right"],
  { kind: "outcome" },
);

export const thinIceRuleExample = defineExample(
  [".....", "Sc...", "....."],
  ["right", "left"],
  { kind: "outcome", focus: "crack" },
);

export const brittleRockRuleExamples = [
  defineExample(["....", "S.b.", "...."], ["right", "right"], {
    kind: "verdict",
    move: "crumble",
  }),
  defineExample(["....", ".Sb.", "...."], ["right"], {
    kind: "verdict",
    move: "crumble",
  }),
] as const;

export const snowRuleExamples = [
  defineExample(["....", "S.s.", "...."], ["right", "right"], {
    kind: "verdict",
    move: "push-snow",
  }),
  defineExample(["....", "S.s#", "...."], ["right"], {
    kind: "verdict",
    move: "push-snow",
  }),
] as const;

export const slidingBlockRuleExamples = [
  defineExample(["....", "S.m.", "...."], ["right"], {
    kind: "verdict",
    move: "push-block",
  }),
  defineExample(["....", ".Sm.", "...."], ["right"], {
    kind: "verdict",
    move: "push-block",
  }),
] as const;

export const coveredGoalRuleExamples = [
  defineExample(["....", "S.sG", "...."], ["right"], { kind: "cover" }),
  defineExample(["....", "S.mG", "...."], ["right"], { kind: "cover" }),
] as const;

export const slideOperationExample = defineExample(
  ["S...", "....", "...."],
  ["right", "down"],
);

/**
 * もうゴールに止まれないことを知らせる盤面。ゴールの先にも隣にも止め役が無く、どう滑ってもゴールを通り過ぎる。
 * ルールの例（`goalRuleExamples` の右）を右へ滑らせ、ゴールを通り過ぎた後の姿。
 * ゴールが雪山で埋まった盤面では、本番と同じくゴールの印を描かず、止まれないわけが図から読めないので使わない。
 */
function createTrappedFigure() {
  const { board, start, goal } = goalRuleExamples[1];
  const direction = "right";
  return {
    board,
    goal,
    state: applyIceFloorMazeHowToPlayDirections(
      board,
      createIceFloorMazeInitialState(board, start),
      [direction],
    ),
    trail: { direction, from: start },
  } as const;
}

export const trappedFigure = createTrappedFigure();
