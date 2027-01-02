import {
  findPegSolitaireHole,
  type PegSolitaireBoard,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireBoardState,
  type PegSolitaireOperationDetail,
} from "@/games/peg-solitaire/puzzle/board-operation";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
  listPegSolitaireJumps,
  type PegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type PegSolitaireTutorialRuleId = "jump" | "last-peg";

export type PegSolitaireTutorialStep =
  TutorialStep<PegSolitaireTutorialRuleId> & {
    jump: Pick<PegSolitaireJump, "from" | "to">;
    /** 手本の指に、押すのと引くのとどちらをさせるか。盤はどちらの操作も受ける。 */
    gesture: "press" | "drag";
  };

export type PegSolitaireTutorialBoardState = PegSolitaireBoardState & {
  /** 直前に成り立った操作。 */
  operation: PegSolitaireOperationDetail | null;
  /** 行き詰まったときに戻る、1手前の並び。 */
  pegsBeforeStuck: PegSolitairePegs | null;
};

export type PegSolitaireTutorialSituation = TutorialSituation<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialStep
>;

const start = parsePegSolitaireGrid([
  "  ...  ",
  "  ..#  ",
  "....#..",
  ".#.....",
  "..#....",
  "  #..  ",
  "  ...  ",
]);

const goal = parsePegSolitaireGrid([
  "  ...  ",
  "  ...  ",
  ".......",
  "..#....",
  ".......",
  "  ...  ",
  "  ...  ",
]);

export const pegSolitaireTutorialBoard: PegSolitaireBoard = start.board;

function getHole(row: number, column: number): number {
  const holeIndex = findPegSolitaireHole(pegSolitaireTutorialBoard, {
    row,
    column,
  });
  if (holeIndex === null) {
    throw new RangeError(`No hole at ${row},${column}`);
  }
  return holeIndex;
}

const steps: readonly PegSolitaireTutorialStep[] = [
  {
    message: {
      headline: "ペグを押してから\n2つ先の穴を押します",
      detail: "間のペグを跳び越えます\n跳び越されたペグは消えます",
    },
    introducedRuleId: "jump",
    jump: { from: getHole(1, 4), to: getHole(3, 4) },
    gesture: "press",
  },
  {
    message: {
      headline: "ペグを引っ張っても跳ばせます",
      detail: "2つ先の穴まで引いて離します",
    },
    introducedRuleId: null,
    jump: { from: getHole(5, 2), to: getHole(3, 2) },
    gesture: "drag",
  },
];

function createBoardState(
  pegs: PegSolitairePegs,
): PegSolitaireTutorialBoardState {
  return {
    pegs,
    selectedHoleIndex: null,
    operation: null,
    pegsBeforeStuck: null,
  };
}

function isStepAction(
  { jump: { from, to } }: PegSolitaireTutorialStep,
  selectedHoleIndex: number | null,
  action: PegSolitaireAction,
): boolean {
  return action.type === "drop"
    ? action.from === from && action.to === to
    : action.holeIndex === (selectedHoleIndex === null ? from : to);
}

function performPegSolitaireTutorialAction(
  { step }: PegSolitaireTutorialSituation,
  state: PegSolitaireTutorialBoardState,
  action: PegSolitaireAction,
): { state: PegSolitaireTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { pegs, selectedHoleIndex, pegsBeforeStuck } = state;
  if (pegsBeforeStuck !== null) {
    return { state: createBoardState(pegsBeforeStuck), outcome: "continued" };
  }
  if (step !== null && !isStepAction(step, selectedHoleIndex, action)) {
    return { state, outcome: "ignored" };
  }
  const change = operatePegSolitaireBoard(
    pegSolitaireTutorialBoard,
    { pegs, selectedHoleIndex },
    action,
  );
  if (change === null) {
    return { state, outcome: "ignored" };
  }
  const { operation } = change;
  const next = { ...change.state, operation, pegsBeforeStuck: null };
  if (operation.type !== "jumped") {
    return { state: next, outcome: "continued" };
  }
  if (step !== null) {
    return { state: next, outcome: "stepped" };
  }
  if (isPegSolitaireCleared(next.pegs)) {
    return { state: next, outcome: "solved" };
  }
  return isPegSolitaireStuck(pegSolitaireTutorialBoard, next.pegs)
    ? { state: { ...next, pegsBeforeStuck: pegs }, outcome: "violated" }
    : { state: next, outcome: "continued" };
}

function findClearingJump(pegs: PegSolitairePegs): PegSolitaireJump | null {
  return (
    listPegSolitaireJumps(pegSolitaireTutorialBoard, pegs).find((jump) => {
      const jumped = applyPegSolitaireJump(pegs, jump);
      return isPegSolitaireCleared(jumped) || findClearingJump(jumped) !== null;
    }) ?? null
  );
}

/** 手を離した後の盤で、最後の1つまで跳べる次の手。行き詰まった盤では null。 */
export function findPegSolitaireTutorialHint({
  pegs,
}: PegSolitaireTutorialBoardState): PegSolitaireJump | null {
  return findClearingJump(pegs);
}

export const PEG_SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const howToPlayGuide = "迷ったら「遊び方」を見ます";

export const pegSolitaireTutorial: Tutorial<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialStep,
  PegSolitaireTutorialBoardState,
  PegSolitaireAction
> = {
  intro: {
    purpose: "ペグを跳ばして消していき\n最後の1つにするパズルです",
    goalCaption: "どの穴に残ってもかまいません",
  },
  rules: [
    { id: "jump", label: "隣のペグを跳び越えると そのペグが消えます" },
    { id: "last-peg", label: "離れたペグが残ると 跳べなくなります" },
  ],
  steps,
  freePlay: {
    headline: "最後の1つになるまで跳ばします",
    detail: "離れたペグを残さないように\n跳ばす順を考えます",
  },
  completion: {
    home: {
      headline: "最後の1つになって完成です",
      detail: howToPlayGuide,
    },
    play: {
      headline: "最後の1つになって完成です",
      detail: howToPlayGuide,
    },
  },
  start: () => createBoardState(start.pegs),
  goal: () => createBoardState(goal.pegs),
  perform: performPegSolitaireTutorialAction,
  describeViolation: () => ({
    headline: "離れた2つが残って\n跳べなくなりました",
    detail: "盤を押すと1手前に戻ります",
  }),
};
