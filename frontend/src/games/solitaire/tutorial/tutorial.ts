import {
  createSolitaireCard,
  getSolitaireCardSuit,
  SOLITAIRE_CARD_COUNT,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import {
  formatSolitaireCardFace,
  solitaireSuitSymbols,
} from "@/games/solitaire/puzzle/card-text";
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
  findSolitaireStackRejection,
  getSolitaireStockTurn,
  listSolitaireMoves,
  listSolitaireSourceCandidates,
  type SolitaireColumnRejection,
  type SolitaireMove,
  type SolitaireSource,
  type SolitaireTransfer,
} from "@/games/solitaire/puzzle/rules";
import {
  countSolitaireFoundationCards,
  findSolitaireRunStart,
  getSolitaireFoundationTop,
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

export type SolitaireTutorialRuleId =
  | "foundation"
  | "stack"
  | "run"
  | "king"
  | "stock"
  | "waste"
  | "recycle";

export type SolitaireTutorialOperationId =
  | "front-card"
  | "part-of-run"
  | "return";

export type SolitaireTutorialRequirement =
  | SolitaireTutorialRuleId
  | SolitaireTutorialOperationId;

export const SOLITAIRE_TUTORIAL_HAND_OFF_OPERATION_IDS: readonly SolitaireTutorialOperationId[] =
  ["front-card"];

export type SolitaireTutorialAction = { pile: SolitairePile };

export type SolitaireTutorialStep = TutorialStep<SolitaireTutorialRuleId> & {
  move: SolitaireMove | null;
  destinationMessage: TutorialMessage | null;
  offStepMessage: TutorialMessage;
  destinationOffStepMessage: TutorialMessage | null;
};

export type SolitaireTutorialPress = {
  pile: SolitairePile;
  selection: SolitairePileSelection;
  stateBefore: SolitaireState;
  sourceBefore: SolitaireSource | null;
};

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
 * 組札を途中まで積み上げた盤面。列の J・Q・K と、山札の K♦、捨て札の 9♥・10♥ の11枚を組札へ運び切ると完成する。
 * 札を全部配った盤面から始めると、解き終えるまでに100手を超えるので、本番と同じ52枚の盤面のまま、組札へ運び終えた札を除いて小さくする。
 * どの列も、手順で動かす並びのすぐ奥に、その並びと続かない札を置き、選んだときに囲む並びと、手順で動かす札をそろえる。
 * 山札は1枚だけにして、めくる手順で山札が空になり、めくった K♦ を捨て札から動かした後、続く手順で捨て札を山札へ戻せるようにする。
 * 戻す前の捨て札のいちばん上（10♥）は、どこにも置けない。
 *
 * ```text
 * 組札: ♠J ♥8 ♦J ♣J   山札: K♦   捨て札: 9♥ 10♥（下から上へ）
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
  stock: [card("diamonds", 13)],
  waste: [card("hearts", 9), card("hearts", 10)],
  foundations: { spades: 11, hearts: 8, diamonds: 11, clubs: 11 },
};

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
 * - 山札: 山札をめくって K♦ を出す。山札が空になる。
 * - 捨て札: 捨て札のいちばん上の K♦ を、いちばん左の空いた列（列5）に置く。
 * - 山札を戻す: 空の山札を押して、捨て札の 9♥・10♥ を山札へ戻す。
 * - 読み: 印を付けずに、K♠・Q♦ を組札へ運ぶか、Q♦・Q♥ を K♠ の上に、Q♣・J♥ を K♦ の上に置く手を自分で選ばせる。
 *   レベル1を進める読み（動かせる札を先に動かし、動かせる札が無くなったら山札をめくる）を使わせる。伝えたルールでは山札もめくれるが、
 *   動かせる札があるので、読みで札を動かす手に決まる。読みは本番の決まりではなく進め方なので、ルールの並び（振り返り）には入れない。
 * 手を離した後は、どの順に進めても完成する。9♥ と 10♥ は山札をめくると出てくる。
 * J♥ は、どの順に進めても2枚以上の並びのいちばん手前から組札へ運ぶので、並びを選んで組札を押すと手前の札だけを運ぶことを、
 * 手を離すときに伝える。手を引く間には、並びのいちばん手前の札を組札へ運べる盤面が無い。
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
      headline: "数が1つずつ小さく色が交互の並びは\nまとめて動かせます",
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
      headline: "空いた列には\nKかKから始まる並びを置けます",
      detail: "列のKはK♣のように奥に札があるときだけ\n空いた列に置けます",
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "K♣とQ♥の並びを\nいちばん左の空いた列に置きます",
      detail: null,
    },
    destinationOffStepMessage: {
      headline: "いちばん左の空いた列をタップして\nK♣とQ♥の並びを置きます",
      detail: null,
    },
    introducedRuleId: "king",
    move: transfer(column(2), column(3), 2),
  },
  {
    message: {
      headline: "山札をタップすると1枚めくれて\n右隣の捨て札に重なります",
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
      headline: "捨て札は\nいちばん上の札だけ動かせます",
      detail: null,
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "K♦を\nいちばん左の空いた列に置きます",
      detail: null,
    },
    destinationOffStepMessage: {
      headline: "いちばん左の空いた列をタップして\nK♦を置きます",
      detail: null,
    },
    introducedRuleId: "waste",
    move: transfer({ pile: "waste" }, column(4), 1),
  },
  {
    message: {
      headline: "空の山札をタップすると\n捨て札が山札に戻ります",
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
      headline: "動かせる札を探して\n組札へ運ぶか列に置きます",
      detail: "動かせる札が無くなってから山札をめくると\n詰まりにくくなります",
    },
    destinationMessage: null,
    offStepMessage: {
      headline: "列にある動かせる札を\n組札へ運ぶか列に置きます",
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

const readingStartFoundationCardCount =
  startFoundationCardCount +
  steps.filter(
    (step) =>
      step.move?.kind === "transfer" &&
      step.move.destination.pile === "foundation",
  ).length;

/**
 * 入口から完成までの段。どの手順も1つと、読みの手順を始めてから組札へ運ぶ札を、1枚目を除いて1枚ずつ数える。
 * 1枚目を除くのは、読みの手順を組札へ運んで終えたときに、その札と手順で2つ進まないようにするため。
 */
export const SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT =
  steps.length + SOLITAIRE_CARD_COUNT - readingStartFoundationCardCount - 1;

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

function findTransferOperation(
  state: SolitaireState,
  move: SolitaireTransfer,
): SolitaireTutorialOperationId | null {
  if (move.source.pile !== "column") {
    return move.source.pile === "foundation" ? "return" : null;
  }
  const cards = state.columns[move.source.columnIndex] ?? [];
  if (move.cardCount === cards.length - findSolitaireRunStart(cards)) {
    return null;
  }
  return move.destination.pile === "foundation" ? "front-card" : "part-of-run";
}

export function listSolitaireTutorialMoveRequirements(
  state: SolitaireState,
  move: SolitaireMove,
): SolitaireTutorialRequirement[] {
  if (move.kind === "draw") {
    return ["stock"];
  }
  if (move.kind === "recycle") {
    return ["recycle"];
  }
  const source = move.source.pile === "waste" ? (["waste"] as const) : [];
  const operation = findTransferOperation(state, move);
  const operations = operation === null ? [] : [operation];
  if (move.destination.pile === "foundation") {
    return [...source, "foundation", ...operations];
  }
  const destination = state.columns[move.destination.columnIndex] ?? [];
  return [
    ...source,
    destination.length === 0 ? "king" : "stack",
    ...(move.cardCount > 1 ? (["run"] as const) : []),
    ...operations,
  ];
}

/**
 * 手順で伝えた手か。選んで囲む札をそのまま動かす手で、組札へ運ぶ手、並びを丸ごと列へ動かす手（K から始まる並びを空いた列へ、を含む）、
 * 捨て札のいちばん上を動かす手。読みの手順で山札をめくらせない「動かせる札がある」を、この手で決める。
 * 並びの途中から動かす手は、同じ札を2つの列の間で行き来させ続けられ、入れるとめくれる時が来なくなるので入れない。
 * 並びのいちばん手前の札だけを組札へ運ぶ手は、手を離すときに伝えるので入れない。組札から戻す手も入れない。
 */
function isTaughtTransfer(
  state: SolitaireState,
  move: SolitaireMove,
): move is SolitaireTransfer {
  return (
    move.kind === "transfer" && findTransferOperation(state, move) === null
  );
}

function isReadingMove(state: SolitaireState, move: SolitaireMove): boolean {
  return move.kind === "transfer"
    ? !isReturnFromFoundation(move)
    : !listSolitaireMoves(state).some((candidate) =>
        isTaughtTransfer(state, candidate),
      );
}

const columnRejectionRules = {
  "not-king": "king",
  "bottom-king": "king",
  "same-color": "stack",
  rank: "stack",
} as const satisfies Record<SolitaireColumnRejection, SolitaireTutorialRuleId>;

type SolitaireTutorialRejection =
  | { kind: "foundation"; card: SolitaireCard; next: SolitaireCard }
  | {
      kind: "column";
      rejection: SolitaireColumnRejection;
      cards: readonly SolitaireCard[];
      base: SolitaireCard | null;
    }
  | { kind: "waste"; cards: readonly SolitaireCard[] }
  | { kind: "foundation-card"; card: SolitaireCard }
  | { kind: "empty"; pile: SolitairePile };

function hasSelectableCard(
  state: SolitaireState,
  pile: SolitairePile,
): boolean {
  return (
    pile.pile !== "stock" &&
    listSolitaireSourceCandidates(state, pile).length > 0
  );
}

function findRejection(
  state: SolitaireState,
  source: SolitaireSource | null,
  pile: SolitairePile,
): SolitaireTutorialRejection | null {
  if (pile.pile === "stock") {
    return getSolitaireStockTurn(state) === null
      ? { kind: "empty", pile }
      : null;
  }
  if (source === null) {
    return hasSelectableCard(state, pile) ? null : { kind: "empty", pile };
  }
  if (isSameSolitairePile(source, pile)) {
    return null;
  }
  const cards = listSolitaireSourceCandidates(state, source);
  if (pile.pile === "waste") {
    return { kind: "waste", cards };
  }
  if (pile.pile === "foundation") {
    if (source.pile === "foundation") {
      return { kind: "foundation-card", card: cards[0]! };
    }
    if (findSolitaireFoundationRejection(state, source) === null) {
      return null;
    }
    const card = cards.at(-1)!;
    const suit = getSolitaireCardSuit(card);
    const next = createSolitaireCard(suit, state.foundations[suit] + 1);
    return { kind: "foundation", card, next };
  }
  const rejection = findSolitaireColumnRejection(
    state,
    source,
    pile.columnIndex,
  );
  if (rejection === null) {
    return null;
  }
  const base = state.columns[pile.columnIndex]?.at(-1) ?? null;
  if (base === null) {
    return { kind: "column", rejection, cards, base };
  }
  const stackRejection = findSolitaireStackRejection(cards[0]!, base);
  return stackRejection === null
    ? null
    : { kind: "column", rejection: stackRejection, cards, base };
}

function getRejectionRule(
  rejection: SolitaireTutorialRejection,
): SolitaireTutorialRuleId | null {
  switch (rejection.kind) {
    case "foundation":
      return "foundation";
    case "column":
      return columnRejectionRules[rejection.rejection];
    case "waste":
    case "foundation-card":
    case "empty":
      return null;
  }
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

function violate(
  board: SolitaireTutorialBoardState,
  pile: SolitairePile,
  selection: SolitairePileSelection,
): PerformResult {
  return { state: press(board, pile, selection), outcome: "violated" };
}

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
      if (reading && !isReadingMove(board.state, selection.move)) {
        return ignore(board);
      }
      return finishMove(
        board,
        pile,
        selection,
        reading && selection.move.kind === "transfer",
      );
    case "invalid":
      return reading && board.selectedSource === null
        ? ignore(board)
        : violate(board, pile, selection);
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

function describeEmptyPile(pile: SolitairePile): string {
  switch (pile.pile) {
    case "stock":
      return "山札にも捨て札にも札がありません";
    case "waste":
      return "捨て札には選択できる札がありません";
    case "column":
      return "空いた列には選択できる札がありません";
    case "foundation":
      return `${solitaireSuitSymbols[pile.suit]}の組札には選択できる札がありません`;
  }
}

function describeRejection(rejection: SolitaireTutorialRejection): string {
  switch (rejection.kind) {
    case "foundation": {
      const suit = solitaireSuitSymbols[getSolitaireCardSuit(rejection.card)];
      return `${formatSolitaireCardFace(rejection.card)}は${suit}の組札へ運べません\n${suit}の組札には次に${formatSolitaireCardFace(rejection.next)}を運べます`;
    }
    case "waste":
      return `${nameMovedCards(rejection.cards, rejection.cards.length)}は捨て札に置けません\n捨て札には山札の札だけ重なります`;
    case "foundation-card": {
      const suit = solitaireSuitSymbols[getSolitaireCardSuit(rejection.card)];
      return `${formatSolitaireCardFace(rejection.card)}はもう${suit}の組札にあります`;
    }
    case "empty":
      return describeEmptyPile(rejection.pile);
    case "column":
      return describeColumnRejection(rejection);
  }
}

function describeColumnRejection({
  rejection,
  cards,
  base,
}: Extract<SolitaireTutorialRejection, { kind: "column" }>): string {
  const start = formatSolitaireCardFace(cards[0]!);
  switch (rejection) {
    case "not-king":
      return `${nameMovedCards(cards, cards.length)}は空いた列に置けません\nKかKから始まる並びだけ置けます`;
    case "bottom-king":
      return `${start}は空いた列に置けません\n列のKは奥に札があるときだけ置けます`;
    case "same-color":
      return `${start}は${formatSolitaireCardFace(base!)}の上に置けません\n色が違う札だけ置けます`;
    case "rank":
      return `${start}は${formatSolitaireCardFace(base!)}の上に置けません\n数が1つ小さい札だけ置けます`;
  }
}

function nameMovedCards(
  cards: readonly SolitaireCard[],
  selectedCount: number,
): string {
  const first = formatSolitaireCardFace(cards[0]!);
  const last = formatSolitaireCardFace(cards.at(-1)!);
  const only = cards.length < selectedCount;
  switch (cards.length) {
    case 1:
      return only ? `${first}だけ` : first;
    case 2:
      return only ? `${first}と${last}だけ` : `${first}と${last}の並び`;
    default:
      return only
        ? `${first}から${last}までだけ`
        : `${first}から${last}までの並び`;
  }
}

function listMovedCards(
  state: SolitaireState,
  move: SolitaireTransfer,
): SolitaireCard[] {
  switch (move.source.pile) {
    case "column":
      return (state.columns[move.source.columnIndex] ?? []).slice(
        -move.cardCount,
      );
    case "waste":
    case "foundation":
      return [getMovedCard(state, move)];
  }
}

function findRepairMove(
  step: SolitaireTutorialStep | null,
  state: SolitaireState,
  source: SolitaireSource,
): SolitaireTransfer | null {
  if (
    step?.move?.kind === "transfer" &&
    isSameSolitairePile(step.move.source, source)
  ) {
    return step.move;
  }
  const moves = listSolitaireMoves(state).filter(
    (move): move is SolitaireTransfer =>
      move.kind === "transfer" && isSameSolitairePile(move.source, source),
  );
  function isOntoCard(move: SolitaireTransfer): boolean {
    return (
      move.destination.pile === "column" &&
      (state.columns[move.destination.columnIndex]?.length ?? 0) > 0
    );
  }
  return (
    moves.find((move) => move.destination.pile === "foundation") ??
    moves.find(isOntoCard) ??
    moves.find((move) => move.destination.pile === "column") ??
    null
  );
}

function describeRepair(
  step: SolitaireTutorialStep | null,
  state: SolitaireState,
  source: SolitaireSource,
): string {
  const move = findRepairMove(step, state, source);
  if (move === null) {
    return "選んだ札をもう一度タップして選択を外します";
  }
  const moved = nameMovedCards(
    listMovedCards(state, move),
    listSolitaireSourceCandidates(state, source).length,
  );
  if (move.destination.pile === "foundation") {
    return `${moved}を組札へ運びます`;
  }
  const base = state.columns[move.destination.columnIndex]?.at(-1);
  if (base !== undefined) {
    return `${moved}を${formatSolitaireCardFace(base)}の上に置きます`;
  }
  return move === step?.move
    ? `${moved}をいちばん左の空いた列に置きます`
    : `${moved}を空いた列に置きます`;
}

const selectSourceRepair = "動かす札をタップして選択します";

function describeSolitaireTutorialViolation(
  { step }: SolitaireTutorialSituation,
  { lastPress }: SolitaireTutorialBoardState,
): TutorialMessage {
  const fallback = { headline: "そこには置けません", detail: null };
  if (lastPress === null) {
    return fallback;
  }
  const { stateBefore, sourceBefore, pile } = lastPress;
  const rejection = findRejection(stateBefore, sourceBefore, pile);
  if (rejection === null) {
    return fallback;
  }
  return {
    headline: describeRejection(rejection),
    detail:
      sourceBefore === null
        ? selectSourceRepair
        : describeRepair(step, stateBefore, sourceBefore),
  };
}

export function describeSolitaireTutorialStep(
  step: SolitaireTutorialStep,
  { selectedSource }: SolitaireTutorialBoardState,
): TutorialMessage {
  return selectedSource !== null && step.destinationMessage !== null
    ? step.destinationMessage
    : step.message;
}

const readingDrawMessage: TutorialMessage = {
  headline: "山札をめくる前に\n動かせる札を探してみましょう",
  detail: "動かせる札が無くなってからめくると詰まりにくくなります",
};

export function describeSolitaireTutorialOffStep(
  step: SolitaireTutorialStep,
  { selectedSource }: SolitaireTutorialBoardState,
  pile: SolitairePile,
): TutorialMessage {
  if (step.move === null && pile.pile === "stock") {
    return readingDrawMessage;
  }
  return selectedSource !== null && step.destinationOffStepMessage !== null
    ? step.destinationOffStepMessage
    : step.offStepMessage;
}

/**
 * 終えた手順と、読みの手順を始めてから組札へ運んだ札の数で進む。1手で進むのは1つまでにする。
 * 読みの手順は、組札へ運んで終えても列に置いて終えても1つ進む。読みの手順を始めてから組札へ運んだ1枚目は、組札へ運んで終えたときは
 * 読みの手順の1つに、列に置いて終えたときは手を離した後に運んだ1枚目として、進めずに数える。
 * 組札から戻しても下げず、戻した札をもう一度運んでも進めない。
 */
export function getSolitaireTutorialProgressRatio(
  stepIndex: number,
  { mostFoundationCardCount }: SolitaireTutorialBoardState,
): number {
  const carriedAfterReadingStart = Math.max(
    0,
    mostFoundationCardCount - readingStartFoundationCardCount - 1,
  );
  return (
    (stepIndex + carriedAfterReadingStart) /
    SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT
  );
}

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
      return getSolitaireFoundationTop(state.foundations, move.source.suit)!;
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

/** 組札に無い札の数。1手で組札へ運べる札は1枚までなので、解き終えるまでの手数はこれより少なくならない。 */
function countLooseCards(state: SolitaireState): number {
  return (
    state.columns.reduce((count, cards) => count + cards.length, 0) +
    state.stock.length +
    state.waste.length
  );
}

/**
 * 組札から戻す手を除いて、`start` から解き終えるまでの最短の手順の、最初の手と手数。最初の手は `canStartWith` の手に限る。
 * 解き終えた盤面なら最初の手は `null`。解けなければ `null`。
 * 手数と組札に無い札の数の和が小さい盤面から順に調べる（A*）。組札に無い札の数は1手で1つまでしか減らないので、
 * 最初に解き終えた盤面に着いた手順が最短になる。手を離した後の盤面では、組札の札を列へ全部戻していても、調べる盤面がわずかで済む。
 */
function findShortestClear(
  start: SolitaireState,
  canStartWith: (move: SolitaireMove) => boolean,
): { move: SolitaireMove | null; moveCount: number } | null {
  type Entry = {
    state: SolitaireState;
    key: string;
    moveCount: number;
    firstMove: SolitaireMove | null;
  };
  const buckets: Entry[][] = [];
  const fewestMoveCounts = new Map<string, number>();
  function push(entry: Entry): void {
    const estimate = entry.moveCount + countLooseCards(entry.state);
    (buckets[estimate] ??= []).push(entry);
    fewestMoveCounts.set(entry.key, entry.moveCount);
  }
  push({
    state: start,
    key: JSON.stringify(start),
    moveCount: 0,
    firstMove: null,
  });
  for (let estimate = 0; estimate < buckets.length; estimate += 1) {
    const bucket = buckets[estimate] ?? [];
    for (let index = 0; index < bucket.length; index += 1) {
      const { state, key, moveCount, firstMove } = bucket[index]!;
      if (fewestMoveCounts.get(key)! < moveCount) {
        continue;
      }
      if (isSolitaireCleared(state)) {
        return { move: firstMove, moveCount };
      }
      for (const move of listSolitaireMoves(state)) {
        if (
          isReturnFromFoundation(move) ||
          (moveCount === 0 && !canStartWith(move))
        ) {
          continue;
        }
        const after = applySolitaireMove(state, move);
        if (after === null) {
          continue;
        }
        const afterKey = JSON.stringify(after);
        if ((fewestMoveCounts.get(afterKey) ?? Infinity) <= moveCount + 1) {
          continue;
        }
        push({
          state: after,
          key: afterKey,
          moveCount: moveCount + 1,
          firstMove: firstMove ?? move,
        });
      }
    }
  }
  return null;
}

function countShortestMovesToClear(start: SolitaireState): number | null {
  return findShortestClear(start, () => true)?.moveCount ?? null;
}

function findShortestMove(
  state: SolitaireState,
  selectedSource: SolitaireSource | null,
): SolitaireMove | null {
  return (
    findShortestClear(
      state,
      (move) =>
        selectedSource === null ||
        (move.kind === "transfer" &&
          isSameSolitairePile(move.source, selectedSource)),
    )?.move ?? null
  );
}

export function findSolitaireTutorialHint({
  state,
  selectedSource,
}: SolitaireTutorialBoardState): SolitaireMove | null {
  return (
    (selectedSource === null
      ? null
      : findShortestMove(state, selectedSource)) ??
    findShortestMove(state, null)
  );
}

export function getSolitaireTutorialHintMark(
  { state, selectedSource }: SolitaireTutorialBoardState,
  hint: SolitaireMove,
): SolitaireTutorialMark {
  if (
    hint.kind === "transfer" &&
    selectedSource !== null &&
    !isSameSolitairePile(selectedSource, hint.source)
  ) {
    return {
      pile: selectedSource,
      cardCount: getPileCardCount(state, selectedSource),
    };
  }
  return getMoveMark(state, selectedSource, hint);
}

export function isSolitaireTutorialHintKept(
  hint: SolitaireMove,
  before: SolitaireTutorialBoardState,
  after: SolitaireTutorialBoardState,
): boolean {
  if (after.state !== before.state) {
    return false;
  }
  const { selectedSource } = after;
  return (
    selectedSource === null ||
    (before.selectedSource !== null &&
      isSameSolitairePile(selectedSource, before.selectedSource)) ||
    (hint.kind === "transfer" &&
      isSameSolitairePile(selectedSource, hint.source))
  );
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

const howToPlayNotice = "残りのルールは「遊び方」で見られます";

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
      label: "数が1つずつ小さく色が交互の並びはまとめて動かせます",
    },
    { id: "king", label: "空いた列にはKかKから始まる並びを置けます" },
    { id: "stock", label: "山札をタップすると1枚めくれます" },
    { id: "waste", label: "捨て札はいちばん上の札だけ動かせます" },
    { id: "recycle", label: "空の山札をタップすると捨て札が山札に戻ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの札も\n組札へ運んでみましょう",
    detail: "並びを選択して組札をタップすると\nいちばん手前の札だけを運べます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: `全てのレベルが同じルールです\n${howToPlayNotice}`,
    },
    play: {
      headline: "完成です",
      detail: `プレイ中の盤面と同じルールです\n${howToPlayNotice}`,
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
  nameMovedCards,
};
