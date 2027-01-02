import { type RefObject, useEffect, useEffectEvent, useState } from "react";

import type { TangramState } from "@/games/tangram/puzzle/board";
import type {
  DecimalPoint,
  TangramPoint,
} from "@/games/tangram/puzzle/geometry";
import { TANGRAM_SMALL_LEG } from "@/games/tangram/puzzle/pieces";
import {
  type BoardLayout,
  type BoardPoint,
  flippablePieceIndex,
  getPieceCenter,
  toBoardPoint,
  toSilhouettePoint,
} from "@/games/tangram/ui/board/board-geometry";
import type { CarriedPiece } from "@/games/tangram/ui/board/carried-piece";

export const PIECE_INDEX_ATTRIBUTE = "data-piece-index";

const MOVE_STEP = TANGRAM_SMALL_LEG / 2;

/** 持ち上げたピースを、置く所の形と見分けられるだけ左上へ浮かせる。 */
const HELD_PIECE_FLOAT_PX = { x: 3, y: 7 } as const;

const directionByKey: Readonly<Record<string, BoardPoint>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

type HeldPiece = { pieceIndex: number; center: DecimalPoint };

type TangramKeyboardOptions = {
  areaRef: RefObject<HTMLElement | null>;
  puzzleState: TangramState;
  layout: BoardLayout;
  interactionDisabled: boolean;
  /** 盤面にフォーカスが無くても、画面のどこにもフォーカスが無ければキーを受けるか。 */
  acceptsPageKeys: boolean;
  findLanding: (
    pieceIndex: number,
    center: DecimalPoint,
  ) => TangramPoint | null;
  onTapPiece: (pieceIndex: number) => void;
  onFlipPiece: (pieceIndex: number) => void;
  onDropPiece: (pieceIndex: number, center: DecimalPoint) => void;
  onCancelPointer: () => void;
  /** ピースを持ち上げたときに `true`、放したときに `false` を知らせる。 */
  onHoldingChange: (holding: boolean) => void;
};

/**
 * `direction` の向きにあるピースのうち、いちばん近いもの。横へのずれは、前へ進む距離の2倍に数える。
 * 同じ段に並ぶピースも中心の高さが少し違うので、前へ進むより横へずれるほうがずっと大きいものは選ばない。
 */
function findNeighborPiece(
  centers: readonly (BoardPoint | null)[],
  fromIndex: number,
  direction: BoardPoint,
): number | null {
  const from = centers[fromIndex];
  if (!from) {
    return null;
  }
  const neighbors = centers
    .flatMap((center, pieceIndex) => {
      if (center === null) {
        return [];
      }
      const [x, y] = [center.x - from.x, center.y - from.y];
      const forward = x * direction.x + y * direction.y;
      const sideways = Math.abs(x * direction.y + y * direction.x);
      return forward > 1 && sideways <= forward * 2
        ? [{ pieceIndex, cost: forward + sideways * 2 }]
        : [];
    })
    .toSorted((first, second) => first.cost - second.cost);
  return neighbors[0]?.pieceIndex ?? null;
}

/**
 * 矢印で選ぶ・動かす、Enter か Space で持ち上げる・置く、R で回す、F で平行四辺形を裏返す、Esc でやめる、Backspace か Delete で手元に戻す。
 * 選んでいるピースは、フォーカスのあるピースとする。
 */
export function useTangramKeyboard({
  areaRef,
  puzzleState,
  layout,
  interactionDisabled,
  acceptsPageKeys,
  findLanding,
  onTapPiece,
  onFlipPiece,
  onDropPiece,
  onCancelPointer,
  onHoldingChange,
}: TangramKeyboardOptions): {
  heldPiece: CarriedPiece | null;
  releaseHeldPiece: () => void;
} {
  const [held, setHeld] = useState<HeldPiece | null>(null);

  function releaseHeldPiece() {
    setHeld(null);
    onHoldingChange(false);
  }

  function getFocusedPieceIndex(): number | null {
    const focused = document.activeElement;
    const index =
      focused !== null && areaRef.current?.contains(focused)
        ? focused.getAttribute(PIECE_INDEX_ATTRIBUTE)
        : null;
    return index === null ? null : Number(index);
  }

  function focusPiece(pieceIndex: number) {
    areaRef.current
      ?.querySelector<HTMLElement>(`[${PIECE_INDEX_ATTRIBUTE}="${pieceIndex}"]`)
      ?.focus();
  }

  function moveFocus(direction: BoardPoint) {
    const focusedIndex = getFocusedPieceIndex();
    if (focusedIndex === null) {
      const firstInHand = puzzleState.findIndex(
        ({ position }) => position === null,
      );
      focusPiece(Math.max(0, firstInHand));
      return;
    }
    const neighbor = findNeighborPiece(
      puzzleState.map((_, pieceIndex) =>
        getPieceCenter(layout, puzzleState, pieceIndex),
      ),
      focusedIndex,
      direction,
    );
    if (neighbor !== null) {
      focusPiece(neighbor);
    }
  }

  function keepOverSilhouette({ x, y }: DecimalPoint): DecimalPoint {
    const { silhouette } = layout;
    const topLeft = toSilhouettePoint(layout, silhouette);
    const bottomRight = toSilhouettePoint(layout, {
      x: silhouette.x + silhouette.width,
      y: silhouette.y + silhouette.height,
    });
    return {
      x: Math.min(bottomRight.x, Math.max(topLeft.x, x)),
      y: Math.min(bottomRight.y, Math.max(topLeft.y, y)),
    };
  }

  function pickUp(pieceIndex: number) {
    const { silhouette } = layout;
    const placedCenter =
      puzzleState[pieceIndex]!.position === null
        ? null
        : getPieceCenter(layout, puzzleState, pieceIndex);
    onHoldingChange(true);
    setHeld({
      pieceIndex,
      center: toSilhouettePoint(
        layout,
        placedCenter ?? {
          x: silhouette.x + silhouette.width / 2,
          y: silhouette.y + silhouette.height / 2,
        },
      ),
    });
  }

  function turnPiece(pieceIndex: number) {
    // 回せるのは手元のピースだけなので、影から持ち上げたピースは手元へ戻してから回す。
    if (puzzleState[pieceIndex]!.position !== null) {
      onTapPiece(pieceIndex);
    }
    onTapPiece(pieceIndex);
  }

  function handleKey(event: KeyboardEvent): boolean {
    const direction = directionByKey[event.key];
    if (direction !== undefined) {
      if (held === null) {
        moveFocus(direction);
      } else {
        setHeld({
          ...held,
          center: keepOverSilhouette({
            x: held.center.x + direction.x * MOVE_STEP,
            y: held.center.y + direction.y * MOVE_STEP,
          }),
        });
      }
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
          onDropPiece(held.pieceIndex, held.center);
          return true;
        }
        if (pieceIndex === null) {
          return false;
        }
        pickUp(pieceIndex);
        return true;
      case "r":
      case "R":
        if (
          pieceIndex !== null &&
          (held !== null || puzzleState[pieceIndex]!.position === null)
        ) {
          turnPiece(pieceIndex);
        }
        return true;
      case "f":
      case "F":
        if (
          held === null
            ? puzzleState[flippablePieceIndex]!.position === null
            : held.pieceIndex === flippablePieceIndex
        ) {
          onFlipPiece(flippablePieceIndex);
        }
        return true;
      case "Backspace":
      case "Delete":
        if (held !== null) {
          releaseHeldPiece();
        }
        if (pieceIndex !== null && puzzleState[pieceIndex]!.position !== null) {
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
  const { x, y } = toBoardPoint(layout, held.center);
  return {
    heldPiece: {
      pieceIndex: held.pieceIndex,
      center: { x: x - HELD_PIECE_FLOAT_PX.x, y: y - HELD_PIECE_FLOAT_PX.y },
      landing: findLanding(held.pieceIndex, held.center),
    },
    releaseHeldPiece,
  };
}
