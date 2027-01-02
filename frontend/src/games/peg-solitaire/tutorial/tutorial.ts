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
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type PegSolitaireTutorialRuleId = "jump" | "apart";

export type PegSolitaireTutorialAction = PegSolitaireAction | { type: "undo" };

export type PegSolitaireTutorialGuide = {
  jump: Pick<PegSolitaireJump, "from" | "to">;
  /** 手本の指に、押すのと引くのとどちらをさせるか。盤はどちらの操作も受ける。 */
  gesture: "press" | "drag";
};

export type PegSolitaireTutorialStep =
  TutorialStep<PegSolitaireTutorialRuleId> & {
    /** 手本の手。無い手順では、跳ばすペグを利用者が選ぶ。 */
    guide: PegSolitaireTutorialGuide | null;
  };

export type PegSolitaireTutorialBoardState = PegSolitaireBoardState & {
  /** 直前に成り立った操作。 */
  operation: PegSolitaireOperationDetail | null;
  /** 自分で選んだ手を取り消すときに戻る並び。新しいものほど後ろ。 */
  undoPegs: readonly PegSolitairePegs[];
};

export type PegSolitaireTutorialSituation = TutorialSituation<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialStep
>;

const { undo } = PLAY_OPERATION_LABELS;

// 「待った」も盤の下に並べるので、狭い画面でもペグを押し分けられるよう、本番より小さい十字にする。
const start = parsePegSolitaireGrid([
  " ... ",
  ".##..",
  ".##..",
  "..#..",
  " #.. ",
]);

const goal = parsePegSolitaireGrid([
  " ... ",
  ".....",
  ".#...",
  ".....",
  " ... ",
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
      detail: "跳び越えたペグは消えます",
    },
    introducedRuleId: "jump",
    guide: {
      jump: { from: getHole(1, 1), to: getHole(1, 3) },
      gesture: "press",
    },
  },
  {
    message: {
      headline: "ペグを引いても跳ばせます",
      detail: "2つ先の穴まで引いて離します",
    },
    introducedRuleId: null,
    guide: {
      jump: { from: getHole(3, 2), to: getHole(1, 2) },
      gesture: "drag",
    },
  },
  {
    message: {
      headline: "離れたペグが残ると\n跳べなくなります",
      detail: "跳ばした後の並びを思い描いて\n跳ばすペグを選びます",
    },
    introducedRuleId: "apart",
    guide: null,
  },
];

function createBoardState(
  pegs: PegSolitairePegs,
  undoPegs: readonly PegSolitairePegs[] = [],
): PegSolitaireTutorialBoardState {
  return { pegs, selectedHoleIndex: null, operation: null, undoPegs };
}

function isGuidedAction(
  { jump: { from, to } }: PegSolitaireTutorialGuide,
  selectedHoleIndex: number | null,
  action: PegSolitaireAction,
): boolean {
  return action.type === "drop"
    ? action.from === from && action.to === to
    : action.holeIndex === (selectedHoleIndex === null ? from : to);
}

function undoPegSolitaireTutorialJump(state: PegSolitaireTutorialBoardState): {
  state: PegSolitaireTutorialBoardState;
  outcome: TutorialMoveOutcome;
} {
  const pegs = state.undoPegs.at(-1);
  return pegs === undefined
    ? { state, outcome: "ignored" }
    : {
        state: createBoardState(pegs, state.undoPegs.slice(0, -1)),
        outcome: "continued",
      };
}

function performPegSolitaireTutorialAction(
  { step }: PegSolitaireTutorialSituation,
  state: PegSolitaireTutorialBoardState,
  action: PegSolitaireTutorialAction,
): { state: PegSolitaireTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (action.type === "undo") {
    return undoPegSolitaireTutorialJump(state);
  }
  const { pegs, selectedHoleIndex, undoPegs } = state;
  const guide = step?.guide ?? null;
  if (guide !== null && !isGuidedAction(guide, selectedHoleIndex, action)) {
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
  if (operation.type !== "jumped") {
    return {
      state: { ...change.state, operation, undoPegs },
      outcome: "continued",
    };
  }
  const next = {
    ...change.state,
    operation,
    undoPegs: guide === null ? [...undoPegs, pegs] : [],
  };
  if (isPegSolitaireCleared(next.pegs)) {
    return { state: next, outcome: "solved" };
  }
  if (isPegSolitaireStuck(pegSolitaireTutorialBoard, next.pegs)) {
    return { state: next, outcome: "violated" };
  }
  return { state: next, outcome: step === null ? "continued" : "stepped" };
}

function findClearingJump(pegs: PegSolitairePegs): PegSolitaireJump | null {
  return (
    listPegSolitaireJumps(pegSolitaireTutorialBoard, pegs).find((jump) => {
      const jumped = applyPegSolitaireJump(pegs, jump);
      return isPegSolitaireCleared(jumped) || findClearingJump(jumped) !== null;
    }) ?? null
  );
}

/** 最後の1つまで跳べる次の手。行き詰まった盤では null。 */
export function findPegSolitaireTutorialHint({
  pegs,
}: PegSolitaireTutorialBoardState): PegSolitaireJump | null {
  return findClearingJump(pegs);
}

export const PEG_SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const pegSolitaireTutorial: Tutorial<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialStep,
  PegSolitaireTutorialBoardState,
  PegSolitaireTutorialAction
> = {
  intro: {
    purpose: "ペグを跳ばして消していき\n最後の1つにするパズルです",
    goalCaption: "どの穴に残っても完成です",
  },
  rules: [
    { id: "jump", label: "隣のペグを跳び越えるとそのペグが消えます" },
    { id: "apart", label: "離れたペグが残ると跳べなくなります" },
  ],
  steps,
  freePlay: {
    headline: "最後の1つになるまで跳ばします",
    detail: `跳べなくなったら「${undo}」で1手を取り消します`,
  },
  completion: {
    home: {
      headline: "最後の1つになって完成です",
      detail: "本番も跳ばした後の並びを\n思い描いて跳ばします",
    },
    play: {
      headline: "最後の1つになって完成です",
      detail: "プレイ中の盤面も跳ばした後の並びを\n思い描いて跳ばします",
    },
  },
  start: () => createBoardState(start.pegs),
  goal: () => createBoardState(goal.pegs),
  perform: performPegSolitaireTutorialAction,
  describeViolation: () => ({
    headline: "離れたペグが残って\n跳べなくなりました",
    detail: `「${undo}」を押すと1手を取り消します`,
  }),
};
