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

function bringToWaste(
  state: SolitaireState,
  card: number,
): SolitaireState | null {
  // 抽象化した山札からの取り出しを、実際のめくる・戻す操作に展開する。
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
  // 足場を先に実際の操作で作らなければ、目的の札を置けない。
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
