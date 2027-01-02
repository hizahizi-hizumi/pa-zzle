import {
  createUnlockedPipePuzzleState,
  findPipePuzzleNeighborCell,
  type PipePuzzleBoard,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { listPipeOpenings } from "@/games/pipe-puzzle/puzzle/pipe";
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
  /** 回したがまだ答えの向きでないときに、今の盤面から言う一言。1回で答えの向きになる手順では `null`。 */
  midwayMessage: TutorialMessage | null;
};

export type PipePuzzleTutorialHint = {
  cellIndex: number;
  message: TutorialMessage;
};

type PipePuzzleTutorialSituation = TutorialSituation<
  PipePuzzleTutorialRuleId,
  PipePuzzleTutorialStep
>;

const answer = parsePipePuzzleGrid(["╶┬┬┐", "┌┤││", "│╵│╵", "└╴└╴"]);
const start = parsePipePuzzleGrid(["╴┬┬┘", "└├──", "─╴│╴", "┐╵┐╵"]);

/** 盤面の端と、先に決まった隣の口だけで、1つずつ向きが決まっていく順のマス。 */
const readingOrder = [
  1, 2, 3, 7, 8, 12, 0, 4, 6, 5, 9, 10, 11, 13, 14, 15,
] as const;

export const pipePuzzleTutorialBoard: PipePuzzleBoard = answer.board;

const flowDetail = "右のパイプの口に合わせて回します";

const steps: readonly PipePuzzleTutorialStep[] = [
  {
    message: {
      headline: "パイプを押すと右に90度回ります",
      detail: "印のパイプを押して水を流します",
    },
    midwayMessage: null,
    introducedRuleId: null,
    cellIndex: 6,
  },
  {
    message: {
      headline: "口が向き合うと水が流れます",
      detail: flowDetail,
    },
    midwayMessage: {
      headline: "まだ右のパイプと口が向き合っていません",
      detail: flowDetail,
    },
    introducedRuleId: "flow",
    cellIndex: 0,
  },
  {
    message: {
      headline: "口は盤面の内側へ向けます",
      detail: "水が届いていても\n外を向いた口が残っています",
    },
    midwayMessage: {
      headline: "まだ口が盤面の外を向いています",
      detail: "口を2つとも内側へ向けます",
    },
    introducedRuleId: "edge",
    cellIndex: 3,
  },
  {
    message: {
      headline: "口は隣の口がある側へだけ向けます",
      detail: "右のパイプはこちらに口がありません",
    },
    midwayMessage: {
      headline: "まだ右のパイプへ口が向いています",
      detail: "口の無い側を右へ向けます",
    },
    introducedRuleId: "neighbor",
    cellIndex: 5,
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

function pointsOutsideBoard(
  { turns }: PipePuzzleBoardState,
  cellIndex: number,
): boolean {
  const { pipes } = pipePuzzleTutorialBoard;
  return listPipeOpenings(pipes[cellIndex]!, turns[cellIndex]!).some(
    (direction) =>
      findPipePuzzleNeighborCell(
        pipePuzzleTutorialBoard,
        cellIndex,
        direction,
      ) === null,
  );
}

/** 手を離した後の盤面で、次に回すマスと、今の向きのどこが合わないか。 */
export function findPipePuzzleTutorialHint(
  state: PipePuzzleBoardState,
): PipePuzzleTutorialHint | null {
  const cellIndex = readingOrder.find((index) => !isAnswerTurn(state, index));
  if (cellIndex === undefined) {
    return null;
  }
  return {
    cellIndex,
    message: pointsOutsideBoard(state, cellIndex)
      ? {
          headline: "このパイプは口が盤面の外を向いています",
          detail: "口は盤面の内側へ向けます",
        }
      : {
          headline: "このパイプは隣のパイプと口が合っていません",
          detail: "口は隣の口がある側へだけ向けます",
        },
  };
}

export const PIPE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay: TutorialMessage = {
  headline: "残りのパイプも回します",
  detail: "盤面の端と隣の口を見ると\n向きが1つに決まります",
};

const howToPlayGuide = "迷ったら「遊び方」の解き方のコツを見ます";

export const pipePuzzleTutorial: Tutorial<
  PipePuzzleTutorialRuleId,
  PipePuzzleTutorialStep,
  PipePuzzleBoardState,
  PipePuzzleTutorialAction
> = {
  intro: {
    purpose: "パイプを回して\n全部に水を届けるパズルです",
    goalCaption: "しずくのマスから水が流れます",
  },
  rules: [
    { id: "flow", label: "口が向き合うと水が流れます" },
    { id: "edge", label: "口は盤面の内側へ向けます" },
    { id: "neighbor", label: "口は隣の口がある側へだけ向けます" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "全部に水が届いて完成です",
      detail: `本番では決めたパイプを固定できます\n${howToPlayGuide}`,
    },
    play: {
      headline: "全部に水が届いて完成です",
      detail: `プレイ中の盤面では決めたパイプを固定できます\n${howToPlayGuide}`,
    },
  },
  start: () => createUnlockedPipePuzzleState(start.turns),
  goal: () => createUnlockedPipePuzzleState(answer.turns),
  perform: performPipePuzzleTutorialAction,
  describeViolation: ({ step }) => step?.midwayMessage ?? freePlay,
};

export const _private = { readingOrder };
