import {
  getTsumeReversiStone,
  hasTsumeReversiCornerStone,
} from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import {
  applyTsumeReversiMove,
  isTsumeReversiAllBlack,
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

export type TsumeReversiTutorialRuleId = "flip" | "reply" | "pass" | "choice";

export type TsumeReversiTutorialAction =
  | { type: "press"; cellIndex: number }
  /** 手を見届けた後に、白が打つか、結果の一言か次の手順へ進む。 */
  | { type: "proceed" }
  /** 結果の一言を読み終えて、次の手順へ進む。 */
  | { type: "advance" }
  | { type: "undo" };

export type TsumeReversiTutorialStep =
  TutorialStep<TsumeReversiTutorialRuleId> & {
    /** 印を付けて、押させるマス。先頭が正しいマスで、ほかにもあれば遊ぶ人に選ばせる。 */
    cellIndices: readonly [right: number, ...others: number[]];
    /** 正しいマスに置いた結果を見せながら読ませ、「次へ」で次の手順へ進む一言。 */
    resultMessage?: TutorialMessage;
  };

export type TsumeReversiTutorialBoardState = TsumeReversiUntimedPlay & {
  /**
   * 手を引く間の段。黒を置く前が `choosing`、置いた手を見届ける間が `settling`、結果の一言を読む間が `reading`。
   * 手を離した後は `choosing` のまま。
   */
  stage: "choosing" | "settling" | "reading";
};

type TsumeReversiTutorialSituation = TutorialSituation<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialStep
>;

const initialBoard = parseTsumeReversiBoard(
  "BBBBBB/BBBBBB/BBBBBB/B.WBWW/.WWW../..WWW.",
);

/** 手を離した後に、全部黒にできる黒の手。空いたマスを残して完成することも、ゴールの盤で見せる。 */
const freePlayCellIndices = [24, 31];

const steps: readonly TsumeReversiTutorialStep[] = [
  {
    message: {
      headline: "このマスをタップして黒を置き\n黒と黒で白をはさみます",
      detail: "縦・横・斜めにはさんだ白は黒に変わります",
    },
    introducedRuleId: "flip",
    cellIndices: [28],
  },
  {
    message: {
      headline:
        "白も黒をはさんで白に変えました\n次は白をはさめるほうに黒を置きます",
      detail: "黒と白で交互に置きます",
    },
    introducedRuleId: "reply",
    cellIndices: [35, 24],
    resultMessage: {
      headline: "空いたマスのどこに置いても\n白は黒をはさめないので休みです",
      detail: "置けるマスが無いほうが休みになり相手が続けて置きます",
    },
  },
  {
    message: {
      headline: "続けて黒の番です\n次も白が休みになるほうに置きます",
      detail: "置いた後の空いたマスで白が黒をはさめるかを見ます",
    },
    introducedRuleId: "pass",
    cellIndices: [19, 24],
    resultMessage: {
      headline: "白はまた休みです\nもう1つだと左下の角を取られます",
      detail: "角の白ははさめないので最後まで白のまま残ります",
    },
  },
];

export const TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

function startTsumeReversiTutorial(): TsumeReversiTutorialBoardState {
  return { ...startTsumeReversiUntimedPlay(initialBoard), stage: "choosing" };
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

/** もう全部黒にできないと、盤を見て分かるか。 */
export function isTsumeReversiTutorialLost({
  session,
}: TsumeReversiTutorialBoardState): boolean {
  return (
    getTsumeReversiSessionPhase(session) === "stuck" ||
    hasTsumeReversiCornerStone(session.puzzleState, "white")
  );
}

/** 手を引く間の待ったは、白に角を取られたときだけ使わせる。どの間も、一言と合わなくなる、前の手順の盤へは戻さない。 */
export function canUndoTsumeReversiTutorial(
  { step }: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): boolean {
  const { status, history } = state.session;
  return (
    status === "playing" &&
    (step === null
      ? history.length > steps.length
      : state.stage === "choosing" && isTsumeReversiTutorialLost(state))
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
  // 読んでいる間に次のマスを押すのは、読み終えた人なので、「次へ」を押したのと同じに受ける。
  if (state.stage === "reading") return advance(state);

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
    state.stage !== "choosing" ||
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
  const next: TsumeReversiTutorialBoardState = {
    ...placed,
    stage: step === null ? "choosing" : "settling",
  };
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
  if (getTsumeReversiSessionPhase(state.session) === "white") {
    const replied = { ...state, ...playTsumeReversiUntimedWhiteMove(state) };
    return {
      state: replied,
      outcome:
        step === null && isTsumeReversiTutorialLost(replied)
          ? "violated"
          : "continued",
    };
  }
  if (state.stage !== "settling") return { state, outcome: "ignored" };

  if (isTsumeReversiTutorialLost(state)) {
    return { state: { ...state, stage: "choosing" }, outcome: "violated" };
  }
  return step?.resultMessage
    ? { state: { ...state, stage: "reading" }, outcome: "continued" }
    : { state: { ...state, stage: "choosing" }, outcome: "stepped" };
}

function undo(
  situation: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): Performed {
  return canUndoTsumeReversiTutorial(situation, state)
    ? {
        state: { ...undoTsumeReversiUntimedPlay(state), stage: "choosing" },
        outcome: "continued",
      }
    : { state, outcome: "ignored" };
}

function advance(state: TsumeReversiTutorialBoardState): Performed {
  return state.stage === "reading"
    ? { state: { ...state, stage: "choosing" }, outcome: "stepped" }
    : { state, outcome: "ignored" };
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
    case "advance":
      return advance(state);
    case "undo":
      return undo(situation, state);
  }
}

const undoDetail = "「待った」をタップして前の盤面に戻します";

function describeTsumeReversiTutorialViolation(
  { step }: TsumeReversiTutorialSituation,
  state: TsumeReversiTutorialBoardState,
): TutorialMessage {
  if (hasTsumeReversiCornerStone(state.session.puzzleState, "white")) {
    return {
      headline: "角の白ははさめないので\n最後まで白のまま残ります",
      detail: undoDetail,
    };
  }
  if (getTsumeReversiSessionPhase(state.session) === "stuck") {
    return {
      headline: "白が残っているのに\n黒も白も置けなくなりました",
      detail: "「待った」を続けてタップして白に置かれる前まで戻します",
    };
  }
  return {
    headline: "そのマスに置いても\n白をはさめません",
    detail:
      step === null
        ? "黒と黒で白をはさめるマスに黒を置きます"
        : "印の付いたもう1つのマスに黒を置きます",
  };
}

export type TsumeReversiTutorialHint = {
  target: { type: "cell"; cellIndex: number } | { type: "undo" };
  message: TutorialMessage;
};

/** 手を離した後の盤で、全部黒にできる手の1つ。もう全部黒にできなければ、待ったを勧める。 */
export function findTsumeReversiTutorialHint({
  session: { puzzleState: board },
}: TsumeReversiTutorialBoardState): TsumeReversiTutorialHint {
  const search = new TsumeReversiClearSearch();
  const right = listTsumeReversiMoves(board, "black").find((move) =>
    search.canBlackClear(applyTsumeReversiMove(board, "black", move), "white"),
  );
  return right === undefined
    ? {
        target: { type: "undo" },
        message: {
          headline: "この盤面からは\n全部黒に変えられません",
          detail: undoDetail,
        },
      }
    : {
        target: { type: "cell", cellIndex: right.cellIndex },
        message: isTsumeReversiAllBlack(
          applyTsumeReversiMove(board, "black", right),
        )
          ? {
              headline: "このマスに黒を置くと\n残りの白が全部黒に変わります",
              detail: null,
            }
          : {
              headline: "このマスに黒を置くと\n白が休みになります",
              detail: "空いたマスのどこに置いても白は黒をはさめません",
            },
      };
}

export const tsumeReversiTutorial: Tutorial<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialStep,
  TsumeReversiTutorialBoardState,
  TsumeReversiTutorialAction
> = {
  intro: {
    purpose: "黒と黒で白をはさんで\n盤面の石を全部黒に変えるパズルです",
    goalCaption: "空いたマスが残っても白が無くなれば完成です",
  },
  rules: [
    { id: "flip", label: "縦・横・斜めにはさんだ白は黒に変わります" },
    { id: "reply", label: "黒の次は白も黒をはさんで白に変えます" },
    { id: "pass", label: "置けるマスが無いほうは休みになります" },
    { id: "choice", label: "白が休みになり角も取られないマスを選びます" },
  ],
  steps,
  freePlay: {
    headline: "残りの白も全部黒に変えます",
    detail: "白が休みになるマスを探して黒を置きます",
  },
  completion: {
    home: {
      headline: "全部黒になって完成です",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "全部黒になって完成です",
      detail: "プレイ中の盤面も同じルールです",
    },
  },
  start: startTsumeReversiTutorial,
  goal: solveTsumeReversiTutorial,
  perform: performTsumeReversiTutorialAction,
  describeViolation: describeTsumeReversiTutorialViolation,
};
