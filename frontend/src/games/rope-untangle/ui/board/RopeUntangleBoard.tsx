import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import { ROPE_UNTANGLE_DISPLAY_NAME } from "@/games/rope-untangle/display-name";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/board-play-state";
import {
  findRopeAtHole,
  listEmptyHoles,
  listRopeUntangleHoles,
  type RopeUntangleBoard as RopeUntangleBoardShape,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { getHoleName } from "@/games/rope-untangle/ui/board/hole-name";
import { findNextHole } from "@/games/rope-untangle/ui/board/keyboard-input";
import { findPointedHole } from "@/games/rope-untangle/ui/board/pointed-hole";
import { RopeUntangleFigure } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleFigure";
import { RopeUntangleHoleButton } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleHoleButton";
import {
  isTouchLockTarget,
  type RopeUntangleCarry,
  type RopeUntangleTouchScrollLock,
  touchLockAttributes,
  useBoardInput,
} from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-board-input";
import { useClearRipple } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-clear-ripple";
import { useRopeMotions } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-rope-motions";
import { useShownBlock } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-shown-block";
import { cn } from "@/lib/utils";

type RopeUntangleBoardProps = {
  board: RopeUntangleBoardShape;
  ropes: RopeUntangleRopes;
  selectedHole: number | null;
  blockNotice: RopeUntangleBlockNotice | null;
  /** 動かせない端の知らせを、`blockNotice` が替わるまで残すか。 */
  blockNoticeHeld?: boolean;
  interactionDisabled: boolean;
  /** クリア演出を見せるか。 */
  clearing?: boolean;
  touchScrollLock?: RopeUntangleTouchScrollLock;
  /** キーは穴の番号。 */
  holeOverlays?: ReadonlyMap<number, ReactNode>;
  onPressHole: (hole: number) => void;
  /** 運んだ端を離した。どの穴からも離れた所で離したときは、`toHole` が `null`。 */
  onDropEnd: (fromHole: number, toHole: number | null) => void;
  onReleaseSelection: () => void;
  /** 端を運び始めたときにその穴を、運び終えたときに `null` を知らせる。 */
  onCarryChange?: (hole: number | null) => void;
  /** クリア演出を、遊ぶ人が飛ばした。 */
  onClearSkip?: () => void;
  onClearAnimationComplete?: () => void;
};

function doNothing(): void {}

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function RopeUntangleBoard({
  board,
  ropes,
  selectedHole,
  blockNotice,
  blockNoticeHeld = false,
  interactionDisabled,
  clearing = false,
  touchScrollLock = "board",
  holeOverlays,
  onPressHole,
  onDropEnd,
  onReleaseSelection,
  onCarryChange = doNothing,
  onClearSkip,
  onClearAnimationComplete = doNothing,
}: RopeUntangleBoardProps) {
  const { holeCount } = board;
  const boardRef = useRef<HTMLDivElement>(null);
  const holeButtonRefs = useRef(new Map<number, HTMLButtonElement>());
  const [focusableHole, setFocusableHole] = useState(0);
  const [focusedByMouse, setFocusedByMouse] = useState(false);

  function focusHole(hole: number): void {
    holeButtonRefs.current.get(hole)?.focus({ preventScroll: true });
  }

  function releaseSelection(): void {
    if (selectedHole !== null) {
      onReleaseSelection();
    }
  }

  const { carry, holdsBlockedEnd, handlers } = useBoardInput({
    board,
    ropes,
    interactionDisabled,
    touchScrollLock,
    onPressHole,
    // 押した穴から、キーで続けられるようにする。
    onMouseDownHole: (hole) => {
      setFocusedByMouse(true);
      focusHole(hole);
    },
    onPressGround: releaseSelection,
    onDropEnd,
    onCarryChange,
  });
  const shownBlock = useShownBlock(
    blockNotice,
    holdsBlockedEnd || blockNoticeHeld,
  );

  // 運んだ直後に押したボタンの click が届くよう、touchstart の既定の動作を止める。React は touchstart を passive で受けるので、直接受ける。
  useEffect(() => {
    const boardElement = boardRef.current;
    if (boardElement === null) {
      return;
    }
    function preventDefault(event: TouchEvent) {
      if (touchScrollLock === "board" || isTouchLockTarget(event.target)) {
        event.preventDefault();
      }
    }
    boardElement.addEventListener("touchstart", preventDefault, {
      passive: false,
    });
    return () => boardElement.removeEventListener("touchstart", preventDefault);
  }, [touchScrollLock]);

  // 盤の端は目に見えないので、盤の外を押したときも、盤の中の穴から離れた所を押したときと同じに扱う。
  const releasableOutside = selectedHole !== null && !interactionDisabled;
  const releaseFromOutside = useEffectEvent(releaseSelection);
  useEffect(() => {
    if (!releasableOutside) {
      return;
    }
    function handlePointerDown({ target }: PointerEvent) {
      if (!(target instanceof Node && boardRef.current?.contains(target))) {
        releaseFromOutside();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [releasableOutside]);

  const snappedHole = carry === null ? null : findSnappedHole(carry);
  const motions = useRopeMotions({
    board,
    ropes,
    heldEnd:
      carry === null
        ? null
        : {
            hole: carry.fromHole,
            point:
              snappedHole === null
                ? carry.point
                : getHolePoints(holeCount)[snappedHole]!,
          },
    blockNotice,
  });
  const { ripple, skip: skipClear } = useClearRipple(
    clearing,
    motions.lastMovedHoleRef,
    onClearAnimationComplete,
  );
  const grippedHole = carry?.fromHole ?? selectedHole;

  /** 運んでいる端が、今離すと入る穴。 */
  function findSnappedHole({ fromHole, point }: RopeUntangleCarry) {
    const hole = findPointedHole(holeCount, point);
    return hole !== null &&
      (hole === fromHole || listEmptyHoles(board, ropes).includes(hole))
      ? hole
      : null;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>): void {
    if (skipClear()) {
      onClearSkip?.();
    }
    handlers.onPointerDown(event);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    setFocusedByMouse(false);
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }
    // 押し続けた Enter は click を繰り返し起こし、同じ端を選んでは外す。
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") {
      releaseSelection();
      return;
    }
    const direction = findArrowKeyDirection(event.key);
    if (direction === null) {
      return;
    }
    event.preventDefault();
    const nextHole = findNextHole(holeCount, focusableHole, direction);
    setFocusableHole(nextHole);
    focusHole(nextHole);
  }

  const touchLockHoles =
    touchScrollLock === "ends" && !interactionDisabled
      ? listRopeUntangleHoles(board).filter(
          (hole) => findRopeAtHole(ropes, hole) !== null,
        )
      : [];

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${ROPE_UNTANGLE_DISPLAY_NAME}盤面`}
      data-focused-by-mouse={focusedByMouse || undefined}
      className={cn(
        "relative size-full select-none [-webkit-touch-callout:none]",
        touchScrollLock === "board" && "touch-none",
      )}
      {...handlers}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      <RopeUntangleFigure
        board={board}
        ropes={ropes}
        grippedHole={grippedHole}
        snappedHole={snappedHole}
        blockNotice={shownBlock}
        cuedHoles={[...(holeOverlays?.keys() ?? [])]}
        motions={motions}
        ripple={ripple}
      />
      {touchLockHoles.map((hole) => {
        const { x, y } = getHolePoints(holeCount)[hole]!;
        return (
          <span
            key={hole}
            {...touchLockAttributes}
            aria-hidden="true"
            className="absolute size-11 -translate-1/2 touch-none rounded-full"
            style={{
              left: `${(x / ROPE_UNTANGLE_BOARD_WIDTH) * 100}%`,
              top: `${(y / ROPE_UNTANGLE_BOARD_HEIGHT) * 100}%`,
            }}
          />
        );
      })}
      {listRopeUntangleHoles(board).map((hole) => (
        <RopeUntangleHoleButton
          key={hole}
          ref={(element) => {
            if (element === null) {
              return;
            }
            holeButtonRefs.current.set(hole, element);
            return () => {
              holeButtonRefs.current.delete(hole);
            };
          }}
          holeCount={holeCount}
          hole={hole}
          name={getHoleName(board, ropes, hole)}
          pinned={board.pinnedHoles.includes(hole)}
          selected={hole === selectedHole}
          disabled={interactionDisabled}
          focusable={hole === focusableHole}
          overlay={holeOverlays?.get(hole)}
          onPress={onPressHole}
          onFocus={setFocusableHole}
        />
      ))}
    </div>
  );
}
