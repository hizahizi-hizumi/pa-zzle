import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { PEG_SOLITAIRE_DISPLAY_NAME } from "@/games/peg-solitaire/display-name";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type {
  PegSolitaireBoard as PegSolitaireBoardShape,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { isPegSolitaireStuck } from "@/games/peg-solitaire/puzzle/rules";
import { getHoleCenter } from "@/games/peg-solitaire/ui/board/board-geometry";
import { findHoleByArrowKey } from "@/games/peg-solitaire/ui/board/keyboard-input";
import { PegSolitaireHole } from "@/games/peg-solitaire/ui/board/PegSolitaireBoard/PegSolitaireHole";
import {
  playJump,
  playRejection,
  playRemoval,
  playSettle,
  playStuck,
} from "@/games/peg-solitaire/ui/board/peg-motion";
import {
  type CarriedPeg,
  useBoardPointer,
} from "@/games/peg-solitaire/ui/board/use-board-pointer";
import { useRejectionFlash } from "@/games/peg-solitaire/ui/board/use-rejection-flash";
import { cn } from "@/lib/utils";

type PegSolitaireBoardProps = {
  board: PegSolitaireBoardShape;
  pegs: PegSolitairePegs;
  selectedHoleIndex: number | null;
  operation?: PegSolitaireOperation | null;
  interactionDisabled: boolean;
  /** 送る画面の中に並べて使う。指の送りはペグの上でだけ止める。 */
  embedded?: boolean;
  /** キーは穴の番号。 */
  holeOverlays?: ReadonlyMap<number, ReactNode>;
  onOperate: (action: PegSolitaireAction) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

/** 直前の操作で動くペグの、今の穴。 */
function findMovingPegHole(
  operation: PegSolitaireOperation | null,
): number | null {
  switch (operation?.type) {
    case "jumped":
      return operation.jump.to;
    case "returned":
      return operation.holeIndex;
    case "rejected":
      return operation.from;
    default:
      return null;
  }
}

export function PegSolitaireBoard({
  board,
  pegs,
  selectedHoleIndex,
  operation = null,
  interactionDisabled,
  embedded = false,
  holeOverlays,
  onOperate,
}: PegSolitaireBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const holeElementsRef = useRef(new Map<number, HTMLButtonElement>());
  const releasedPegRef = useRef<CarriedPeg | null>(null);
  // 動きを流し終えた操作。描き始めた時点で渡されていた操作では流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const [focusableHoleIndex, setFocusableHoleIndex] = useState(() =>
    Math.floor(board.holes.length / 2),
  );

  const stuck = useMemo(() => isPegSolitaireStuck(board, pegs), [board, pegs]);

  const flashingHoleIndex = useRejectionFlash(operation);

  function operate(action: PegSolitaireAction) {
    // 受けられなかった引く操作で離した所を、次に押して跳ばした動きに使わない。
    if (action.type === "press") {
      releasedPegRef.current = null;
    }
    onOperate(action);
  }

  const { carried, handlers, isClickAfterPointer } = useBoardPointer({
    boardRef,
    board,
    pegs,
    disabled: interactionDisabled || stuck,
    onOperate: operate,
    onRelease(released) {
      releasedPegRef.current = released;
    },
  });

  useLayoutEffect(() => {
    if (operation === null) {
      // 遊び方のゴールの再生は、操作の無い始めの盤へ戻して、同じ番号の操作をもう一度見せる。
      animatedOperationIdRef.current = null;
      return;
    }
    if (animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    const released = releasedPegRef.current;
    releasedPegRef.current = null;
    const intervalPx = (boardRef.current?.clientWidth ?? 0) / board.columnCount;

    function findPart(holeIndex: number, selector: string): Element | null {
      return (
        holeElementsRef.current.get(holeIndex)?.querySelector(selector) ?? null
      );
    }
    function getOffsetPx(from: number, to: number) {
      const start = getHoleCenter(board.holes[from]!);
      const end = getHoleCenter(board.holes[to]!);
      return {
        x: (start.x - end.x) * intervalPx,
        y: (start.y - end.y) * intervalPx,
      };
    }

    switch (operation.type) {
      case "jumped": {
        const {
          jump: { from, over, to },
          dragged,
        } = operation;
        const peg = findPart(to, "[data-peg]");
        const lostPeg = findPart(over, "[data-lost-peg]");
        const offsetPx = getOffsetPx(from, to);
        if (peg && released?.holeIndex === from) {
          playSettle(peg, {
            x: offsetPx.x + released.offsetPx.x,
            y: offsetPx.y + released.offsetPx.y,
          });
        } else if (peg) {
          playJump(peg, offsetPx);
        }
        if (lostPeg) {
          playRemoval(lostPeg, dragged);
        }
        if (stuck) {
          for (const stuckPeg of boardRef.current?.querySelectorAll(
            "[data-peg]",
          ) ?? []) {
            playStuck(stuckPeg);
          }
        }
        return;
      }
      case "returned": {
        const peg = findPart(operation.holeIndex, "[data-peg]");
        if (peg && released?.holeIndex === operation.holeIndex) {
          playSettle(peg, released.offsetPx);
        }
        return;
      }
      case "rejected": {
        const peg = findPart(operation.from, "[data-peg]");
        if (peg) {
          playRejection(peg);
        }
        return;
      }
    }
  }, [board, operation, stuck]);

  const handleHoleElementChange = useCallback(
    (holeIndex: number, element: HTMLButtonElement | null) => {
      if (element) {
        holeElementsRef.current.set(holeIndex, element);
      } else {
        holeElementsRef.current.delete(holeIndex);
      }
    },
    [],
  );

  function handleClick(event: ReactMouseEvent<HTMLElement>) {
    if (interactionDisabled || isClickAfterPointer(event)) {
      return;
    }
    for (const [holeIndex, element] of holeElementsRef.current) {
      if (element.contains(event.target as Node)) {
        operate({ type: "press", holeIndex });
        return;
      }
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }
    // 押し続けた Enter は click を繰り返し起こし、同じペグを選んではやめる。
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    const nextHoleIndex = findHoleByArrowKey(
      board,
      focusableHoleIndex,
      event.key,
    );
    if (nextHoleIndex !== null) {
      event.preventDefault();
      holeElementsRef.current.get(nextHoleIndex)?.focus();
    }
  }

  const movingHoleIndex = findMovingPegHole(operation);

  return (
    <div
      role="group"
      aria-label={`${PEG_SOLITAIRE_DISPLAY_NAME}盤面`}
      className={cn(
        "flex size-full select-none items-center justify-center [-webkit-touch-callout:none] [container-type:size]",
        !embedded && "touch-none",
      )}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...handlers}
    >
      <div
        ref={boardRef}
        className="relative shrink-0"
        style={{
          // 穴の間隔を整数の px にする。端数があると、穴ごとに違う向きへ丸められて、丸の縦と横の長さがずれる。
          width: `round(down, min(100cqw, 100cqh * ${board.columnCount / board.rowCount}), ${board.columnCount}px)`,
          aspectRatio: `${board.columnCount} / ${board.rowCount}`,
        }}
      >
        {board.holes.map((position, holeIndex) => (
          <PegSolitaireHole
            key={`${position.row}:${position.column}`}
            board={board}
            holeIndex={holeIndex}
            position={position}
            filled={pegs[holeIndex] === true}
            stuck={stuck}
            // 別のペグを引いている間に、2つのペグを浮かせて見せない。
            selected={
              holeIndex === selectedHoleIndex &&
              (carried === null || carried.holeIndex === holeIndex)
            }
            refusing={holeIndex === flashingHoleIndex}
            carriedOffsetPx={
              carried?.holeIndex === holeIndex ? carried.offsetPx : null
            }
            raised={holeIndex === movingHoleIndex}
            disabled={interactionDisabled}
            focusable={holeIndex === focusableHoleIndex}
            overlay={holeOverlays?.get(holeIndex)}
            onFocus={setFocusableHoleIndex}
            onElementChange={handleHoleElementChange}
          />
        ))}
      </div>
    </div>
  );
}
