import {
  canStackSolitaireCard,
  getSolitaireCardRank,
  getSolitaireCardSuit,
  SOLITAIRE_KING_RANK,
  type SolitaireCard,
  type SolitaireSuit,
  solitaireSuits,
} from "@/games/solitaire/puzzle/card";
import {
  findSolitaireRunStart,
  getSolitaireFoundationTop,
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireColumn,
  type SolitaireFoundations,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";

export type SolitaireSource =
  | { pile: "column"; columnIndex: number }
  | { pile: "waste" }
  | { pile: "foundation"; suit: SolitaireSuit };

/** 札を置ける山。組札へは札のマークの組札へ置くので、どのマークの組札かを持たない。 */
export type SolitaireDestination =
  | { pile: "column"; columnIndex: number }
  | { pile: "foundation" };

export type SolitaireTransfer = {
  kind: "transfer";
  source: SolitaireSource;
  destination: SolitaireDestination;
  cardCount: number;
};

export type SolitaireStockTurn = { kind: "draw" } | { kind: "recycle" };

export type SolitaireMove = SolitaireTransfer | SolitaireStockTurn;

const solitaireSources: readonly SolitaireSource[] = [
  ...Array.from(
    { length: SOLITAIRE_COLUMN_COUNT },
    (_, columnIndex): SolitaireSource => ({ pile: "column", columnIndex }),
  ),
  { pile: "waste" },
  ...solitaireSuits.map(
    (suit): SolitaireSource => ({ pile: "foundation", suit }),
  ),
];

const solitaireDestinations: readonly SolitaireDestination[] = [
  ...Array.from(
    { length: SOLITAIRE_COLUMN_COUNT },
    (_, columnIndex): SolitaireDestination => ({ pile: "column", columnIndex }),
  ),
  { pile: "foundation" },
];

export function canPlaceSolitaireCardOnColumn(
  card: SolitaireCard,
  column: SolitaireColumn,
): boolean {
  const base = column.at(-1);
  return base === undefined
    ? getSolitaireCardRank(card) === SOLITAIRE_KING_RANK
    : canStackSolitaireCard(card, base);
}

export function canPlaceSolitaireCardOnFoundation(
  foundations: SolitaireFoundations,
  card: SolitaireCard,
): boolean {
  return (
    foundations[getSolitaireCardSuit(card)] + 1 === getSolitaireCardRank(card)
  );
}

function getSolitaireSourceTop(
  state: SolitaireState,
  source: SolitaireSource,
): SolitaireCard | null {
  switch (source.pile) {
    case "column":
      return state.columns[source.columnIndex]?.at(-1) ?? null;
    case "waste":
      return state.waste.at(-1) ?? null;
    case "foundation":
      return getSolitaireFoundationTop(state.foundations, source.suit);
  }
}

/**
 * 列から別の列へ動かせる札の枚数。動かす並びの一番奥の札は、置き先の手前の札に重ねられる札か、置き先が空なら K に限る。
 * 並びの中の札は数がどれも違うので、置き先に重ねられる札は高々1枚に決まる。
 * 一番奥から K で始まる列を丸ごと空いた列へ動かす手は、列を入れ替えるだけで盤面が変わらないので打てない。
 */
function countColumnToColumnCards(
  column: SolitaireColumn,
  destination: SolitaireColumn,
): number {
  const runStart = findSolitaireRunStart(column);
  const base = destination.at(-1);
  for (let index = runStart; index < column.length; index += 1) {
    const card = column[index]!;
    const fits =
      base === undefined
        ? getSolitaireCardRank(card) === SOLITAIRE_KING_RANK && index > 0
        : canStackSolitaireCard(card, base);
    if (fits) {
      return column.length - index;
    }
  }
  return 0;
}

export function findSolitaireTransfer(
  state: SolitaireState,
  source: SolitaireSource,
  destination: SolitaireDestination,
): SolitaireTransfer | null {
  const card = getSolitaireSourceTop(state, source);
  if (card === null) {
    return null;
  }

  let cardCount = 0;
  if (destination.pile === "foundation") {
    cardCount =
      source.pile !== "foundation" &&
      canPlaceSolitaireCardOnFoundation(state.foundations, card)
        ? 1
        : 0;
  } else if (
    !(
      source.pile === "column" && source.columnIndex === destination.columnIndex
    )
  ) {
    const destinationColumn = state.columns[destination.columnIndex];
    if (!destinationColumn) {
      return null;
    }
    cardCount =
      source.pile === "column"
        ? countColumnToColumnCards(
            state.columns[source.columnIndex]!,
            destinationColumn,
          )
        : canPlaceSolitaireCardOnColumn(card, destinationColumn)
          ? 1
          : 0;
  }

  return cardCount === 0
    ? null
    : { kind: "transfer", source, destination, cardCount };
}

export type SolitaireColumnRejection =
  | "not-king"
  | "bottom-king"
  | "same-color"
  | "rank";

export function listSolitaireSourceCandidates(
  state: SolitaireState,
  source: SolitaireSource,
): SolitaireCard[] {
  if (source.pile !== "column") {
    const card = getSolitaireSourceTop(state, source);
    return card === null ? [] : [card];
  }
  const column = state.columns[source.columnIndex] ?? [];
  return column.slice(findSolitaireRunStart(column));
}

export function findSolitaireStackRejection(
  card: SolitaireCard,
  base: SolitaireCard,
): "rank" | "same-color" | null {
  if (getSolitaireCardRank(card) + 1 !== getSolitaireCardRank(base)) {
    return "rank";
  }
  return canStackSolitaireCard(card, base) ? null : "same-color";
}

export function findSolitaireColumnRejection(
  state: SolitaireState,
  source: SolitaireSource,
  columnIndex: number,
): SolitaireColumnRejection | null {
  if (
    (source.pile === "column" && source.columnIndex === columnIndex) ||
    findSolitaireTransfer(state, source, { pile: "column", columnIndex }) !==
      null
  ) {
    return null;
  }
  const candidates = listSolitaireSourceCandidates(state, source);
  if (candidates.length === 0) {
    return null;
  }
  const base = state.columns[columnIndex]?.at(-1);
  if (base === undefined) {
    return candidates.some(
      (card) => getSolitaireCardRank(card) === SOLITAIRE_KING_RANK,
    )
      ? "bottom-king"
      : "not-king";
  }
  return candidates.some(
    (card) => findSolitaireStackRejection(card, base) !== "rank",
  )
    ? "same-color"
    : "rank";
}

export function findSolitaireFoundationRejection(
  state: SolitaireState,
  source: SolitaireSource,
): "rank" | null {
  const card = getSolitaireSourceTop(state, source);
  return card !== null &&
    source.pile !== "foundation" &&
    !canPlaceSolitaireCardOnFoundation(state.foundations, card)
    ? "rank"
    : null;
}

export function getSolitaireStockTurn(
  state: SolitaireState,
): SolitaireStockTurn | null {
  if (state.stock.length > 0) {
    return { kind: "draw" };
  }
  return state.waste.length > 0 ? { kind: "recycle" } : null;
}

export function listSolitaireMoves(state: SolitaireState): SolitaireMove[] {
  const moves: SolitaireMove[] = [];
  for (const source of solitaireSources) {
    for (const destination of solitaireDestinations) {
      const transfer = findSolitaireTransfer(state, source, destination);
      if (transfer) {
        moves.push(transfer);
      }
    }
  }
  const stockTurn = getSolitaireStockTurn(state);
  if (stockTurn) {
    moves.push(stockTurn);
  }
  return moves;
}

function removeSolitaireSourceCards(
  state: SolitaireState,
  source: SolitaireSource,
  cardCount: number,
): { state: SolitaireState; cards: readonly SolitaireCard[] } {
  switch (source.pile) {
    case "column": {
      const column = state.columns[source.columnIndex]!;
      const columns = [...state.columns];
      columns[source.columnIndex] = column.slice(0, -cardCount);
      return {
        state: { ...state, columns },
        cards: column.slice(-cardCount),
      };
    }
    case "waste":
      return {
        state: { ...state, waste: state.waste.slice(0, -1) },
        cards: state.waste.slice(-1),
      };
    case "foundation":
      return {
        state: {
          ...state,
          foundations: {
            ...state.foundations,
            [source.suit]: state.foundations[source.suit] - 1,
          },
        },
        cards: [getSolitaireFoundationTop(state.foundations, source.suit)!],
      };
  }
}

function applySolitaireTransfer(
  state: SolitaireState,
  { source, destination, cardCount }: SolitaireTransfer,
): SolitaireState {
  const removed = removeSolitaireSourceCards(state, source, cardCount);
  if (destination.pile === "foundation") {
    const suit = getSolitaireCardSuit(removed.cards[0]!);
    return {
      ...removed.state,
      foundations: {
        ...removed.state.foundations,
        [suit]: removed.state.foundations[suit] + 1,
      },
    };
  }
  const columns = [...removed.state.columns];
  columns[destination.columnIndex] = [
    ...columns[destination.columnIndex]!,
    ...removed.cards,
  ];
  return { ...removed.state, columns };
}

export function applySolitaireMove(
  state: SolitaireState,
  move: SolitaireMove,
): SolitaireState | null {
  if (move.kind === "draw") {
    const [card, ...stock] = state.stock;
    return card === undefined
      ? null
      : { ...state, stock, waste: [...state.waste, card] };
  }
  if (move.kind === "recycle") {
    return getSolitaireStockTurn(state)?.kind === "recycle"
      ? { ...state, stock: state.waste, waste: [] }
      : null;
  }

  const transfer = findSolitaireTransfer(state, move.source, move.destination);
  return transfer?.cardCount === move.cardCount
    ? applySolitaireTransfer(state, transfer)
    : null;
}
