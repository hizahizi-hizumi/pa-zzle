import { type RefObject, useEffect, useEffectEvent, useState } from "react";

import type {
  PackingPuzzleBoard,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzlePieceShape } from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  type BoardPoint,
  getCellPoint,
  getPiecePlacement,
  listTrayOrder,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import type { CarriedPiece } from "@/games/packing-puzzle/ui/board/carried-piece";

export const PIECE_INDEX_ATTRIBUTE = "data-piece-index";

/** 持ち上げたピースを、入るマスの影と見分けられるだけ左上へ浮かせる（枠の1マスを 1 とした長さ）。 */
const HELD_PIECE_FLOAT_CELLS = { x: 0.08, y: 0.18 } as const;

const directionByKey: Readonly<Record<string, PackingPuzzleCell>> = {
  ArrowUp: { row: -1, column: 0 },
  ArrowDown: { row: 1, column: 0 },
  ArrowLeft: { row: 0, column: -1 },
  ArrowRight: { row: 0, column: 1 },
};

type HeldPiece = { pieceIndex: number; position: PackingPuzzleCell };

type PackingPuzzleKeyboardOptions = {
  areaRef: RefObject<HTMLElement | null>;
  board: PackingPuzzleBoard;
  puzzleState: PackingPuzzleState;
  layout: BoardLayout;
  interactionDisabled: boolean;
  /** 盤面にフォーカスが無くても、画面のどこにもフォーカスが無ければキーを受けるか。 */
  acceptsPageKeys: boolean;
  canPlace: (pieceIndex: number, cell: PackingPuzzleCell) => boolean;
  onTapPiece: (pieceIndex: number) => void;
  onDropPiece: (pieceIndex: number, position: PackingPuzzleCell) => void;
  onCancelPointer: () => void;
  /** ピースを持ち上げたときに `true`、放したときに `false` を知らせる。 */
  onHoldingChange: (holding: boolean) => void;
};

/**
 * `direction` の向きにあるピースのうち、いちばん近いもの。横へのずれは、前へ進む距離の2倍に数える。
 * 同じ近さなら `trayOrder` で先のものを選ぶ。
 */
function findNeighborPiece(
  centers: readonly BoardPoint[],
  trayOrder: readonly number[],
  fromIndex: number,
  { row, column }: PackingPuzzleCell,
): number | null {
  const from = centers[fromIndex]!;
  const neighbors = trayOrder
    .map((pieceIndex) => {
      const { x, y } = centers[pieceIndex]!;
      const forward = (x - from.x) * column + (y - from.y) * row;
      const sideways = Math.abs((x - from.x) * row + (y - from.y) * column);
      return { pieceIndex, forward, cost: forward + sideways * 2 };
    })
    .filter(({ forward }) => forward > 1)
    .toSorted((first, second) => first.cost - second.cost);
  return neighbors[0]?.pieceIndex ?? null;
}

/**
 * 矢印で選ぶ・動かす、Enter か Space で持ち上げる・置く、R で回す、Esc でやめる、Backspace か Delete で手元に戻す。
 * 選んでいるピースは、フォーカスのあるピースとする。
 */
export function usePackingPuzzleKeyboard({
  areaRef,
  board,
  puzzleState,
  layout,
  interactionDisabled,
  acceptsPageKeys,
  canPlace,
  onTapPiece,
  onDropPiece,
  onCancelPointer,
  onHoldingChange,
}: PackingPuzzleKeyboardOptions): {
  heldPiece: CarriedPiece | null;
  releaseHeldPiece: () => void;
} {
  const [held, setHeld] = useState<HeldPiece | null>(null);

  function releaseHeldPiece() {
    setHeld(null);
    onHoldingChange(false);
  }

  function keepInFrame(
    { row, column }: PackingPuzzleCell,
    rowSpan: number,
    columnSpan: number,
  ): PackingPuzzleCell {
    const { rowCount, columnCount } = board.frame;
    return {
      row: Math.min(rowCount - rowSpan, Math.max(0, row)),
      column: Math.min(columnCount - columnSpan, Math.max(0, column)),
    };
  }

  function getFocusedPieceIndex(): number | null {
    const focused = document.activeElement;
    const index =
      focused !== null && areaRef.current?.contains(focused)
        ? focused.getAttribute(PIECE_INDEX_ATTRIBUTE)
        : null;
    return index === null ? null : Number(index);
  }

  function focusPiece(pieceIndex: number | null) {
    areaRef.current
      ?.querySelector<HTMLElement>(`[${PIECE_INDEX_ATTRIBUTE}="${pieceIndex}"]`)
      ?.focus();
  }

  function moveFocus(direction: PackingPuzzleCell) {
    const trayOrder = listTrayOrder(board.pieces);
    const focusedIndex = getFocusedPieceIndex();
    if (focusedIndex === null) {
      focusPiece(
        trayOrder.find((index) => puzzleState[index]?.position === null) ??
          trayOrder[0] ??
          null,
      );
      return;
    }
    const centers = puzzleState.map(({ position }, pieceIndex) => {
      const shape = getPackingPuzzlePieceShape(board, puzzleState, pieceIndex);
      const { x, y, cellPx } = getPiecePlacement(
        layout,
        shape,
        pieceIndex,
        position,
      )!;
      return {
        x: x + (shape.columnCount * cellPx) / 2,
        y: y + (shape.rowCount * cellPx) / 2,
      };
    });
    focusPiece(findNeighborPiece(centers, trayOrder, focusedIndex, direction));
  }

  function pickUp(pieceIndex: number) {
    const { rowCount, columnCount } = getPackingPuzzlePieceShape(
      board,
      puzzleState,
      pieceIndex,
    );
    const { frame } = board;
    onHoldingChange(true);
    setHeld({
      pieceIndex,
      position: puzzleState[pieceIndex]?.position ?? {
        row: Math.floor((frame.rowCount - rowCount) / 2),
        column: Math.floor((frame.columnCount - columnCount) / 2),
      },
    });
  }

  function turnHeldPiece({ pieceIndex, position }: HeldPiece) {
    const { rowCount, columnCount } = getPackingPuzzlePieceShape(
      board,
      puzzleState,
      pieceIndex,
    );
    // 回せるのは手元のピースだけなので、枠から持ち上げたピースは手元へ戻してから回す。
    if (puzzleState[pieceIndex]?.position !== null) {
      onTapPiece(pieceIndex);
    }
    onTapPiece(pieceIndex);
    setHeld({
      pieceIndex,
      position: keepInFrame(position, columnCount, rowCount),
    });
  }

  function handleKey(event: KeyboardEvent): boolean {
    const direction = directionByKey[event.key];
    if (direction !== undefined) {
      if (held === null) {
        moveFocus(direction);
        return true;
      }
      const { rowCount, columnCount } = getPackingPuzzlePieceShape(
        board,
        puzzleState,
        held.pieceIndex,
      );
      setHeld({
        ...held,
        position: keepInFrame(
          {
            row: held.position.row + direction.row,
            column: held.position.column + direction.column,
          },
          rowCount,
          columnCount,
        ),
      });
      return true;
    }
    if (event.repeat) {
      // 押し続けた Enter と Space が、フォーカスのあるピースの click になると、ピースが戻るか回る。
      return event.key === "Enter" || event.key === " ";
    }

    const pieceIndex = held?.pieceIndex ?? getFocusedPieceIndex();
    switch (event.key) {
      case "Escape":
        onCancelPointer();
        if (held === null) {
          return false;
        }
        releaseHeldPiece();
        return true;
      case "Enter":
      case " ":
        if (held !== null) {
          releaseHeldPiece();
          onDropPiece(held.pieceIndex, held.position);
          return true;
        }
        if (pieceIndex === null) {
          return false;
        }
        pickUp(pieceIndex);
        return true;
      case "r":
      case "R":
        if (held !== null) {
          turnHeldPiece(held);
        } else if (
          pieceIndex !== null &&
          puzzleState[pieceIndex]?.position === null
        ) {
          onTapPiece(pieceIndex);
        }
        return true;
      case "Backspace":
      case "Delete":
        if (held !== null) {
          releaseHeldPiece();
        }
        if (pieceIndex !== null && puzzleState[pieceIndex]?.position) {
          onTapPiece(pieceIndex);
        }
        return true;
      default:
        return false;
    }
  }

  // Safari ではクリックでボタンにフォーカスが移らないため、body にフォーカスがあるときもキーを受ける。
  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    const { target } = event;
    const targetsBoard =
      (acceptsPageKeys && target === document.body) ||
      (target instanceof Node && areaRef.current?.contains(target));
    if (
      interactionDisabled ||
      !targetsBoard ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    if (handleKey(event)) {
      event.preventDefault();
    }
  });

  const release = useEffectEvent(function release() {
    if (held !== null) {
      releaseHeldPiece();
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", release, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", release, true);
    };
  }, []);

  if (held === null || interactionDisabled) {
    return { heldPiece: null, releaseHeldPiece };
  }
  const { x, y } = getCellPoint(layout, held.position);
  return {
    heldPiece: {
      pieceIndex: held.pieceIndex,
      point: {
        x: x - HELD_PIECE_FLOAT_CELLS.x * layout.frame.cellPx,
        y: y - HELD_PIECE_FLOAT_CELLS.y * layout.frame.cellPx,
      },
      landing: canPlace(held.pieceIndex, held.position) ? held.position : null,
    },
    releaseHeldPiece,
  };
}
