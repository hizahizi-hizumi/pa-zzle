import {
  getSolitaireCardSuit,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type {
  SolitaireMove,
  SolitaireSource,
} from "@/games/solitaire/puzzle/rules";
import {
  findSolitaireRunStart,
  getSolitaireFoundationTop,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  getSolitaireColumnCardPosition,
  getSolitairePileTopPosition,
  type SolitaireBoardGeometry,
  type SolitaireCardPosition,
} from "@/games/solitaire/ui/board/board-geometry";

export type SolitaireCardMotionKey = `card-${SolitaireCard}` | "stock";

export function getSolitaireCardMotionKey(
  card: SolitaireCard,
): SolitaireCardMotionKey {
  return `card-${card}`;
}

export type SolitaireCardTravel = {
  key: SolitaireCardMotionKey;
  from: SolitaireCardPosition;
  to: SolitaireCardPosition;
};

type SolitaireBoardSnapshot = {
  state: SolitaireState;
  geometry: SolitaireBoardGeometry;
};

function listSourceCards(
  { state, geometry }: SolitaireBoardSnapshot,
  source: SolitaireSource,
  cardCount: number,
): { card: SolitaireCard; position: SolitaireCardPosition }[] {
  if (source.pile === "column") {
    const column = state.columns[source.columnIndex] ?? [];
    return column.slice(-cardCount).map((card, index) => ({
      card,
      position: getSolitaireColumnCardPosition(
        geometry,
        source.columnIndex,
        column.length - cardCount + index,
      ),
    }));
  }
  const card =
    source.pile === "waste"
      ? state.waste.at(-1)
      : getSolitaireFoundationTop(state.foundations, source.suit);
  return card === undefined || card === null
    ? []
    : [
        {
          card,
          position: getSolitairePileTopPosition(geometry, state, source),
        },
      ];
}

/** 動いた札が着く山。 */
export function getSolitaireArrivalPile(
  move: SolitaireMove,
  before: SolitaireBoardSnapshot,
): SolitairePile | null {
  switch (move.kind) {
    case "draw":
      return { pile: "waste" };
    case "recycle":
      return { pile: "stock" };
    case "transfer": {
      if (move.destination.pile === "column") {
        return move.destination;
      }
      const [moved] = listSourceCards(before, move.source, 1);
      return moved === undefined
        ? null
        : { pile: "foundation", suit: getSolitaireCardSuit(moved.card) };
    }
  }
}

export function listSolitaireMoveTravels(
  move: SolitaireMove,
  before: SolitaireBoardSnapshot,
  after: SolitaireBoardSnapshot,
): SolitaireCardTravel[] {
  switch (move.kind) {
    case "draw": {
      const card = before.state.stock[0];
      return card === undefined
        ? []
        : [
            {
              key: getSolitaireCardMotionKey(card),
              from: getSolitairePileTopPosition(before.geometry, before.state, {
                pile: "stock",
              }),
              to: getSolitairePileTopPosition(after.geometry, after.state, {
                pile: "waste",
              }),
            },
          ];
    }
    case "recycle":
      return [
        {
          key: "stock",
          from: getSolitairePileTopPosition(before.geometry, before.state, {
            pile: "waste",
          }),
          to: getSolitairePileTopPosition(after.geometry, after.state, {
            pile: "stock",
          }),
        },
      ];
    case "transfer": {
      const { destination, cardCount } = move;
      const moved = listSourceCards(before, move.source, cardCount);
      return moved.map(({ card, position }, index) => {
        const to =
          destination.pile === "column"
            ? getSolitaireColumnCardPosition(
                after.geometry,
                destination.columnIndex,
                (after.state.columns[destination.columnIndex]?.length ?? 0) -
                  cardCount +
                  index,
              )
            : getSolitairePileTopPosition(after.geometry, after.state, {
                pile: "foundation",
                suit: getSolitaireCardSuit(card),
              });
        return { key: getSolitaireCardMotionKey(card), from: position, to };
      });
    }
  }
}

/** 列の長さが変わって札をずらす幅が変わり、同じ列の中で上下に詰まるか広がる札。 */
export function listSolitaireColumnShifts(
  before: SolitaireBoardSnapshot,
  after: SolitaireBoardSnapshot,
): SolitaireCardTravel[] {
  return after.state.columns.flatMap((column, columnIndex) =>
    column.flatMap((card, cardIndex) => {
      if (before.state.columns[columnIndex]?.[cardIndex] !== card) {
        return [];
      }
      const [from, to] = [before.geometry, after.geometry].map((geometry) =>
        getSolitaireColumnCardPosition(geometry, columnIndex, cardIndex),
      ) as [SolitaireCardPosition, SolitaireCardPosition];
      return from.top === to.top
        ? []
        : [{ key: getSolitaireCardMotionKey(card), from, to }];
    }),
  );
}

export type SolitaireBump = {
  keys: readonly SolitaireCardMotionKey[];
  /** 選んだ並びのすぐ奥にあり、並びが離れると全体が見える札。 */
  uncoveredKey: SolitaireCardMotionKey | null;
  dx: number;
  dy: number;
};

const bumpTravelRatio = 0.35;
const bumpMinimumTravelPx = 12;
const bumpMaximumTravelCardHeightRatio = 0.5;

export function getSolitaireBump(
  snapshot: SolitaireBoardSnapshot,
  source: SolitaireSource,
  target: SolitairePile,
): SolitaireBump | null {
  const { state, geometry } = snapshot;
  const column =
    source.pile === "column" ? (state.columns[source.columnIndex] ?? []) : [];
  const cardCount =
    source.pile === "column"
      ? column.length - findSolitaireRunStart(column)
      : 1;
  const cards = listSourceCards(snapshot, source, cardCount);
  const [first] = cards;
  if (first === undefined) {
    return null;
  }
  const targetPosition = getSolitairePileTopPosition(geometry, state, target);
  const x = targetPosition.left - first.position.left;
  const y = targetPosition.top - first.position.top;
  const distance = Math.hypot(x, y);
  if (distance === 0) {
    return null;
  }
  const travel = Math.min(
    Math.max(distance * bumpTravelRatio, bumpMinimumTravelPx),
    geometry.cardHeight * bumpMaximumTravelCardHeightRatio,
    distance,
  );
  const uncoveredCard = column[column.length - cardCount - 1];
  return {
    keys: cards.map(({ card }) => getSolitaireCardMotionKey(card)),
    uncoveredKey:
      uncoveredCard === undefined
        ? null
        : getSolitaireCardMotionKey(uncoveredCard),
    dx: (x / distance) * travel,
    dy: (y / distance) * travel,
  };
}
