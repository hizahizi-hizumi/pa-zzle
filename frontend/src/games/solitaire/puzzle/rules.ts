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

/** 札を取り出せる山。組札はマークごとに別の山。 */
export type SolitaireSource =
  | { pile: "column"; columnIndex: number }
  | { pile: "waste" }
  | { pile: "foundation"; suit: SolitaireSuit };

/** 札を置ける山。組札へは札のマークの組札へ置くので、どのマークの組札かを持たない。 */
export type SolitaireDestination =
  | { pile: "column"; columnIndex: number }
  | { pile: "foundation" };

/**
 * 置き元の山の手前の札を、置き先の山へ動かす手。`cardCount` は動かす札の枚数で、列から列へ並びを動かすときだけ2以上になる。
 * 置き元の山と置き先の山の組で、動かせる札の枚数は1通りに決まる（`findSolitaireTransfer`）。
 */
export type SolitaireTransfer = {
  kind: "transfer";
  source: SolitaireSource;
  destination: SolitaireDestination;
  cardCount: number;
};

/** 山札を押す手。山札が残っていれば1枚めくり（`draw`）、空なら捨て札を山札へ戻す（`recycle`）。 */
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

/** 列の一番手前に `card` を置ける。空いた列には K だけを置ける。 */
export function canPlaceSolitaireCardOnColumn(
  card: SolitaireCard,
  column: SolitaireColumn,
): boolean {
  const base = column.at(-1);
  return base === undefined
    ? getSolitaireCardRank(card) === SOLITAIRE_KING_RANK
    : canStackSolitaireCard(card, base);
}

/** 札のマークの組札に `card` を置ける。組札へは A から数の順に置く。 */
export function canPlaceSolitaireCardOnFoundation(
  foundations: SolitaireFoundations,
  card: SolitaireCard,
): boolean {
  return (
    foundations[getSolitaireCardSuit(card)] + 1 === getSolitaireCardRank(card)
  );
}

/** 置き元の山から1枚だけ動かせる札。列は一番手前、捨て札は一番上、組札は一番上の札。空なら `null`。 */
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

/** 置き元の山と置き先の山の組で打てる手。打てなければ `null`。 */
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

/**
 * 列へ置けないわけ。置き元の山から列へ打てる手が無いとき（`findSolitaireTransfer`）、どの条件で外れたかを言う。
 * - `not-king`: 空いた列へ、K でない札を置こうとした（列から動かすなら、動かせる並びに K が無い）。
 * - `bottom-king`: 空いた列へ、いちばん奥の K から始まる列を丸ごと動かそうとした。
 * - `same-color`: 置き先のいちばん手前の札より数が1つ小さい札はあるが、色が同じ。
 * - `rank`: 置き先のいちばん手前の札より数が1つ小さい札が無い。
 * 列から動かすときは、動かせる並びのうち置き先に数の合う札（並びの中で高々1枚）で比べる。
 */
export type SolitaireColumnRejection =
  | "not-king"
  | "bottom-king"
  | "same-color"
  | "rank";

/** 置き元を選ぶと囲む札で、列へ重ねる候補の札。列は動かせる並びの札、捨て札と組札はいちばん上の札。 */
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

/** `card` を列の札 `base` の上に重ねられないわけ。数が1つ小さくなければ `rank`、数は合うが色が同じなら `same-color`。重ねられれば `null`。 */
export function findSolitaireStackRejection(
  card: SolitaireCard,
  base: SolitaireCard,
): "rank" | "same-color" | null {
  if (getSolitaireCardRank(card) + 1 !== getSolitaireCardRank(base)) {
    return "rank";
  }
  return canStackSolitaireCard(card, base) ? null : "same-color";
}

/**
 * 置き元の山から列 `columnIndex` へ置けないわけ。置ける・置き元に札が無い・置き元と置き先が同じ列のときは `null`。
 */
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

/**
 * 置き元の山から組札へ運べないわけ。運ぶ札が札のマークの組札の次の数でないときに `rank`（数違い）を返す。
 * 運べる・置き元に札が無い・組札から組札へ運ぼうとしたときは `null`。
 */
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

/** 今の盤面で打てる手のすべて。置き元の山と置き先の山の組ごとに1つずつと、山札を押す手。 */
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

/** 手を打った後の盤面。今の盤面で打てない手なら `null`。 */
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
