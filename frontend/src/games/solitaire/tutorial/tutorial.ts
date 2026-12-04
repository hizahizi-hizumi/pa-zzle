import {
  createSolitaireCard,
  getSolitaireCardSuit,
  SOLITAIRE_CARD_COUNT,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import {
  getSolitaireSelectedSourceAfterPress,
  isSameSolitairePile,
  type SolitairePile,
  type SolitairePileSelection,
  selectSolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import {
  applySolitaireMove,
  findSolitaireColumnRejection,
  findSolitaireFoundationRejection,
  listSolitaireMoves,
  type SolitaireColumnRejection,
  type SolitaireMove,
  type SolitaireSource,
  type SolitaireTransfer,
} from "@/games/solitaire/puzzle/rules";
import {
  countSolitaireFoundationCards,
  isSolitaireCleared,
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/**
 * - `foundation`: 組札へは、同じマークの札を数の順に運べる。
 * - `stack`: 列のいちばん手前の札には、数が1つ小さく色が違う札を置ける。
 * - `run`: 数が1つずつ小さく色が交互に変わる並びは、まとめて動かせる。
 * - `king`: 空いた列には、K か K から始まる並びを置ける。
 * - `stock`: 山札を押すと1枚めくれて、捨て札に重なる。
 * - `recycle`: 空になった山札を押すと、捨て札が山札に戻る。
 */
export type SolitaireTutorialRuleId =
  | "foundation"
  | "stack"
  | "run"
  | "king"
  | "stock"
  | "recycle";

export type SolitaireTutorialAction = { pile: SolitairePile };

/**
 * - `move`: この手順で打たせる手。印は、置き元、置き先の順に付ける。`null` の手順は印を付けず、伝えたルールで打てる手を自分で選ばせる。
 * - `destinationMessage`: 置き元を選んだ後の一言。`null` なら `message` のまま。
 * - `offStepMessage`: 手順に無い山を押したときの一言。今の手順で何をするかを言う。
 * - `destinationOffStepMessage`: 置き元を選んだ後に、手順に無い山を押したときの一言。`null` なら `offStepMessage` のまま。
 */
export type SolitaireTutorialStep = TutorialStep<SolitaireTutorialRuleId> & {
  move: SolitaireMove | null;
  destinationMessage: TutorialMessage | null;
  offStepMessage: TutorialMessage;
  destinationOffStepMessage: TutorialMessage | null;
};

/**
 * 直前に押した山と、盤面が受け付けたこと。盤面の動き・音と、ルールに合わない手の一言に使う。
 * `stateBefore` と `sourceBefore` は押す前の盤面と、選んでいた置き元。
 */
export type SolitaireTutorialPress = {
  pile: SolitairePile;
  selection: SolitairePileSelection;
  stateBefore: SolitaireState;
  sourceBefore: SolitaireSource | null;
};

/**
 * - `mostFoundationCardCount`: これまでに組札に積んだ札の数のうち、いちばん多かった数。組札から戻しても減らさない。
 */
export type SolitaireTutorialBoardState = {
  state: SolitaireState;
  selectedSource: SolitaireSource | null;
  lastPress: SolitaireTutorialPress | null;
  mostFoundationCardCount: number;
};

export type SolitaireTutorialSituation = TutorialSituation<
  SolitaireTutorialRuleId,
  SolitaireTutorialStep
>;

const card = createSolitaireCard;

/**
 * 組札を途中まで積み上げ、山札をめくり終えた盤面。列の J・Q・K と捨て札の 10♥・K♦ の10枚を組札へ運び切ると完成する。
 * 札を全部配った盤面から始めると、解き終えるまでに100手を超えるので、本番と同じ52枚の盤面のまま、組札へ運び終えた札を除いて小さくする。
 * どの列も、手順で動かす並びのすぐ奥に、その並びと続かない札を置き、選んだときに囲む並びと、手順で動かす札をそろえる。
 * 捨て札は、♥ の組札に続く 10♥ の上に K♦ が重なっていて、10♥ は山札を戻してめくり直すと出てくる。
 *
 * ```text
 * 組札: ♠J ♥9 ♦J ♣J   山札: なし   捨て札: 10♥ K♦（下から上へ）
 * 列1: K♥ Q♥ Q♠      （奥から手前へ）
 * 列2: K♠ Q♣ J♥
 * 列3: Q♦ K♣
 * 列4〜7: 空き
 * ```
 */
const startState: SolitaireState = {
  columns: [
    [card("hearts", 13), card("hearts", 12), card("spades", 12)],
    [card("spades", 13), card("clubs", 12), card("hearts", 11)],
    [card("diamonds", 12), card("clubs", 13)],
    [],
    [],
    [],
    [],
  ],
  stock: [],
  waste: [card("hearts", 10), card("diamonds", 13)],
  foundations: { spades: 11, hearts: 9, diamonds: 11, clubs: 11 },
};

/** 4つの組札に K まで積み上げた盤面。導入で、始めの盤面より先に見せる。 */
const goalState: SolitaireState = {
  columns: Array.from({ length: SOLITAIRE_COLUMN_COUNT }, () => []),
  stock: [],
  waste: [],
  foundations: { spades: 13, hearts: 13, diamonds: 13, clubs: 13 },
};

function column(columnIndex: number): {
  pile: "column";
  columnIndex: number;
} {
  return { pile: "column", columnIndex };
}

function transfer(
  source: SolitaireSource,
  destination: SolitaireTransfer["destination"],
  cardCount: number,
): SolitaireTransfer {
  return { kind: "transfer", source, destination, cardCount };
}

/**
 * - 操作: 列1 の手前の Q♠ を、J♠ の載った組札へ運ぶ。運ぶと、Q♥ が列1 の手前に出る。
 * - 重ねる: Q♥ を列3 の K♣ の上に置く。K♥ が列1 の手前に出る。
 * - 並び: 列2 の Q♣・J♥ の並びを、列1 の K♥ の上へまとめて動かす。
 * - 空いた列: 列3 の K♣・Q♥ の並びを列4 へ動かす。Q♦ が列3 の手前に出て、組札へ運べるようになる。
 * - 山札を戻す: 空の山札を押して、捨て札の 10♥・K♦ を山札へ戻す。
 * - 山札: 山札をめくって 10♥ を出す。
 * - 読み: 印を付けずに、10♥・Q♦・K♠ のどれかを組札へ運ぶか、Q♥・Q♦ を K♠ の上に置く手を自分で選ばせる。
 * 手を離した後は、組札へ運べる札を運んでいけば、どの順でも完成する。K♦ は山札をめくると出てくる。
 */
const steps: readonly SolitaireTutorialStep[] = [
  {
    message: { headline: "運ぶ札をタップして選択します", detail: null },
    destinationMessage: {
      headline: "同じマークの組札をタップして\nJの次のQ♠を運びます",
      detail: null,
    },
    offStepMessage: {
      headline: "Q♠を選択して\n右上の♠の組札へ運びます",
      detail: null,
    },
    destinationOffStepMessage: {
      headline: "右上の♠の組札をタップして\nQ♠を運びます",
      detail: null,
    },
    introducedRuleId: "foundation",
    move: transfer(column(0), { pile: "foundation" }, 1),
  },
  {
    message: {
      headline: "列のいちばん手前の札には\n数が1つ小さく色が違う札を置けます",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: { headline: "Q♥をK♣の上に置きます", detail: null },
    destinationOffStepMessage: null,
    introducedRuleId: "stack",
    move: transfer(column(0), column(2), 1),
  },
  {
    message: {
      headline:
        "数が1つずつ小さくなり色が交互に変わる並びは\nまとめて動かせます",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "Q♣とJ♥の並びを\nK♥の上に置きます",
      detail: null,
    },
    destinationOffStepMessage: null,
    introducedRuleId: "run",
    move: transfer(column(1), column(0), 2),
  },
  {
    message: {
      headline: "空いた列にはKか\nKから始まる並びを置けます",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "K♣とQ♥の並びを\n空いた列に置きます",
      detail: null,
    },
    destinationOffStepMessage: null,
    introducedRuleId: "king",
    move: transfer(column(2), column(3), 2),
  },
  {
    message: {
      headline: "空の山札をタップすると\n右隣の捨て札が山札に戻ります",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "左上の山札をタップして\n捨て札を山札に戻します",
      detail: null,
    },
    destinationOffStepMessage: null,
    introducedRuleId: "recycle",
    move: { kind: "recycle" },
  },
  {
    message: {
      headline: "山札をタップすると1枚めくれて\n右隣の捨て札に出ます",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "左上の山札をタップして\n1枚めくります",
      detail: null,
    },
    destinationOffStepMessage: null,
    introducedRuleId: "stock",
    move: { kind: "draw" },
  },
  {
    message: {
      headline: "列と捨て札から動かせる札を探して\n組札へ運ぶか列に置きます",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "列と捨て札に動かせる札があります\n組札へ運ぶか列に置きます",
      detail: null,
    },
    destinationOffStepMessage: null,
    introducedRuleId: null,
    move: null,
  },
];

const startFoundationCardCount = countSolitaireFoundationCards(
  startState.foundations,
);

/** 札を組札へ運ばずに終える、印のある手順か。進み具合は、この手順を終えたときと、札を組札へ運んだときに1つずつ進む。 */
function isStepWithoutCarry(step: SolitaireTutorialStep): boolean {
  return (
    step.move !== null &&
    !(
      step.move.kind === "transfer" &&
      step.move.destination.pile === "foundation"
    )
  );
}

/** 入口から完成までの段。札を組札へ運ばずに終える手順と、組札へ運ぶ札の数を合わせる。 */
export const SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT =
  steps.filter(isStepWithoutCarry).length +
  SOLITAIRE_CARD_COUNT -
  startFoundationCardCount;

/** 組札から戻す手は、レベル1を進めるのに要らないので伝えず、遊び方に任せる。 */
function isReturnFromFoundation(move: SolitaireMove): boolean {
  return move.kind === "transfer" && move.source.pile === "foundation";
}

/**
 * 印の山を押して、手順の手を打ったか。組札は本番ではどれを押しても札のマークの組札へ運ぶが、手を引いている間は印の組札だけを受け付ける。
 */
function isStepPress(
  board: SolitaireTutorialBoardState,
  expected: SolitaireMove,
  pile: SolitairePile,
  actual: SolitaireMove,
): boolean {
  const mark = getMoveMark(board.state, board.selectedSource, expected);
  if (!isSameSolitairePile(pile, mark.pile)) {
    return false;
  }
  if (expected.kind !== "transfer" || actual.kind !== "transfer") {
    return expected.kind === actual.kind;
  }
  return (
    isSameSolitairePile(expected.source, actual.source) &&
    expected.cardCount === actual.cardCount
  );
}

/** 手を打つのに要るルール。山札を押す手は、めくるなら山札の、戻すなら山札を戻すルールだけで打てる。 */
export function listSolitaireTutorialMoveRules(
  state: SolitaireState,
  move: SolitaireMove,
): SolitaireTutorialRuleId[] {
  if (move.kind === "draw") {
    return ["stock"];
  }
  if (move.kind === "recycle") {
    return ["recycle"];
  }
  if (move.destination.pile === "foundation") {
    return ["foundation"];
  }
  const destination = state.columns[move.destination.columnIndex] ?? [];
  return [
    destination.length === 0 ? "king" : "stack",
    ...(move.cardCount > 1 ? (["run"] as const) : []),
  ];
}

/**
 * 置けない山を押したわけに当たるルール。K から始まる列を丸ごと空いた列へ動かしても盤面は変わらないだけで、伝えるルールには当たらない。
 */
const columnRejectionRules = {
  "not-king": "king",
  "bottom-king": null,
  "same-color": "stack",
  rank: "stack",
} as const satisfies Record<
  SolitaireColumnRejection,
  SolitaireTutorialRuleId | null
>;

type SolitaireTutorialRejection =
  | { kind: "foundation" }
  | { kind: "column"; rejection: SolitaireColumnRejection };

/** 選んだ置き元から、押した山へ置けないわけ。置ける・選んでいない・わけの無い押し方なら `null`。 */
function findRejection(
  state: SolitaireState,
  source: SolitaireSource | null,
  pile: SolitairePile,
): SolitaireTutorialRejection | null {
  if (source === null) {
    return null;
  }
  if (pile.pile === "foundation") {
    return findSolitaireFoundationRejection(state, source) === null
      ? null
      : { kind: "foundation" };
  }
  if (pile.pile !== "column") {
    return null;
  }
  const rejection = findSolitaireColumnRejection(
    state,
    source,
    pile.columnIndex,
  );
  return rejection === null ? null : { kind: "column", rejection };
}

function getRejectionRule(
  rejection: SolitaireTutorialRejection,
): SolitaireTutorialRuleId | null {
  return rejection.kind === "foundation"
    ? "foundation"
    : columnRejectionRules[rejection.rejection];
}

function press(
  board: SolitaireTutorialBoardState,
  pile: SolitairePile,
  selection: SolitairePileSelection,
): SolitaireTutorialBoardState {
  const state =
    selection.type === "move"
      ? (applySolitaireMove(board.state, selection.move) ?? board.state)
      : board.state;
  return {
    state,
    mostFoundationCardCount: Math.max(
      board.mostFoundationCardCount,
      countSolitaireFoundationCards(state.foundations),
    ),
    selectedSource: getSolitaireSelectedSourceAfterPress(
      board.selectedSource,
      selection,
    ),
    lastPress: {
      pile,
      selection,
      stateBefore: board.state,
      sourceBefore: board.selectedSource,
    },
  };
}

type PerformResult = {
  state: SolitaireTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

function ignore(board: SolitaireTutorialBoardState): PerformResult {
  return { state: board, outcome: "ignored" };
}

/** 手を打った後の結果。解けたら `solved`、手順を終えたら `stepped`。 */
function finishMove(
  board: SolitaireTutorialBoardState,
  pile: SolitairePile,
  selection: SolitairePileSelection,
  stepping: boolean,
): PerformResult {
  const next = press(board, pile, selection);
  if (isSolitaireCleared(next.state)) {
    return { state: next, outcome: "solved" };
  }
  return { state: next, outcome: stepping ? "stepped" : "continued" };
}

/** ルールに合わない置き先を押した手。本番と同じく選んだ置き元を残す。 */
function violate(
  board: SolitaireTutorialBoardState,
  pile: SolitairePile,
  selection: SolitairePileSelection,
): PerformResult {
  return { state: press(board, pile, selection), outcome: "violated" };
}

/**
 * 印を付けた手順では、印の置き元を選び、印の置き先を押して置く手だけを受け付ける。選んだ置き元をもう一度押すと、本番と同じく選ぶのをやめる。
 * 伝えたルールに合わない置き先を押したときは、本番と同じく選んだまま返し、ルールに合わない手とする。
 * まだ伝えていないルールに合わない置き先と、伝えるルールに当たらない置けない置き先と、ほかの山は、盤面を変えずに受け流す。
 */
function performMarkedStep(
  step: SolitaireTutorialStep & { move: SolitaireMove },
  earnedRuleIds: readonly SolitaireTutorialRuleId[],
  board: SolitaireTutorialBoardState,
  pile: SolitairePile,
  selection: SolitairePileSelection,
): PerformResult {
  const { move } = step;
  if (move.kind !== "transfer") {
    return selection.type === "move" &&
      isStepPress(board, move, pile, selection.move)
      ? finishMove(board, pile, selection, true)
      : ignore(board);
  }
  if (board.selectedSource === null) {
    return selection.type === "source-selected" &&
      isSameSolitairePile(selection.source, move.source)
      ? { state: press(board, pile, selection), outcome: "continued" }
      : ignore(board);
  }
  switch (selection.type) {
    case "source-deselected":
      return { state: press(board, pile, selection), outcome: "continued" };
    case "move":
      return isStepPress(board, move, pile, selection.move)
        ? finishMove(board, pile, selection, true)
        : ignore(board);
    case "invalid": {
      const rejection = findRejection(board.state, board.selectedSource, pile);
      const rule = rejection === null ? null : getRejectionRule(rejection);
      return rule !== null && earnedRuleIds.includes(rule)
        ? violate(board, pile, selection)
        : ignore(board);
    }
    case "source-selected":
      return ignore(board);
  }
}

/**
 * 印を付けない読みの手順と、手を離した後。本番と同じく山を選び、置き、選ぶのをやめる。置けない置き先は、選んだまま返してルールに合わない手とする。
 * 読みの手順では、組札へ運ぶか列に置く手で手順を終える。山札を押す手は本番と同じく受け付けて手順を続け、組札から札を取り出す手は、
 * 手順に無い手として受け流す。
 * 手を離した後は、本番と同じくどの手も受け付ける。札の無い山を押したときも、本番と同じく盤面が応えるよう、押したことを残す。
 */
function performUnmarked(
  reading: boolean,
  board: SolitaireTutorialBoardState,
  pile: SolitairePile,
  selection: SolitairePileSelection,
): PerformResult {
  switch (selection.type) {
    case "source-selected":
      return reading && selection.source.pile === "foundation"
        ? ignore(board)
        : { state: press(board, pile, selection), outcome: "continued" };
    case "source-deselected":
      return { state: press(board, pile, selection), outcome: "continued" };
    case "move":
      if (reading && isReturnFromFoundation(selection.move)) {
        return ignore(board);
      }
      return finishMove(
        board,
        pile,
        selection,
        reading && selection.move.kind === "transfer",
      );
    case "invalid":
      if (findRejection(board.state, board.selectedSource, pile) !== null) {
        return violate(board, pile, selection);
      }
      return reading
        ? ignore(board)
        : { state: press(board, pile, selection), outcome: "continued" };
  }
}

function performSolitaireTutorialAction(
  { step, earnedRuleIds }: SolitaireTutorialSituation,
  board: SolitaireTutorialBoardState,
  { pile }: SolitaireTutorialAction,
): PerformResult {
  const selection = selectSolitairePile(
    board.state,
    board.selectedSource,
    pile,
  );
  if (step === null) {
    return performUnmarked(false, board, pile, selection);
  }
  const { move } = step;
  return move === null
    ? performUnmarked(true, board, pile, selection)
    : performMarkedStep(
        { ...step, move },
        earnedRuleIds,
        board,
        pile,
        selection,
      );
}

const columnRejectionMessages = {
  "not-king": {
    headline: "空いた列にはKか\nKから始まる並びしか置けません",
    detail: null,
  },
  "bottom-king": {
    headline: "Kから始まる列は\n空いた列へ丸ごと動かしても何も変わりません",
    detail: "ほかの列か捨て札から札を動かします",
  },
  "same-color": {
    headline: "同じ色の札には置けません",
    detail: "色が違う札の上に置きます",
  },
  rank: {
    headline: "列のいちばん手前の札には\n数が1つ小さい札しか置けません",
    detail: "選んだ札より数が1つ大きく色が違う札の上に置きます",
  },
} as const satisfies Record<SolitaireColumnRejection, TutorialMessage>;

const foundationRejectionMessage: TutorialMessage = {
  headline: "組札へは同じマークの札を\n数の順にしか運べません",
  detail: "組札のいちばん上の札より数が1つ大きい札を運びます",
};

/** 置けない置き先を押した手の一言。何に当たったかと、直し方を言う。 */
function describeSolitaireTutorialViolation(
  _situation: SolitaireTutorialSituation,
  { lastPress }: SolitaireTutorialBoardState,
): TutorialMessage {
  const rejection =
    lastPress === null
      ? null
      : findRejection(
          lastPress.stateBefore,
          lastPress.sourceBefore,
          lastPress.pile,
        );
  if (rejection === null) {
    return { headline: "そこには置けません", detail: null };
  }
  return rejection.kind === "foundation"
    ? foundationRejectionMessage
    : columnRejectionMessages[rejection.rejection];
}

export function describeSolitaireTutorialStep(
  step: SolitaireTutorialStep,
  { selectedSource }: SolitaireTutorialBoardState,
): TutorialMessage {
  return selectedSource !== null && step.destinationMessage !== null
    ? step.destinationMessage
    : step.message;
}

/** 手を引いている間に、手順に無い山を押したときの一言。 */
export function describeSolitaireTutorialOffStep(
  step: SolitaireTutorialStep,
  { selectedSource }: SolitaireTutorialBoardState,
): TutorialMessage {
  return selectedSource !== null && step.destinationOffStepMessage !== null
    ? step.destinationOffStepMessage
    : step.offStepMessage;
}

/**
 * 札を組札へ運ばずに終えた手順と、組札へ運んだ札の数で進む。1手で進むのは1つまでにする。
 * 札を組札へ運んで終える手順は、運んだ札で進む。組札から戻しても下げず、戻した札をもう一度運んでも進めない。
 */
export function getSolitaireTutorialProgressRatio(
  stepIndex: number,
  { mostFoundationCardCount }: SolitaireTutorialBoardState,
): number {
  const finishedSteps = steps.slice(0, stepIndex).filter(isStepWithoutCarry);
  return (
    (finishedSteps.length +
      mostFoundationCardCount -
      startFoundationCardCount) /
    SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT
  );
}

/**
 * 印を付ける山。手順の置き元を選ぶ前は置き元、選んだ後は置き先。置き元は、動かす札（並びなら並び全体）に付ける。
 * - `cardCount`: 印で囲む札の枚数。山の手前（捨て札・組札・山札はいちばん上）から数える。札の無い山は 0。
 */
export type SolitaireTutorialMark = {
  pile: SolitairePile;
  cardCount: number;
};

function getPileCardCount(state: SolitaireState, pile: SolitairePile): number {
  switch (pile.pile) {
    case "column":
      return Math.min(1, state.columns[pile.columnIndex]?.length ?? 0);
    case "waste":
      return Math.min(1, state.waste.length);
    case "stock":
      return Math.min(1, state.stock.length);
    case "foundation":
      return state.foundations[pile.suit] > 0 ? 1 : 0;
  }
}

/** 手の置き元か置き先に付ける印。置き先が組札なら、運ぶ札のマークの組札に付ける。 */
function getMoveMark(
  state: SolitaireState,
  selectedSource: SolitaireSource | null,
  move: SolitaireMove,
): SolitaireTutorialMark {
  if (move.kind !== "transfer") {
    return {
      pile: { pile: "stock" },
      cardCount: getPileCardCount(state, { pile: "stock" }),
    };
  }
  if (selectedSource === null) {
    return { pile: move.source, cardCount: move.cardCount };
  }
  if (move.destination.pile === "column") {
    const pile = column(move.destination.columnIndex);
    return { pile, cardCount: getPileCardCount(state, pile) };
  }
  const pile: SolitairePile = {
    pile: "foundation",
    suit: getSolitaireCardSuit(getMovedCard(state, move)),
  };
  return { pile, cardCount: getPileCardCount(state, pile) };
}

function getMovedCard(
  state: SolitaireState,
  move: SolitaireTransfer,
): SolitaireCard {
  switch (move.source.pile) {
    case "column": {
      const sourceColumn = state.columns[move.source.columnIndex] ?? [];
      return sourceColumn[sourceColumn.length - move.cardCount]!;
    }
    case "waste":
      return state.waste.at(-1)!;
    case "foundation":
      return createSolitaireCard(
        move.source.suit,
        state.foundations[move.source.suit],
      );
  }
}

export function getSolitaireTutorialStepMark(
  { step }: SolitaireTutorialSituation,
  board: SolitaireTutorialBoardState,
): SolitaireTutorialMark | null {
  if (step === null || step.move === null) {
    return null;
  }
  return getMoveMark(board.state, board.selectedSource, step.move);
}

/** 組札から戻す手を除いた、今の盤面から解き終えるまでの最短の手数。解けなければ `null`。 */
function countShortestMovesToClear(start: SolitaireState): number | null {
  const seen = new Set([JSON.stringify(start)]);
  let frontier: SolitaireState[] = [start];
  for (let moveCount = 0; frontier.length > 0; moveCount += 1) {
    if (frontier.some(isSolitaireCleared)) {
      return moveCount;
    }
    const next: SolitaireState[] = [];
    for (const state of frontier) {
      for (const move of listSolitaireMoves(state)) {
        if (isReturnFromFoundation(move)) {
          continue;
        }
        const after = applySolitaireMove(state, move);
        const key = JSON.stringify(after);
        if (after && !seen.has(key)) {
          seen.add(key);
          next.push(after);
        }
      }
    }
    frontier = next;
  }
  return null;
}

/** 解き終えるまでの手数がいちばん少なくなる手。選んでいる置き元があれば、その置き元から打つ手に限る。 */
function findShortestMove(
  state: SolitaireState,
  selectedSource: SolitaireSource | null,
): SolitaireMove | null {
  let best: { move: SolitaireMove; remaining: number } | null = null;
  for (const move of listSolitaireMoves(state)) {
    if (
      isReturnFromFoundation(move) ||
      (selectedSource !== null &&
        (move.kind !== "transfer" ||
          !isSameSolitairePile(move.source, selectedSource)))
    ) {
      continue;
    }
    const after = applySolitaireMove(state, move);
    const remaining = after ? countShortestMovesToClear(after) : null;
    if (remaining !== null && (best === null || remaining < best.remaining)) {
      best = { move, remaining };
    }
  }
  return best?.move ?? null;
}

/**
 * 手を離した後の手がかりの印。解き終えるまでの手数がいちばん少なくなる手の、置き元か置き先に付ける。
 * 選んでいる置き元から打てる手が無ければ、選んだ置き元に付け、押して選ぶのをやめられるようにする。
 */
export function findSolitaireTutorialHintMark({
  state,
  selectedSource,
}: SolitaireTutorialBoardState): SolitaireTutorialMark | null {
  const move = findShortestMove(state, selectedSource);
  if (move !== null) {
    return getMoveMark(state, selectedSource, move);
  }
  return selectedSource === null
    ? null
    : {
        pile: selectedSource,
        cardCount: getPileCardCount(state, selectedSource),
      };
}

function startSolitaireTutorial(): SolitaireTutorialBoardState {
  return {
    state: startState,
    selectedSource: null,
    lastPress: null,
    mostFoundationCardCount: startFoundationCardCount,
  };
}

function getSolitaireTutorialGoal(): SolitaireTutorialBoardState {
  return {
    ...startSolitaireTutorial(),
    state: goalState,
    mostFoundationCardCount: SOLITAIRE_CARD_COUNT,
  };
}

export const solitaireTutorial: Tutorial<
  SolitaireTutorialRuleId,
  SolitaireTutorialStep,
  SolitaireTutorialBoardState,
  SolitaireTutorialAction
> = {
  intro: {
    purpose: "札をマークごとにAからKまで\n右上の組札に積み上げるパズルです",
    goalCaption: "全ての札を積み上げると完成です",
  },
  rules: [
    { id: "foundation", label: "組札へは同じマークの札を数の順に運べます" },
    {
      id: "stack",
      label: "列のいちばん手前の札には数が1つ小さく色が違う札を置けます",
    },
    {
      id: "run",
      label: "数が1つずつ小さくなり色が交互に変わる並びはまとめて動かせます",
    },
    { id: "king", label: "空いた列にはKかKから始まる並びを置けます" },
    { id: "stock", label: "山札をタップすると1枚めくれます" },
    { id: "recycle", label: "空の山札をタップすると捨て札が山札に戻ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの札も\n組札へ運んでみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "ほかのルールは\n「遊び方」で見られます",
    },
    play: {
      headline: "完成です",
      detail: "ほかのルールは\n「遊び方」で見られます",
    },
  },
  start: startSolitaireTutorial,
  goal: getSolitaireTutorialGoal,
  perform: performSolitaireTutorialAction,
  describeViolation: describeSolitaireTutorialViolation,
};

export const _private = {
  startState,
  goalState,
  countShortestMovesToClear,
  isReturnFromFoundation,
};
