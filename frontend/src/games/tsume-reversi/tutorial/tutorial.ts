import {
  getTsumeReversiStone,
  hasTsumeReversiCornerStone,
} from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import {
  applyTsumeReversiMove,
  listTsumeReversiMoves,
} from "@/games/tsume-reversi/puzzle/rules";
import { getTsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import {
  placeTsumeReversiUntimedStone,
  playTsumeReversiUntimedWhiteMove,
  rejectTsumeReversiUntimedPress,
  startTsumeReversiUntimedPlay,
  type TsumeReversiUntimedPlay,
  undoTsumeReversiUntimedPlay,
} from "@/games/tsume-reversi/session/untimed-play";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type TsumeReversiTutorialRuleId = "flip" | "reply" | "pass" | "goal";

export type TsumeReversiTutorialAction =
  | { type: "press"; cellIndex: number }
  /** 黒の手を見届けた後に、白が打つか、次の手順へ進む。 */
  | { type: "proceed" }
  | { type: "undo" };

export type TsumeReversiTutorialStep =
  TutorialStep<TsumeReversiTutorialRuleId> & {
    /** 印を付けて、押させるマス。先頭が正しいマスで、ほかにもあれば遊ぶ人に選ばせる。 */
    cellIndices: readonly [right: number, ...others: number[]];
  };

export type TsumeReversiTutorialBoardState = TsumeReversiUntimedPlay & {
  /** 手を引く間に黒を置いてから、次の手順へ進むまで。 */
  settling: boolean;
  /** 待ったで戻した後の盤が、まだ全部黒にできない。 */
  stillLost: boolean;
};

type TsumeReversiTutorialSituation = TutorialSituation<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialStep
>;

const initialBoard = parseTsumeReversiBoard(
  ".W.WW./..WWWB/..WBWB/BBBBBB/BBBBBB/BBBBBB",
);

/** 手を離した後に、全部黒にできる黒の手。空いたマスを残して完成することも、ゴールの盤で見せる。 */
const freePlayCellIndices = [2, 0];

const steps: readonly TsumeReversiTutorialStep[] = [
  {
    message: {
      headline: "黒と黒で白をはさめるマスを\nタップして黒を置きます",
      detail: "縦・横・斜めにはさんだ白は黒に変わります",
    },
    introducedRuleId: "flip",
    cellIndices: [13],
  },
  {
    message: {
      headline: "黒の次は白が打ち返して\nはさんだ黒を白に変えます",
      detail: "白をはさめるほうに黒を置きます",
    },
    introducedRuleId: "reply",
    cellIndices: [6, 0],
  },
  {
    message: {
      headline: "白の打てるマスが無いときは\n白が休みで黒を続けて置けます",
      detail: "次も白の打てるマスが無くなるほうに置きます",
    },
    introducedRuleId: "pass",
    cellIndices: [5, 7],
  },
];

export const TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

function startTsumeReversiTutorial(): TsumeReversiTutorialBoardState {
  return {
    ...startTsumeReversiUntimedPlay(initialBoard),
    settling: false,
    stillLost: false,
  };
}

function solveTsumeReversiTutorial(): TsumeReversiTutorialBoardState {
  const rightCellIndices = [
    ...steps.map(({ cellIndices }) => cellIndices[0]),
    ...freePlayCellIndices,
  ];
  let state = startTsumeReversiTutorial();
  for (const cellIndex of rightCellIndices) {
    const placed = placeTsumeReversiUntimedStone(state, cellIndex);
    state = { ...state, ...playTsumeReversiUntimedWhiteMove(placed) };
  }
  return state;
}

/** もう全部黒にできないと、盤を見て分かるか、待ったを勧めている間か。 */
export function isTsumeReversiTutorialLost({
  session,
  stillLost,
}: TsumeReversiTutorialBoardState): boolean {
  return (
    stillLost ||
    getTsumeReversiSessionPhase(session) === "stuck" ||
    hasTsumeReversiCornerStone(session.puzzleState, "white")
  );
}

/** 手を引く間の待ったは、白に角を取られたときだけ使わせる。手順より前の盤へは戻さない。 */
export function canUndoTsumeReversiTutorial(
  { step }: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): boolean {
  const { status, history } = state.session;
  return (
    status === "playing" &&
    (step === null ? history.length > 0 : isTsumeReversiTutorialLost(state))
  );
}

type Performed = {
  state: TsumeReversiTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

function press(
  { step }: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
  cellIndex: number,
): Performed {
  const phase = getTsumeReversiSessionPhase(state.session);
  const ignored = { state, outcome: "ignored" } as const;
  if (phase === "stuck") {
    return {
      state: { ...state, ...rejectTsumeReversiUntimedPress(state, cellIndex) },
      outcome: "violated",
    };
  }
  if (
    phase !== "black" ||
    state.settling ||
    (step !== null &&
      (isTsumeReversiTutorialLost(state) ||
        !step.cellIndices.includes(cellIndex)))
  ) {
    return ignored;
  }
  const placed = placeTsumeReversiUntimedStone(state, cellIndex);
  if (placed === state) {
    return getTsumeReversiStone(state.session.puzzleState, cellIndex) === null
      ? {
          state: {
            ...state,
            ...rejectTsumeReversiUntimedPress(state, cellIndex),
          },
          outcome: "violated",
        }
      : ignored;
  }
  const next = { ...placed, settling: step !== null, stillLost: false };
  return {
    state: next,
    outcome:
      next.session.status === "cleared"
        ? "solved"
        : isTsumeReversiTutorialLost(next)
          ? "violated"
          : "continued",
  };
}

function proceed(
  { step }: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): Performed {
  const replied =
    getTsumeReversiSessionPhase(state.session) === "white"
      ? { ...state, ...playTsumeReversiUntimedWhiteMove(state) }
      : state;
  const settling =
    state.settling && getTsumeReversiSessionPhase(replied.session) === "white";
  const next = { ...replied, settling };
  return {
    state: next,
    outcome: isTsumeReversiTutorialLost(next)
      ? "violated"
      : step === null || settling
        ? "continued"
        : "stepped",
  };
}

function undo(
  situation: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): Performed {
  if (!canUndoTsumeReversiTutorial(situation, state)) {
    return { state, outcome: "ignored" };
  }
  const undone = {
    ...undoTsumeReversiUntimedPlay(state),
    settling: false,
    stillLost: false,
  };
  const stillLost = findTsumeReversiTutorialHint(undone).type === "undo";
  return {
    state: { ...undone, stillLost },
    outcome: stillLost ? "violated" : "continued",
  };
}

function performTsumeReversiTutorialAction(
  situation: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
  action: TsumeReversiTutorialAction,
): Performed {
  switch (action.type) {
    case "press":
      return press(situation, state, action.cellIndex);
    case "proceed":
      return proceed(situation, state);
    case "undo":
      return undo(situation, state);
  }
}

function describeTsumeReversiTutorialViolation(
  { step }: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): TutorialMessage {
  if (hasTsumeReversiCornerStone(state.session.puzzleState, "white")) {
    return {
      headline: "角の白ははさめないので\nもう黒にできません",
      detail: "「待った」で1手戻します",
    };
  }
  if (getTsumeReversiSessionPhase(state.session) === "stuck") {
    return {
      headline: "白が残ったまま\n黒も白も打てなくなりました",
      detail: "「待った」で1手戻します",
    };
  }
  if (state.stillLost) {
    return {
      headline: "この盤面からは\nまだ全部黒にできません",
      detail: "「待った」でもう1手戻します",
    };
  }
  return {
    headline: "そのマスに置いても\n白をはさめません",
    detail:
      step === null
        ? "黒と黒で白をはさめるマスに置きます"
        : "もう1つのマスに置きます",
  };
}

/** 手を離した後の盤で、全部黒にできる手の1つ。もう全部黒にできなければ、待ったを勧める。 */
export function findTsumeReversiTutorialHint({
  session: { puzzleState: board },
}: TsumeReversiTutorialBoardState):
  | { type: "cell"; cellIndex: number }
  | { type: "undo" } {
  const search = new TsumeReversiClearSearch();
  const right = listTsumeReversiMoves(board, "black").find((move) =>
    search.canBlackClear(applyTsumeReversiMove(board, "black", move), "white"),
  );
  return right === undefined
    ? { type: "undo" }
    : { type: "cell", cellIndex: right.cellIndex };
}

export const tsumeReversiTutorial: Tutorial<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialStep,
  TsumeReversiTutorialBoardState,
  TsumeReversiTutorialAction
> = {
  intro: {
    purpose: "黒を置いて白をはさんで\n盤面の石を全部黒にするパズルです",
    goalCaption: "白が無くなれば完成です",
  },
  rules: [
    { id: "flip", label: "縦・横・斜めにはさんだ白は黒に変わります" },
    { id: "reply", label: "黒の次は白が打ち返します" },
    { id: "pass", label: "打てるマスが無いほうは休みです" },
    { id: "goal", label: "白が無くなれば完成です" },
  ],
  steps,
  freePlay: {
    headline: "残りの白も黒に変えます",
    detail: "白の打てるマスが無くなるマスを探します",
  },
  completion: {
    home: {
      headline: "全部黒になって完成です",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "全部黒になって完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: startTsumeReversiTutorial,
  goal: solveTsumeReversiTutorial,
  perform: performTsumeReversiTutorialAction,
  describeViolation: describeTsumeReversiTutorialViolation,
};
