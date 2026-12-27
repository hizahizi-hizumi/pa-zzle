import { solitaireSuits } from "@/games/solitaire/puzzle/card";
import {
  isSameSolitairePile,
  type SolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import {
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";

const SOLITAIRE_BOARD_SIDE_PADDING_PX = 11;
/** 端数にすると、1倍の画面で札の縁の線が隣とくっつく所と離れる所ができる。 */
export const SOLITAIRE_SLOT_GAP_PX = 3;
/** 長い列や山札の一覧と、盤面の下の操作の間に空ける、`--spacing-play-groups` と同じ間隔。 */
export const SOLITAIRE_GROUP_GAP_PX = 12;
const SOLITAIRE_ROW_GAP_PX = 16;
/** 札の大きさが高さで決まる画面では、札を大きく保つため、段の間をここまで詰める。 */
const SOLITAIRE_TIGHT_ROW_GAP_PX = 6;
export const SOLITAIRE_CARD_ASPECT_RATIO = 66 / 47;
export const SOLITAIRE_CARD_OFFSET_RATIO = 34 / 66;
export const SOLITAIRE_TIGHT_CARD_OFFSET_RATIO = 0.3;
const cardCountFittingWithTightOffset = 13;

export type SolitaireTopRowPile = Exclude<SolitairePile, { pile: "column" }>;

export type SolitaireBoardLayout = {
  topRow: readonly (SolitaireTopRowPile | null)[];
  columns: readonly number[];
};

export const solitaireFullLayout: SolitaireBoardLayout = {
  topRow: [
    null,
    { pile: "stock" },
    { pile: "waste" },
    ...solitaireSuits.map((suit) => ({ pile: "foundation", suit }) as const),
  ],
  columns: Array.from({ length: SOLITAIRE_COLUMN_COUNT }, (_, index) => index),
};

export type SolitaireBoardGeometry = {
  layout: SolitaireBoardLayout;
  cardWidth: number;
  cardHeight: number;
  contentWidth: number;
  columnTop: number;
  columnHeight: number;
  columnOffsets: readonly number[];
};

function getSlotCount({ topRow, columns }: SolitaireBoardLayout): number {
  return Math.max(topRow.length, columns.length);
}

function getContentWidth(layout: SolitaireBoardLayout, cardWidth: number) {
  const slotCount = getSlotCount(layout);
  return cardWidth * slotCount + SOLITAIRE_SLOT_GAP_PX * (slotCount - 1);
}

export function getSolitaireBoardGeometry({
  width,
  height,
  columnLengths,
  reservedBottomHeight = 0,
}: {
  width: number;
  height: number;
  columnLengths: readonly number[];
  reservedBottomHeight?: number;
}): SolitaireBoardGeometry {
  const layout = solitaireFullLayout;
  const slotCount = getSlotCount(layout);
  const widthLimitedCardWidth =
    (width -
      SOLITAIRE_BOARD_SIDE_PADDING_PX * 2 -
      SOLITAIRE_SLOT_GAP_PX * (slotCount - 1)) /
    slotCount;
  const contentHeightInCards =
    2 +
    (cardCountFittingWithTightOffset - 1) * SOLITAIRE_TIGHT_CARD_OFFSET_RATIO;
  const heightLimitedCardHeight =
    (height - SOLITAIRE_TIGHT_ROW_GAP_PX) / contentHeightInCards;
  const cardWidth = Math.max(
    0,
    Math.floor(
      Math.min(
        widthLimitedCardWidth,
        heightLimitedCardHeight / SOLITAIRE_CARD_ASPECT_RATIO,
      ),
    ),
  );
  const cardHeight = cardWidth * SOLITAIRE_CARD_ASPECT_RATIO;
  const rowGap = Math.max(
    SOLITAIRE_TIGHT_ROW_GAP_PX,
    Math.min(SOLITAIRE_ROW_GAP_PX, height - cardHeight * contentHeightInCards),
  );
  const columnTop = cardHeight + rowGap;
  const columnHeight = Math.max(0, height - columnTop - reservedBottomHeight);
  const naturalOffset = cardHeight * SOLITAIRE_CARD_OFFSET_RATIO;
  return {
    layout,
    cardWidth,
    cardHeight,
    contentWidth: getContentWidth(layout, cardWidth),
    columnTop,
    columnHeight,
    columnOffsets: columnLengths.map((length) =>
      length <= 1
        ? naturalOffset
        : Math.max(
            0,
            Math.min(naturalOffset, (columnHeight - cardHeight) / (length - 1)),
          ),
    ),
  };
}

export function getSolitaireFixedBoardGeometry({
  layout,
  cardWidth,
  columnCardCapacity,
  cardOffsetRatio = SOLITAIRE_CARD_OFFSET_RATIO,
}: {
  layout: SolitaireBoardLayout;
  cardWidth: number;
  columnCardCapacity: number;
  cardOffsetRatio?: number;
}): SolitaireBoardGeometry {
  const cardHeight = cardWidth * SOLITAIRE_CARD_ASPECT_RATIO;
  const offset = cardHeight * cardOffsetRatio;
  return {
    layout,
    cardWidth,
    cardHeight,
    contentWidth: getContentWidth(layout, cardWidth),
    columnTop: layout.topRow.length > 0 ? cardHeight + SOLITAIRE_ROW_GAP_PX : 0,
    columnHeight:
      layout.columns.length > 0
        ? cardHeight + Math.max(0, columnCardCapacity - 1) * offset
        : 0,
    columnOffsets: Array.from({ length: SOLITAIRE_COLUMN_COUNT }, () => offset),
  };
}

export function getSolitaireBoardContentHeight(
  geometry: SolitaireBoardGeometry,
): number {
  return geometry.layout.columns.length > 0
    ? geometry.columnTop + geometry.columnHeight
    : geometry.cardHeight;
}

export function getSolitaireSlotLeft(
  geometry: SolitaireBoardGeometry,
  slotIndex: number,
): number {
  return slotIndex * (geometry.cardWidth + SOLITAIRE_SLOT_GAP_PX);
}

export function getSolitairePileSlotIndex(
  geometry: SolitaireBoardGeometry,
  pile: SolitairePile,
): number {
  const { layout } = geometry;
  return pile.pile === "column"
    ? layout.columns.indexOf(pile.columnIndex)
    : layout.topRow.findIndex(
        (topRowPile) =>
          topRowPile !== null && isSameSolitairePile(topRowPile, pile),
      );
}

export type SolitaireCardPosition = { left: number; top: number };

export function getSolitaireColumnCardPosition(
  geometry: SolitaireBoardGeometry,
  columnIndex: number,
  cardIndex: number,
): SolitaireCardPosition {
  return {
    left: getSolitaireSlotLeft(
      geometry,
      getSolitairePileSlotIndex(geometry, { pile: "column", columnIndex }),
    ),
    top:
      geometry.columnTop +
      cardIndex * (geometry.columnOffsets[columnIndex] ?? 0),
  };
}

export function getSolitairePileTopPosition(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  pile: SolitairePile,
): SolitaireCardPosition {
  if (pile.pile === "column") {
    const length = state.columns[pile.columnIndex]?.length ?? 0;
    return getSolitaireColumnCardPosition(
      geometry,
      pile.columnIndex,
      Math.max(0, length - 1),
    );
  }
  return {
    left: getSolitaireSlotLeft(
      geometry,
      getSolitairePileSlotIndex(geometry, pile),
    ),
    top: 0,
  };
}
