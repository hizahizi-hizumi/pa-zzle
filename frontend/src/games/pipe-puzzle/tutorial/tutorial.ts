import {
  createUnlockedPipePuzzleState,
  findPipePuzzleNeighborCell,
  type PipePuzzleBoard,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  getOppositePipeDirection,
  listPipeOpenings,
  type PipeDirection,
  pipeDirections,
} from "@/games/pipe-puzzle/puzzle/pipe";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import { turnPipePuzzlePipe } from "@/games/pipe-puzzle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type PipePuzzleTutorialRuleId = "flow" | "edge" | "neighbor";

export type PipePuzzleTutorialAction = { cellIndex: number };

export type PipePuzzleTutorialStep = TutorialStep<PipePuzzleTutorialRuleId> & {
  /** この手順で答えの向きまで回すマス。 */
  cellIndex: number;
  /** 向きを決めるのに見る、隣のパイプのマス。 */
  decidingCellIndices: readonly number[];
  /** 回したがまだ答えの向きでないときに、今の盤面から言う一言。1回で答えの向きになる手順では `null`。 */
  midwayMessage: TutorialMessage | null;
};

export type PipePuzzleTutorialHint = {
  cellIndex: number;
  /** 口の合っていない隣のマス。盤面の外を向いているときは空。 */
  decidingCellIndices: readonly number[];
  message: TutorialMessage;
};

type PipePuzzleTutorialSituation = TutorialSituation<
  PipePuzzleTutorialRuleId,
  PipePuzzleTutorialStep
>;

const answer = parsePipePuzzleGrid(["╶┬┬┐", "┌┤││", "│╵│╵", "└╴└╴"]);
const start = parsePipePuzzleGrid(["╴┬┬┘", "└├──", "─╵│╴", "┐╵┐╵"]);

/** 盤面の端と、先に決まった隣の口だけで、1つずつ向きが決まっていく順のマス。 */
const readingOrder = [
  1, 2, 3, 7, 8, 12, 0, 4, 6, 5, 9, 10, 11, 13, 14, 15,
] as const;

export const pipePuzzleTutorialBoard: PipePuzzleBoard = answer.board;

const flowRule = "隣どうしのパイプの口が向き合うと";
const edgeRule = "口は盤面の内側へ向けます";

const steps: readonly PipePuzzleTutorialStep[] = [
  {
    message: {
      headline: "パイプを押すと右に90度回ります",
      detail: "印のパイプを押して水を流します",
    },
    midwayMessage: null,
    introducedRuleId: null,
    cellIndex: 6,
    decidingCellIndices: [],
  },
  {
    message: {
      headline: `${flowRule}\n水が流れます`,
      detail: "印のパイプを回して\n右のパイプの口と向き合わせます",
    },
    midwayMessage: {
      headline: "まだ右のパイプと口が向き合っていません",
      detail: "向き合うまで続けて回します",
    },
    introducedRuleId: "flow",
    cellIndex: 0,
    decidingCellIndices: [1],
  },
  {
    message: {
      headline: edgeRule,
      detail: "水が届いていても\n口が盤面の外を向いていたら回します",
    },
    midwayMessage: {
      headline: "まだ口が盤面の外を向いています",
      detail: "口が2つとも内側を向くまで回します",
    },
    introducedRuleId: "edge",
    cellIndex: 3,
    decidingCellIndices: [],
  },
  {
    message: {
      headline: "向きが決まったパイプを見て\n隣のパイプの向きを決めます",
      detail:
        "上のパイプとは口を向き合わせて\n右のパイプには口の無い側を向けます",
    },
    midwayMessage: {
      headline: "まだ口が右のパイプを向いています",
      detail: "口の無い側が右を向くまで回します",
    },
    introducedRuleId: "neighbor",
    cellIndex: 5,
    decidingCellIndices: [1, 6],
  },
];

function isAnswerTurn(state: PipePuzzleBoardState, cellIndex: number): boolean {
  return state.turns[cellIndex] === answer.turns[cellIndex];
}

function performPipePuzzleTutorialAction(
  { step }: PipePuzzleTutorialSituation,
  state: PipePuzzleBoardState,
  { cellIndex }: PipePuzzleTutorialAction,
): { state: PipePuzzleBoardState; outcome: TutorialMoveOutcome } {
  if (step !== null && cellIndex !== step.cellIndex) {
    return { state, outcome: "ignored" };
  }
  const next = turnPipePuzzlePipe(pipePuzzleTutorialBoard, state, cellIndex);
  if (step !== null) {
    return {
      state: next,
      outcome: isAnswerTurn(next, cellIndex) ? "stepped" : "violated",
    };
  }
  return {
    state: next,
    outcome: isPipePuzzleSolved(pipePuzzleTutorialBoard, next.turns)
      ? "solved"
      : "continued",
  };
}

const directionNames = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<PipeDirection, string>;

function hasOpening(
  { turns }: PipePuzzleBoardState,
  cellIndex: number,
  direction: PipeDirection,
): boolean {
  return listPipeOpenings(
    pipePuzzleTutorialBoard.pipes[cellIndex]!,
    turns[cellIndex]!,
  ).includes(direction);
}

function findNeighbor(
  cellIndex: number,
  direction: PipeDirection,
): number | null {
  return findPipePuzzleNeighborCell(
    pipePuzzleTutorialBoard,
    cellIndex,
    direction,
  );
}

/** 手を離した後の盤面で、次に回すマスと、今の向きのどこが合わないか。 */
export function findPipePuzzleTutorialHint(
  state: PipePuzzleBoardState,
): PipePuzzleTutorialHint | null {
  const order = readingOrder.findIndex((index) => !isAnswerTurn(state, index));
  const cellIndex = readingOrder[order];
  if (cellIndex === undefined) {
    return null;
  }
  const pointsOutside = pipeDirections.some(
    (direction) =>
      hasOpening(state, cellIndex, direction) &&
      findNeighbor(cellIndex, direction) === null,
  );
  // 順のうち前のマスは、どれも答えの向きになっている。
  const settledCells: readonly number[] = readingOrder.slice(0, order);
  const mismatched = pipeDirections.find((direction) => {
    const neighbor = findNeighbor(cellIndex, direction);
    return (
      neighbor !== null &&
      settledCells.includes(neighbor) &&
      hasOpening(state, neighbor, getOppositePipeDirection(direction)) !==
        hasOpening(state, cellIndex, direction)
    );
  });
  if (pointsOutside || mismatched === undefined) {
    return {
      cellIndex,
      decidingCellIndices: [],
      message: {
        headline: "このパイプは口が盤面の外を向いています",
        detail: edgeRule,
      },
    };
  }
  const neighborName = `${directionNames[mismatched]}のパイプ`;
  const facingSide = directionNames[getOppositePipeDirection(mismatched)];
  return {
    cellIndex,
    decidingCellIndices: [findNeighbor(cellIndex, mismatched)!],
    message: hasOpening(state, cellIndex, mismatched)
      ? {
          headline: `このパイプは口が${neighborName}を向いています`,
          detail: `${neighborName}は${facingSide}に口が無いので\n口の無い側を${directionNames[mismatched]}へ向けます`,
        }
      : {
          headline: `このパイプは${neighborName}と\n口が向き合っていません`,
          detail: `${neighborName}は${facingSide}に口があるので\n口を${directionNames[mismatched]}へ向けます`,
        },
  };
}

export const PIPE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay: TutorialMessage = {
  headline: "残りのパイプも\n盤面の端から順に向きを決めます",
  detail: "水が届いていないパイプも\n向きが決まったパイプの隣から回します",
};

const howToPlayGuide = "迷ったら「遊び方」の解き方のコツを見ます";

export const pipePuzzleTutorial: Tutorial<
  PipePuzzleTutorialRuleId,
  PipePuzzleTutorialStep,
  PipePuzzleBoardState,
  PipePuzzleTutorialAction
> = {
  intro: {
    purpose: "パイプを回して\n全部のパイプに水を届けるパズルです",
    goalCaption: "しずくのマスから水が流れます",
  },
  rules: [
    { id: "flow", label: `${flowRule}水が流れます` },
    { id: "edge", label: edgeRule },
    { id: "neighbor", label: "向きが決まったパイプを見て隣の向きを決めます" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "全部のパイプに\n水が届いて完成です",
      detail: `本番ではパイプを長押しで固定すると回らなくなります\n${howToPlayGuide}`,
    },
    play: {
      headline: "全部のパイプに\n水が届いて完成です",
      detail: `プレイ中はパイプを長押しで固定すると回らなくなります\n${howToPlayGuide}`,
    },
  },
  start: () => createUnlockedPipePuzzleState(start.turns),
  goal: () => createUnlockedPipePuzzleState(answer.turns),
  perform: performPipePuzzleTutorialAction,
  describeViolation: ({ step }) => step?.midwayMessage ?? freePlay,
};

export const _private = { readingOrder };
