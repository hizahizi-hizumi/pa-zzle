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
  type SolitaireColumnRejection,
  type SolitaireDestination,
  type SolitaireMove,
  type SolitaireSource,
  type SolitaireTransfer,
} from "@/games/solitaire/puzzle/rules";
import {
  isSameSolitaireState,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import type { SolitaireHowToPlayExample } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";

/**
 * 触れる例の今の姿。
 * - `selectedSource`: 選んでいる置き元。
 * - `lastMove`: 最後に打った手（山札を押した手を含む）。
 * - `lastAccepted`: 盤面が最後に受け付けた押し方。選んだ・選ぶのをやめた・手を打ったのどれかで、受け付けない押し方では変えない。
 * - `rejectedPile`: 最後に押して受け付けなかった山。盤面が変わるか、選び直す・選ぶのをやめるまで残す。
 * - `hintStep`: 例が見せる手（`presses`）のうち、次に押す山の番号。見せる手から外れたら `null`。
 */
export type SolitaireExampleBoard = {
  state: SolitaireState;
  selectedSource: SolitaireSource | null;
  lastMove: SolitaireMove | null;
  lastAccepted: "selected" | "deselected" | "moved" | null;
  rejectedPile: SolitairePile | null;
  hintStep: number | null;
};

export function createSolitaireExampleBoard(
  example: SolitaireHowToPlayExample,
): SolitaireExampleBoard {
  return {
    state: example.state,
    selectedSource: example.selectedSource ?? null,
    lastMove: null,
    lastAccepted: null,
    rejectedPile: null,
    hintStep: 0,
  };
}

function isSameSource(
  left: SolitaireSource | null,
  right: SolitaireSource | null,
): boolean {
  return left === null || right === null
    ? left === right
    : isSameSolitairePile(left, right);
}

/** 例の最初の形（最初の盤面と、最初から選んでおく置き元）か。 */
function isInitialForm(
  board: Pick<SolitaireExampleBoard, "state" | "selectedSource">,
  example: SolitaireHowToPlayExample,
): boolean {
  return (
    isSameSolitaireState(board.state, example.state) &&
    isSameSource(board.selectedSource, example.selectedSource ?? null)
  );
}

/** まだ手を打たず、最初から選んでおく置き元のまま（選んでいなければ選ばないまま）か。 */
export function hasExampleBoardStayed(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): boolean {
  return board.lastMove === null && isInitialForm(board, example);
}

const acceptedPresses = {
  "source-selected": "selected",
  "source-deselected": "deselected",
  move: "moved",
} as const satisfies Record<
  Exclude<SolitairePileSelection["type"], "invalid">,
  SolitaireExampleBoard["lastAccepted"]
>;

/** 押した山で盤面がどう変わるか。選びは本番と同じ遷移（`getSolitaireSelectedSourceAfterPress`）で求める。手がかりの進みは除く。 */
function applyPress(
  board: SolitaireExampleBoard,
  selection: SolitairePileSelection,
  pile: SolitairePile,
): Omit<SolitaireExampleBoard, "hintStep"> {
  const selectedSource = getSolitaireSelectedSourceAfterPress(
    board.selectedSource,
    selection,
  );
  if (selection.type === "invalid") {
    return { ...board, selectedSource, rejectedPile: pile };
  }
  const moved = selection.type === "move";
  return {
    state: moved
      ? (applySolitaireMove(board.state, selection.move) ?? board.state)
      : board.state,
    selectedSource,
    lastMove: moved ? selection.move : board.lastMove,
    lastAccepted: acceptedPresses[selection.type],
    rejectedPile: null,
  };
}

/**
 * 山を押す。本番のプレイと同じく、置き元を選び、選ぶのをやめ、手を打ち、受け付けない押し方は盤面も選びも変えない。
 * 例が見せる手のとおりに押したら、手がかりを次の山へ進め、外れたら手がかりを消す。見せる手の途中で最初の形に戻る手（選ぶのを
 * やめる手）は、見せる手のとおりなら進める。見せる手を押し終えたときと、外れたときに最初の形に戻れば、手がかりを最初から付け直す。
 * 受け付けない押し方では、手がかりの進みを変えずに押した山を残す。選びが残るので、続けて見せる手の山を押せばそのまま続けられるため。
 * 盤面が受け付けたことも返し、本番と同じ動きと音に使う。
 */
export function pressSolitaireExamplePile(
  board: SolitaireExampleBoard,
  pile: SolitairePile,
  example: SolitaireHowToPlayExample,
): { board: SolitaireExampleBoard; selection: SolitairePileSelection } {
  const selection = selectSolitairePile(
    board.state,
    board.selectedSource,
    pile,
  );
  const next = applyPress(board, selection, pile);
  if (selection.type === "invalid") {
    return { board: { ...next, hintStep: board.hintStep }, selection };
  }
  const expected =
    board.hintStep === null ? undefined : example.presses[board.hintStep];
  const followed =
    expected !== undefined && isSameSolitairePile(expected, pile);
  const nextStep = followed ? board.hintStep! + 1 : null;
  const hintStep =
    nextStep !== null && nextStep < example.presses.length
      ? nextStep
      : isInitialForm(next, example)
        ? 0
        : nextStep;
  return { board: { ...next, hintStep }, selection };
}

/**
 * 押す所の手がかりを付ける山。例が見せる手を押していく途中なら、次に押す山に付ける。押し終えた後と、見せる手から外れた後は付けない。
 * 選んでいる間に受け付けない山を押した後は、次に受け付ける押し方（選ぶ・選ぶのをやめる・手を打つ）まで付けない。何も選ばずに
 * 押して受け付けなかったときは、押す所が変わらないので付けたままにする。最初から選んでおく例で、最初の盤面のまま選ぶのをやめたときは、
 * 置き元を選び直す所に付ける。最初の盤面で見せる手を打てない例（✕ の例）には付けない。✓ の例と同じ誘い方に見え、押せば通るように
 * 読めるため。
 */
export function getSolitaireExampleHintPile(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): SolitairePile | null {
  if (
    isRejectedExample(example) ||
    (board.rejectedPile !== null && board.selectedSource !== null)
  ) {
    return null;
  }
  if (
    example.selectedSource !== undefined &&
    board.selectedSource === null &&
    isSameSolitaireState(board.state, example.state)
  ) {
    return example.selectedSource;
  }
  return board.hintStep === null
    ? null
    : (example.presses[board.hintStep] ?? null);
}

/**
 * 例が見せる、札を動かす手の置き元と置き先。最初から選んでいる置き元か最初に押す山を置き元にし、その後に押す山のうち、山札でも置き元でも
 * ない最初の山を置き先にする（選ぶのをやめてから選び直す手は飛ばす）。札を動かす手を見せない例は `null`。
 */
function findExampleTrial(example: SolitaireHowToPlayExample): {
  source: SolitaireSource;
  destination: SolitairePile;
} | null {
  const [first, ...rest] = example.presses;
  const source = example.selectedSource ?? first;
  if (source === undefined || source.pile === "stock") {
    return null;
  }
  const destination = (example.selectedSource ? example.presses : rest).find(
    (pile) => pile.pile !== "stock" && !isSameSolitairePile(pile, source),
  );
  return destination === undefined ? null : { source, destination };
}

/** 判定を添える例が見せる手。添える例は、札を動かす手を見せる例にする。 */
function getExampleTrial(example: SolitaireHowToPlayExample): {
  source: SolitaireSource;
  destination: SolitairePile;
} {
  const trial = findExampleTrial(example);
  if (trial === null) {
    throw new Error("例が見せる手に、置き元と置き先がありません。");
  }
  return trial;
}

/**
 * 最初の盤面で例が見せる手を打てない例（できる形とできない形の対の、できない形）か。札を動かす手を見せない例（山札をめくるだけの例など）は
 * 打てない例に数えない。
 */
function isRejectedExample(example: SolitaireHowToPlayExample): boolean {
  const trial = findExampleTrial(example);
  return (
    trial !== null &&
    selectSolitairePile(example.state, trial.source, trial.destination).type !==
      "move"
  );
}

/** 例が見せる手の置き元を、今選んでいるか。 */
export function isSelectingExampleTrialSource(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): boolean {
  return isSameSource(board.selectedSource, getExampleTrial(example).source);
}

/** 今の盤面で例が見せる手（置き元から置き先へ）を打つときの手。本番で置き元を選んで置き先を押したときに打つ手で、打てなければ `null`。 */
export function findExampleTrialTransfer(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): SolitaireTransfer | null {
  const { source, destination } = getExampleTrial(example);
  const selection = selectSolitairePile(board.state, source, destination);
  return selection.type === "move" && selection.move.kind === "transfer"
    ? selection.move
    : null;
}

/**
 * 今の盤面で例が見せる手を打てないわけ。置き先が列なら列へ置けないわけを、置き先が組札なら、運ぶ札が組札の次の数でないときに
 * `rank`（数違い）を返す。打てるときと、わけを言えないとき（置き元に札が無い・組札から組札へ運ぶ・置き先が列と組札のどちらでもない）は `null`。
 */
export function findExampleTrialRejection(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): SolitaireColumnRejection | null {
  const { source, destination } = getExampleTrial(example);
  if (destination.pile === "column") {
    return findSolitaireColumnRejection(
      board.state,
      source,
      destination.columnIndex,
    );
  }
  return destination.pile === "foundation"
    ? findSolitaireFoundationRejection(board.state, source)
    : null;
}

function isSameDestination(
  destination: SolitaireDestination,
  pile: SolitairePile,
): boolean {
  return destination.pile === "foundation"
    ? pile.pile === "foundation"
    : pile.pile === "column" && pile.columnIndex === destination.columnIndex;
}

/**
 * 最後に打った手が、例が見せる手（置き元から置き先へ）か。打った後に別の山を選んだり弾かれたりしても、試した手の結果は変わらないので、
 * 別の手を打つ（打った札を元の所へ戻すなど）までは打った手とみなす。
 */
export function hasPlayedExampleTrial(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): boolean {
  const { lastMove } = board;
  if (lastMove?.kind !== "transfer") {
    return false;
  }
  const { source, destination } = getExampleTrial(example);
  return (
    isSameSolitairePile(lastMove.source, source) &&
    isSameDestination(lastMove.destination, destination)
  );
}

/**
 * 最後に打った手で札を置いた列。選んでいる間と最初の盤面に戻った後は `null`。何も選ばずに札の無い山を押して弾かれても、
 * 盤面は変わらないので、置いた列のまま返す（対の例の `hasPlayedExampleTrial` と同じく、試した手の結果を残す）。
 * 列ごとの答えでは、置いた列に試した手の結果を付ける。
 */
export function findExamplePlacedColumn(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): number | null {
  const { lastMove } = board;
  if (
    board.selectedSource !== null ||
    lastMove?.kind !== "transfer" ||
    lastMove.destination.pile !== "column" ||
    isSameSolitaireState(board.state, example.state)
  ) {
    return null;
  }
  return lastMove.destination.columnIndex;
}

/**
 * 今の盤面で、選んでいる置き元から各列へ置けるか。本番で置き先を押したときに手を打つかで決め、置けない列には本番の判定から
 * 置けないわけを添える。選んでいる列自身は `null`。置き元を選んでいなければ、答えは無いので `null` を返す。
 */
export function judgeSolitaireExampleColumns(
  board: SolitaireExampleBoard,
  columnIndexes: readonly number[],
):
  | (
      | { allowed: true }
      | { allowed: false; rejection: SolitaireColumnRejection | null }
      | null
    )[]
  | null {
  const { state, selectedSource } = board;
  if (selectedSource === null) {
    return null;
  }
  return columnIndexes.map((columnIndex) => {
    const pile: SolitairePile = { pile: "column", columnIndex };
    if (isSameSolitairePile(selectedSource, pile)) {
      return null;
    }
    if (selectSolitairePile(state, selectedSource, pile).type === "move") {
      return { allowed: true };
    }
    return {
      allowed: false,
      rejection: findSolitaireColumnRejection(
        state,
        selectedSource,
        columnIndex,
      ),
    };
  });
}

/**
 * 最初の形から変わったか。最初の盤面から変わったときと、例が見せる手から外れた山を選んでいるときに変わったとみなす。
 * 見せる手のとおりに選んだ・選ぶのをやめた・弾かれただけでは変わったとみなさない。同じ山をもう一度押せば戻せるため。
 */
export function hasExampleBoardChanged(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): boolean {
  return (
    !isSameSolitaireState(board.state, example.state) ||
    (board.selectedSource !== null && board.hintStep === null)
  );
}
