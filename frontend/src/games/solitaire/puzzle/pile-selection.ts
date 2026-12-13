import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";
import {
  findSolitaireTransfer,
  getSolitaireStockTurn,
  type SolitaireDestination,
  type SolitaireMove,
  type SolitaireSource,
} from "@/games/solitaire/puzzle/rules";
import {
  getSolitaireFoundationTop,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";

export type SolitairePile =
  | { pile: "stock" }
  | { pile: "waste" }
  | { pile: "column"; columnIndex: number }
  | { pile: "foundation"; suit: SolitaireSuit };

export type SolitairePileSelection =
  | { type: "source-selected" | "source-deselected"; source: SolitaireSource }
  | { type: "invalid"; pile: SolitairePile }
  | { type: "move"; move: SolitaireMove };

export function isSameSolitairePile(
  left: SolitairePile,
  right: SolitairePile,
): boolean {
  switch (left.pile) {
    case "stock":
    case "waste":
      return right.pile === left.pile;
    case "column":
      return right.pile === "column" && right.columnIndex === left.columnIndex;
    case "foundation":
      return right.pile === "foundation" && right.suit === left.suit;
  }
}

function hasSourceCard(
  state: SolitaireState,
  source: SolitaireSource,
): boolean {
  switch (source.pile) {
    case "column":
      return (state.columns[source.columnIndex]?.length ?? 0) > 0;
    case "waste":
      return state.waste.length > 0;
    case "foundation":
      return getSolitaireFoundationTop(state.foundations, source.suit) !== null;
  }
}

function toDestination(pile: SolitaireSource): SolitaireDestination | null {
  switch (pile.pile) {
    case "column":
      return pile;
    case "foundation":
      return { pile: "foundation" };
    case "waste":
      return null;
  }
}

export function selectSolitairePile(
  state: SolitaireState,
  selectedSource: SolitaireSource | null,
  pile: SolitairePile,
): SolitairePileSelection {
  if (pile.pile === "stock") {
    const stockTurn = getSolitaireStockTurn(state);
    return stockTurn
      ? { type: "move", move: stockTurn }
      : { type: "invalid", pile };
  }
  if (selectedSource === null) {
    return hasSourceCard(state, pile)
      ? { type: "source-selected", source: pile }
      : { type: "invalid", pile };
  }
  if (isSameSolitairePile(selectedSource, pile)) {
    return { type: "source-deselected", source: selectedSource };
  }
  const destination = toDestination(pile);
  const transfer =
    destination && findSolitaireTransfer(state, selectedSource, destination);
  return transfer
    ? { type: "move", move: transfer }
    : { type: "invalid", pile };
}

export function getSolitaireSelectedSourceAfterPress(
  selectedSource: SolitaireSource | null,
  selection: SolitairePileSelection,
): SolitaireSource | null {
  switch (selection.type) {
    case "source-selected":
      return selection.source;
    case "source-deselected":
    case "move":
      return null;
    case "invalid":
      return selectedSource;
  }
}
