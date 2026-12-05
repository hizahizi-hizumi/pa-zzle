import type { ReadingMove } from "@/games/solitaire/problem/generation/reading-model";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";
import { getSolitaireCardSuit } from "@/games/solitaire/puzzle/card";
import {
  applySolitaireMove,
  getSolitaireStockTurn,
  type SolitaireMove,
} from "@/games/solitaire/puzzle/rules";
import {
  createSolitaireInitialState,
  getSolitaireFoundationTop,
  isSolitaireCleared,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";

/**
 * 読むモデルの解き筋を、配った盤面から遊ぶ画面と同じ規則（`applySolitaireMove`）で1手ずつ打ち直し、52枚を組札に置けるかを確かめる。
 * 読むモデルは山札を「いつでも取れる札の集まり」として扱うので、山札の札を使う手の前には、その札が捨て札の一番上に出るまで山札を押す。
 * 足場（`chain`）の札は、動かす札より先に、動かす先の列へ下から順に置く。どこかで打てない手があれば `false`。
 */
export function replaySolitaireSolution(
  { columns, stock }: SolitaireProblem,
  path: readonly ReadingMove[],
): boolean {
  let state: SolitaireState | null = createSolitaireInitialState(
    columns,
    stock,
  );
  for (const move of path) {
    state = replayReadingMove(state, move);
    if (state === null) {
      return false;
    }
  }
  return isSolitaireCleared(state);
}

function apply(
  state: SolitaireState | null,
  move: SolitaireMove,
): SolitaireState | null {
  return state && applySolitaireMove(state, move);
}

/** 山札を押して、`card` を捨て札の一番上に出す。山札にも捨て札にも無ければ `null`。 */
function bringToWaste(
  state: SolitaireState,
  card: number,
): SolitaireState | null {
  const presses = state.stock.length + state.waste.length + 1;
  let current: SolitaireState | null = state;
  for (let press = 0; current !== null && press <= presses; press += 1) {
    if (current.waste.at(-1) === card) {
      return current;
    }
    const turn = getSolitaireStockTurn(current);
    current = turn && applySolitaireMove(current, turn);
  }
  return null;
}

/** 山札か組札の一番上にある `card` を、列 `columnIndex` へ置く。 */
function placeChainCard(
  state: SolitaireState | null,
  { card, source }: ReadingMove["chain"][number],
  columnIndex: number,
): SolitaireState | null {
  const destination = { pile: "column", columnIndex } as const;
  if (state === null) {
    return null;
  }
  if (source === "stock") {
    return apply(bringToWaste(state, card), {
      kind: "transfer",
      source: { pile: "waste" },
      destination,
      cardCount: 1,
    });
  }
  const suit = getSolitaireCardSuit(card);
  return getSolitaireFoundationTop(state.foundations, suit) === card
    ? apply(state, {
        kind: "transfer",
        source: { pile: "foundation", suit },
        destination,
        cardCount: 1,
      })
    : null;
}

function replayReadingMove(
  state: SolitaireState,
  move: ReadingMove,
): SolitaireState | null {
  const { kind, card, from, to, chain } = move;
  if (kind === "F") {
    if (from < 0) {
      return apply(bringToWaste(state, card), {
        kind: "transfer",
        source: { pile: "waste" },
        destination: { pile: "foundation" },
        cardCount: 1,
      });
    }
    return state.columns[from]?.at(-1) === card
      ? apply(state, {
          kind: "transfer",
          source: { pile: "column", columnIndex: from },
          destination: { pile: "foundation" },
          cardCount: 1,
        })
      : null;
  }
  const landed = chain.reduce<SolitaireState | null>(
    (current, link) => placeChainCard(current, link, to),
    state,
  );
  if (landed === null) {
    return null;
  }
  const destination = { pile: "column", columnIndex: to } as const;
  if (kind === "B" || kind === "BC") {
    const suit = getSolitaireCardSuit(card);
    return getSolitaireFoundationTop(landed.foundations, suit) === card
      ? apply(landed, {
          kind: "transfer",
          source: { pile: "foundation", suit },
          destination,
          cardCount: 1,
        })
      : null;
  }
  const column = landed.columns[from] ?? [];
  const index = column.indexOf(card);
  return index < 0
    ? null
    : apply(landed, {
        kind: "transfer",
        source: { pile: "column", columnIndex: from },
        destination,
        cardCount: column.length - index,
      });
}
