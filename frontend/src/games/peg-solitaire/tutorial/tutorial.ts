import {
  findPegSolitaireHole,
  type PegSolitaireBoard,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireBoardChange,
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
  TutorialMessage,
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

/** `off-guide` は、ルールでは跳べるが手本と違う手。ほかは、跳べないわけ。 */
type PegSolitaireTutorialRefusal =
  | "off-guide"
  | "filled"
  | "out-of-line"
  | "wrong-distance"
  | "no-peg-between";

export type PegSolitaireTutorialBoardState = PegSolitaireBoardState & {
  /** 直前に成り立った操作。 */
  operation: PegSolitaireOperationDetail | null;
  /** 直前の操作を受けなかったわけ。 */
  refusal: PegSolitaireTutorialRefusal | null;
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
      headline: "ペグを押してから\n2つ先の空いた穴を押して跳ばします",
      detail: "縦か横に隣のペグを跳び越えます\n跳び越されたペグは消えます",
    },
    introducedRuleId: "jump",
    guide: {
      jump: { from: getHole(1, 1), to: getHole(1, 3) },
      gesture: "press",
    },
  },
  {
    message: {
      headline: "穴を押すだけでなく\nペグを動かしても跳ばせます",
      detail: "ペグを押さえたまま\n輪の付いた穴まで動かして離します",
    },
    introducedRuleId: null,
    guide: {
      jump: { from: getHole(3, 2), to: getHole(1, 2) },
      gesture: "drag",
    },
  },
  {
    message: {
      headline: "隣り合うペグが無くなると\n跳べなくなります",
      detail: "跳ばした後の盤面全体を見て\n離れたペグを増やさない手を選びます",
    },
    introducedRuleId: "apart",
    guide: null,
  },
];

function createBoardState(
  pegs: PegSolitairePegs,
  undoPegs: readonly PegSolitairePegs[] = [],
): PegSolitaireTutorialBoardState {
  return {
    pegs,
    selectedHoleIndex: null,
    operation: null,
    refusal: null,
    undoPegs,
  };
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

function findUnreachableReason(
  pegs: PegSolitairePegs,
  from: number,
  to: number,
): PegSolitaireTutorialRefusal {
  const [start, end] = [from, to].map(
    (holeIndex) => pegSolitaireTutorialBoard.holes[holeIndex]!,
  );
  const rowDistance = Math.abs(start!.row - end!.row);
  const columnDistance = Math.abs(start!.column - end!.column);
  if (pegs[to]) {
    return "filled";
  }
  if (rowDistance > 0 && columnDistance > 0) {
    return "out-of-line";
  }
  return rowDistance + columnDistance === 2
    ? "no-peg-between"
    : "wrong-distance";
}

/** 盤の操作のうち、跳ばずに終わったもの。跳べない穴へ跳ばそうとしたなら、そのわけを残す。 */
function settleWithoutJump(
  state: PegSolitaireTutorialBoardState,
  change: PegSolitaireBoardChange,
): { state: PegSolitaireTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { operation } = change;
  const refusal =
    operation.type === "rejected"
      ? findUnreachableReason(state.pegs, operation.from, operation.to)
      : operation.type === "returned" && operation.refusedBy !== null
        ? findUnreachableReason(
            state.pegs,
            operation.holeIndex,
            operation.refusedBy,
          )
        : null;
  return {
    state: { ...state, ...change.state, operation, refusal },
    outcome: refusal === null ? "continued" : "violated",
  };
}

/** 手本と違う操作。引いたペグは、本番と同じ動きで元の穴へ戻す。 */
function refuseUnguidedAction(
  state: PegSolitaireTutorialBoardState,
  action: PegSolitaireAction,
): { state: PegSolitaireTutorialBoardState; outcome: TutorialMoveOutcome } {
  const change = operatePegSolitaireBoard(
    pegSolitaireTutorialBoard,
    state,
    action,
  );
  switch (change?.operation.type) {
    case "jumped":
      return {
        state: {
          ...state,
          selectedHoleIndex:
            action.type === "drop" ? null : state.selectedHoleIndex,
          operation:
            action.type === "drop"
              ? { type: "returned", holeIndex: action.from, refusedBy: null }
              : null,
          refusal: "off-guide",
        },
        outcome: "violated",
      };
    case "rejected":
    case "returned":
      return settleWithoutJump(state, change);
    default:
      return state.refusal === null
        ? { state, outcome: "ignored" }
        : {
            state: { ...state, operation: null, refusal: null },
            outcome: "continued",
          };
  }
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
    return refuseUnguidedAction(state, action);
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
    return settleWithoutJump(state, change);
  }
  const next: PegSolitaireTutorialBoardState = {
    ...change.state,
    operation,
    refusal: null,
    undoPegs: [...undoPegs, pegs],
  };
  if (isPegSolitaireCleared(next.pegs)) {
    return { state: next, outcome: "solved" };
  }
  if (isPegSolitaireStuck(pegSolitaireTutorialBoard, next.pegs)) {
    return { state: next, outcome: "violated" };
  }
  // 一言と盤が食い違わないよう、終えた手順の前へは戻さない。
  return step === null
    ? { state: next, outcome: "continued" }
    : { state: { ...next, undoPegs: [] }, outcome: "stepped" };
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

/** ヒントで指した手を選ぶわけ。 */
export function describePegSolitaireTutorialHint({
  pegs,
}: PegSolitaireTutorialBoardState): TutorialMessage | null {
  const jump = findClearingJump(pegs);
  return (
    jump && {
      headline: isPegSolitaireCleared(applyPegSolitaireJump(pegs, jump))
        ? "このペグを跳ばすと\n最後の1つになります"
        : "このペグを跳ばすと\n離れたペグが減ります",
      detail: null,
    }
  );
}

function describeRefusal({
  refusal,
}: PegSolitaireTutorialBoardState): TutorialMessage {
  switch (refusal) {
    case "off-guide":
      return {
        headline: "印の無い穴へも跳ばせます",
        detail: "ここでは指の印のとおりに跳ばします",
      };
    case "filled":
      return {
        headline: "そこにはペグがあります",
        detail: "空いた穴へ跳ばします",
      };
    case "out-of-line":
      return {
        headline: "縦か横から外れた穴です",
        detail: "縦か横へ跳ばします",
      };
    case "wrong-distance":
      return {
        headline: "そこは2つ先の穴ではありません",
        detail: "2つ先の空いた穴へ跳ばします",
      };
    case "no-peg-between":
      return {
        headline: "間に跳び越えるペグがありません",
        detail: "隣のペグを跳び越えて跳ばします",
      };
    case null:
      return {
        headline: "隣り合うペグが無くなって\n跳べなくなりました",
        detail: `「${undo}」を押して1手取り消します`,
      };
  }
}

export const PEG_SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const pegSolitaireTutorial: Tutorial<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialStep,
  PegSolitaireTutorialBoardState,
  PegSolitaireTutorialAction
> = {
  intro: {
    purpose: "ペグを跳ばして減らしていき\n最後の1つにするパズルです",
    goalCaption: "どの穴に残っても完成です",
  },
  rules: [
    { id: "jump", label: "縦か横に隣のペグを跳び越えて消します" },
    { id: "apart", label: "隣り合うペグが無くなると跳べなくなります" },
  ],
  steps,
  freePlay: {
    headline: "最後の1つになるまで跳ばします",
    detail: `跳べなくなったら\n盤面の下の「${undo}」を押して1手取り消します`,
  },
  completion: {
    home: {
      headline: "最後の1つになって完成です",
      detail:
        "本番では何手か先の並びまで考えます\n取り消した手が少ないほど高得点です",
    },
    play: {
      headline: "最後の1つになって完成です",
      detail:
        "プレイ中の盤面でも何手か先まで考えます\n取り消した手が少ないほど高得点です",
    },
  },
  start: () => createBoardState(start.pegs),
  goal: () => createBoardState(goal.pegs),
  perform: performPegSolitaireTutorialAction,
  describeViolation: (_, state) => describeRefusal(state),
};
