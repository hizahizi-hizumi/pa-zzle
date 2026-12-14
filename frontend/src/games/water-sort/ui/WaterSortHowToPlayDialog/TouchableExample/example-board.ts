import {
  listWaterSortPourRejections,
  listWaterSortSourceRejections,
  selectWaterSortBottle,
  type WaterSortBottleSelection,
  type WaterSortRejection,
} from "@/games/water-sort/puzzle/bottle-selection";
import {
  applyWaterSortMove,
  countWaterSortTopColorUnits,
  getWaterSortPourAmount,
} from "@/games/water-sort/puzzle/rules";
import type {
  WaterSortMove,
  WaterSortState,
} from "@/games/water-sort/puzzle/state";
import {
  exampleMove,
  type WaterSortHowToPlayExample,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";

type WaterSortExamplePour = {
  move: WaterSortMove;
  amount: number;
  topColorUnits: number;
};

type WaterSortExampleRejection = {
  bottleIndex: number;
  rejections: readonly WaterSortRejection[];
};

export type WaterSortExampleBoard = {
  bottles: WaterSortState;
  sourceBottleIndex: number | null;
  lastPour: WaterSortExamplePour | null;
  rejection: WaterSortExampleRejection | null;
};

type WaterSortExampleVerdict = {
  allowed: boolean;
  rejections: readonly WaterSortRejection[];
};

export function createWaterSortExampleBoard(
  example: WaterSortHowToPlayExample,
): WaterSortExampleBoard {
  return {
    bottles: example.bottles,
    sourceBottleIndex: example.selectedBottleIndex ?? null,
    lastPour: null,
    rejection: null,
  };
}

export function tapWaterSortExampleBottle(
  board: WaterSortExampleBoard,
  bottleIndex: number,
): { board: WaterSortExampleBoard; selection: WaterSortBottleSelection } {
  const { bottles, sourceBottleIndex } = board;
  const selection = selectWaterSortBottle(
    bottles,
    sourceBottleIndex,
    bottleIndex,
  );
  switch (selection.type) {
    case "source-selected":
    case "source-deselected":
      return {
        board: {
          ...board,
          sourceBottleIndex:
            selection.type === "source-selected" ? bottleIndex : null,
          rejection: null,
        },
        selection,
      };
    case "invalid":
      return {
        board: {
          ...board,
          rejection: {
            bottleIndex,
            rejections:
              sourceBottleIndex === null
                ? listWaterSortSourceRejections(bottles, bottleIndex)
                : listWaterSortPourRejections(bottles, {
                    sourceBottleIndex,
                    destinationBottleIndex: bottleIndex,
                  }),
          },
        },
        selection,
      };
    case "pour":
      return {
        board: {
          bottles: applyWaterSortMove(bottles, selection.move) ?? bottles,
          sourceBottleIndex: null,
          lastPour: {
            move: selection.move,
            amount: getWaterSortPourAmount(bottles, selection.move),
            topColorUnits: countWaterSortTopColorUnits(
              bottles[selection.move.sourceBottleIndex] ?? [],
            ),
          },
          rejection: null,
        },
        selection,
      };
  }
}

export function judgeWaterSortExampleDestinations({
  bottles,
  sourceBottleIndex,
}: WaterSortExampleBoard): (boolean | null)[] | null {
  if (sourceBottleIndex === null) {
    return null;
  }
  return bottles.map((_, bottleIndex) =>
    bottleIndex === sourceBottleIndex
      ? null
      : selectWaterSortBottle(bottles, sourceBottleIndex, bottleIndex).type ===
        "pour",
  );
}

export function listWaterSortExampleDestinationRejections({
  bottles,
  sourceBottleIndex,
}: WaterSortExampleBoard): (readonly WaterSortRejection[] | null)[] | null {
  if (sourceBottleIndex === null) {
    return null;
  }
  return bottles.map((_, bottleIndex) =>
    bottleIndex === sourceBottleIndex
      ? null
      : listWaterSortPourRejections(bottles, {
          sourceBottleIndex,
          destinationBottleIndex: bottleIndex,
        }),
  );
}

export function judgeWaterSortExampleSelection(
  board: WaterSortExampleBoard,
): WaterSortExampleVerdict {
  if (board.sourceBottleIndex !== null) {
    return { allowed: true, rejections: [] };
  }
  if (board.rejection !== null) {
    return { allowed: false, rejections: board.rejection.rejections };
  }
  if (board.lastPour !== null) {
    return { allowed: true, rejections: [] };
  }
  const rejections = listWaterSortSourceRejections(
    board.bottles,
    exampleMove.sourceBottleIndex,
  );
  return { allowed: rejections.length === 0, rejections };
}

/** 弾かれた後も手がかりを残すと、別の所を押せば通ると読み違えるため。 */
export function getWaterSortExampleHintBottleIndex(
  board: WaterSortExampleBoard,
  example: WaterSortHowToPlayExample,
): number | null {
  if (
    board.rejection !== null ||
    !isSameWaterSortState(board.bottles, example.bottles)
  ) {
    return null;
  }
  if (board.sourceBottleIndex === null) {
    return exampleMove.sourceBottleIndex;
  }
  return board.sourceBottleIndex === exampleMove.sourceBottleIndex
    ? exampleMove.destinationBottleIndex
    : null;
}

export function isSameWaterSortState(
  left: WaterSortState,
  right: WaterSortState,
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (bottle, bottleIndex) =>
        bottle.length === right[bottleIndex]?.length &&
        bottle.every((color, layer) => color === right[bottleIndex]?.[layer]),
    )
  );
}
