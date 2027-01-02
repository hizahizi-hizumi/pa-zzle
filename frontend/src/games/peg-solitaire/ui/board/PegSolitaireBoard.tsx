import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { PEG_SOLITAIRE_DISPLAY_NAME } from "@/games/peg-solitaire/display-name";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type {
  PegSolitaireBoard as PegSolitaireBoardShape,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { getHoleCenter } from "@/games/peg-solitaire/ui/board/board-geometry";
import { findHoleByArrowKey } from "@/games/peg-solitaire/ui/board/keyboard-input";
import { PegSolitaireHole } from "@/games/peg-solitaire/ui/board/PegSolitaireBoard/PegSolitaireHole";
import {
  playJump,
  playRejection,
  playRemoval,
  playSettle,
} from "@/games/peg-solitaire/ui/board/peg-motion";
import {
  type CarriedPeg,
  useBoardPointer,
} from "@/games/peg-solitaire/ui/board/use-board-pointer";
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
  /** チュートリアルの覆いを盤に掛けるか。覆いから抜く穴は `holeOverlays` で渡す。 */
  spotlighting?: boolean;
  onOperate: (action: PegSolitaireAction) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function PegSolitaireBoard({
  board,
  pegs,
  selectedHoleIndex,
  operation = null,
  interactionDisabled,
  embedded = false,
  holeOverlays,
  spotlighting = false,
  onOperate,
}: PegSolitaireBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const holeElementsRef = useRef(new Map<number, HTMLButtonElement>());
  const releasedPegRef = useRef<CarriedPeg | null>(null);
  // 動きを流し終えた操作。読み込み直した直後に復元した操作と、操作の無い描き直しでは流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const [focusableHoleIndex, setFocusableHoleIndex] = useState(() =>
    Math.floor(board.holes.length / 2),
  );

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
    disabled: interactionDisabled,
    onOperate: operate,
    onRelease(released) {
      releasedPegRef.current = released;
    },
  });

  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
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
        const { from, over, to } = operation.jump;
        const peg = findPart(to, "[data-peg]");
        const losingPeg = findPart(over, "[data-losing-peg]");
        const offsetPx = getOffsetPx(from, to);
        const dragged = released?.holeIndex === from;
        if (peg && dragged) {
          playSettle(peg, {
            x: offsetPx.x + released.offsetPx.x,
            y: offsetPx.y + released.offsetPx.y,
          });
        } else if (peg) {
          playJump(peg, offsetPx);
        }
        if (losingPeg) {
          playRemoval(losingPeg, dragged);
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
  }, [board, operation]);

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

  function handleHoleClick(
    holeIndex: number,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    if (!isClickAfterPointer(event)) {
      operate({ type: "press", holeIndex });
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

  const jump = operation?.type === "jumped" ? operation.jump : null;

  return (
    <div
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      role="group"
      aria-label={`${PEG_SOLITAIRE_DISPLAY_NAME}盤面`}
      className={cn(
        "flex size-full select-none items-center justify-center [-webkit-touch-callout:none] [container-type:size]",
        !embedded && "touch-none",
      )}
      onKeyDown={handleKeyDown}
      {...handlers}
    >
      <div
        ref={boardRef}
        className="relative shrink-0"
        style={{
          width: `min(100cqw, 100cqh * ${board.columnCount / board.rowCount})`,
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
            selected={holeIndex === selectedHoleIndex}
            carriedOffsetPx={
              carried?.holeIndex === holeIndex ? carried.offsetPx : null
            }
            losingPeg={jump?.over === holeIndex && !pegs[holeIndex]}
            raised={jump?.to === holeIndex}
            disabled={interactionDisabled}
            focusable={holeIndex === focusableHoleIndex}
            overlay={holeOverlays?.get(holeIndex)}
            onClick={handleHoleClick}
            onFocus={setFocusableHoleIndex}
            onElementChange={handleHoleElementChange}
          />
        ))}
      </div>
    </div>
  );
}
