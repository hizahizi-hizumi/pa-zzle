import {
  Fragment,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import { ROPE_UNTANGLE_DISPLAY_NAME } from "@/games/rope-untangle/display-name";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import {
  findRopeAtHole,
  listEmptyHoles,
  listRopeUntangleHoles,
  type RopeUntangleBoard as RopeUntangleBoardShape,
  type RopeUntangleRope,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  getHolePoints,
  getRopeControlPoint,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  listCoveringRopeIds,
  listUntangledRopeIds,
} from "@/games/rope-untangle/puzzle/rules";
import { getHoleName } from "@/games/rope-untangle/ui/board/hole-name";
import { findNextHole } from "@/games/rope-untangle/ui/board/keyboard-input";
import { findPointedHole } from "@/games/rope-untangle/ui/board/pointed-hole";
import { RopeUntangleGapMask } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleGapMask";
import { RopeUntangleHoleButton } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleHoleButton";
import {
  type RopeUntangleRopeEnd,
  RopeUntangleRopeShape,
} from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleRopeShape";
import { useBoardInput } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-board-input";
import { useShownBlock } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-shown-block";
import {
  type RopeUntangleRopeTone,
  ropeUntangleToneClassNames,
} from "@/games/rope-untangle/ui/board/rope-untangle-tone";

type RopeUntangleBoardProps = {
  board: RopeUntangleBoardShape;
  ropes: RopeUntangleRopes;
  selectedHole: number | null;
  blockNotice: RopeUntangleBlockNotice | null;
  interactionDisabled: boolean;
  /** キーは穴の番号。 */
  holeOverlays?: ReadonlyMap<number, ReactNode>;
  onPressHole: (hole: number) => void;
  /** 運んだ端を離した。選んでいる端の選びを外すときも、`toHole` を `null` にして呼ぶ。 */
  onDropEnd: (fromHole: number, toHole: number | null) => void;
};

// 長さはどれも盤の座標。
const EMPTY_HOLE_RADIUS = 9.5;
const TARGET_RING_RADIUS = 14;

const viewBox = `0 0 ${ROPE_UNTANGLE_BOARD_WIDTH} ${ROPE_UNTANGLE_BOARD_HEIGHT}`;

function createRopePath([from, to]: readonly [
  RopeUntangleRopeEnd,
  RopeUntangleRopeEnd,
]): string {
  const control = getRopeControlPoint(from.point, to.point);
  return `M${from.point.x} ${from.point.y}Q${control.x} ${control.y} ${to.point.x} ${to.point.y}`;
}

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function RopeUntangleBoard({
  board,
  ropes,
  selectedHole,
  blockNotice,
  interactionDisabled,
  holeOverlays,
  onPressHole,
  onDropEnd,
}: RopeUntangleBoardProps) {
  const { holeCount, pinnedHoles } = board;
  const boardRef = useRef<HTMLDivElement>(null);
  const holeButtonRefs = useRef(new Map<number, HTMLButtonElement>());
  const idPrefix = `rope-untangle-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const recessFilterId = `${idPrefix}-hole`;
  const [focusableHole, setFocusableHole] = useState(0);

  function releaseSelection(): void {
    if (selectedHole !== null) {
      onDropEnd(selectedHole, null);
    }
  }

  const { carry, holdsBlockedEnd, handlers } = useBoardInput({
    board,
    ropes,
    interactionDisabled,
    onPressHole,
    onPressGround: releaseSelection,
    onDropEnd,
  });
  const shownBlock = useShownBlock(blockNotice, holdsBlockedEnd);

  // 運んだ直後に押したボタンの click が届くよう、touchstart の既定の動作を止める。React は touchstart を passive で受けるので、直接受ける。
  useEffect(() => {
    const boardElement = boardRef.current;
    if (boardElement === null) {
      return;
    }
    function preventDefault(event: TouchEvent) {
      event.preventDefault();
    }
    boardElement.addEventListener("touchstart", preventDefault, {
      passive: false,
    });
    return () => boardElement.removeEventListener("touchstart", preventDefault);
  }, []);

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

  const holePoints = getHolePoints(holeCount);
  const emptyHoles = listEmptyHoles(board, ropes);
  const untangledRopeIds = listUntangledRopeIds(ropes);
  const blockingRopeIds =
    shownBlock?.block.reason === "covered"
      ? shownBlock.block.coveringRopeIds
      : [];
  const grippedHole = carry?.fromHole ?? selectedHole;
  const liftedRope =
    grippedHole === null ? null : findRopeAtHole(ropes, grippedHole);

  /** 運んでいる端を描く所。離すと入る穴があれば、そこへ吸い付かせる。 */
  function locateCarriedEnd(
    fromHole: number,
    point: RopeUntanglePoint,
  ): RopeUntanglePoint {
    const hole = findPointedHole(holeCount, point);
    return hole !== null && (hole === fromHole || emptyHoles.includes(hole))
      ? holePoints[hole]!
      : point;
  }

  function createEnd(hole: number): RopeUntangleRopeEnd {
    return {
      hole,
      point:
        carry?.fromHole === hole
          ? locateCarriedEnd(hole, carry.point)
          : holePoints[hole]!,
      pinned: pinnedHoles.includes(hole),
      selected: hole === grippedHole,
      blocking:
        shownBlock?.block.reason === "pinned" && shownBlock.hole === hole,
    };
  }

  function getTone(id: number): RopeUntangleRopeTone {
    if (blockingRopeIds.includes(id)) {
      return "blocking";
    }
    return untangledRopeIds.includes(id) ? "untangled" : "tangled";
  }

  function getEnds({ holes }: RopeUntangleRope) {
    return [createEnd(holes[0]), createEnd(holes[1])] as const;
  }

  /** そのロープの上を通るロープ。持ち上げたロープは、差すといちばん上に乗るので、どのロープよりも上とみなす。 */
  function listUpperRopes(rope: RopeUntangleRope): RopeUntangleRope[] {
    if (rope === liftedRope) {
      return [];
    }
    const coveringRopeIds = listCoveringRopeIds(ropes, rope);
    return ropes.filter(
      (upper) => upper === liftedRope || coveringRopeIds.includes(upper.id),
    );
  }

  function renderRope(rope: RopeUntangleRope) {
    const ends = getEnds(rope);
    const upperPaths = listUpperRopes(rope).map((upper) =>
      createRopePath(getEnds(upper)),
    );
    const gapMaskId = `${idPrefix}-gap-${rope.id}`;
    return (
      <Fragment key={rope.id}>
        {upperPaths.length > 0 && (
          <RopeUntangleGapMask id={gapMaskId} upperPaths={upperPaths} />
        )}
        <RopeUntangleRopeShape
          path={createRopePath(ends)}
          gapMaskId={upperPaths.length > 0 ? gapMaskId : null}
          ends={ends}
          tone={getTone(rope.id)}
          lifted={rope === liftedRope}
        />
      </Fragment>
    );
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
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
    holeButtonRefs.current.get(nextHole)?.focus();
  }

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${ROPE_UNTANGLE_DISPLAY_NAME}盤面`}
      className="relative size-full touch-none select-none [-webkit-touch-callout:none]"
      {...handlers}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="pointer-events-none absolute inset-0 [container-type:inline-size]">
        <svg
          viewBox={viewBox}
          aria-hidden="true"
          className="absolute inset-0 size-full overflow-visible"
        >
          <PlayRecessFilter
            id={recessFilterId}
            depth="shallow"
            unitsPerPixel={1}
          />
          {holePoints.map(({ x, y }, hole) => (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: 穴の番号は、盤の上の穴の識別になる
              key={hole}
              cx={x}
              cy={y}
              r={EMPTY_HOLE_RADIUS}
              filter={`url(#${recessFilterId})`}
              className="fill-play-recess"
            />
          ))}
          {liftedRope !== null &&
            emptyHoles.map((hole) => (
              <circle
                key={hole}
                data-target-hole={hole}
                cx={holePoints[hole]!.x}
                cy={holePoints[hole]!.y}
                r={TARGET_RING_RADIUS}
                className={ropeUntangleToneClassNames.targetRing}
              />
            ))}
          {ropes.filter(({ id }) => id !== liftedRope?.id).map(renderRope)}
        </svg>
        {liftedRope !== null && (
          // 持ち上げた影を画面の画素の長さで落とすため、HTML の要素で囲む。
          <div
            className="absolute inset-0"
            style={{ filter: PLAY_LIFTED_SHADOW }}
          >
            <svg
              viewBox={viewBox}
              aria-hidden="true"
              className="size-full overflow-visible"
            >
              {renderRope(liftedRope)}
            </svg>
          </div>
        )}
      </div>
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
