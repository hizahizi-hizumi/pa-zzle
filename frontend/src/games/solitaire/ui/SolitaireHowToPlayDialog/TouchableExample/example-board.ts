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

function isInitialForm(
  board: Pick<SolitaireExampleBoard, "state" | "selectedSource">,
  example: SolitaireHowToPlayExample,
): boolean {
  return (
    isSameSolitaireState(board.state, example.state) &&
    isSameSource(board.selectedSource, example.selectedSource ?? null)
  );
}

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
    // 選び直しや無効操作では試した手の結果が変わらないため、別の手を打つまで保持する。
    lastMove: moved ? selection.move : board.lastMove,
    lastAccepted: acceptedPresses[selection.type],
    rejectedPile: null,
  };
}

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
    // 無効な押下でも選択が残るので、続く正しい押下から手がかりを再開できる。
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

// 何も選んでいないときは無効な押下でも次に押す所は変わらない。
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

function findExampleTrial(example: SolitaireHowToPlayExample): {
  source: SolitaireSource;
  destination: SolitairePile;
} | null {
  const [first, ...rest] = example.presses;
  const source = example.selectedSource ?? first;
  if (source === undefined || source.pile === "stock") {
    return null;
  }
  // 置き元を再び押すのは選択解除・再選択であり、置き先ではない。
  const destination = (example.selectedSource ? example.presses : rest).find(
    (pile) => pile.pile !== "stock" && !isSameSolitairePile(pile, source),
  );
  return destination === undefined ? null : { source, destination };
}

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

function isRejectedExample(example: SolitaireHowToPlayExample): boolean {
  const trial = findExampleTrial(example);
  return (
    trial !== null &&
    selectSolitairePile(example.state, trial.source, trial.destination).type !==
      "move"
  );
}

export function isSelectingExampleTrialSource(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): boolean {
  return isSameSource(board.selectedSource, getExampleTrial(example).source);
}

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

// 見せる手に沿う選択は再押下だけで戻せるため、リセットを有効にしない。
export function hasExampleBoardChanged(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): boolean {
  return (
    !isSameSolitaireState(board.state, example.state) ||
    (board.selectedSource !== null && board.hintStep === null)
  );
}
