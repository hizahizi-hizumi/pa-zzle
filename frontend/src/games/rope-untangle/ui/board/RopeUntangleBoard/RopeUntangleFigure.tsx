import { Fragment, useId } from "react";

import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import {
  findRopeAtHole,
  listEmptyHoles,
  type RopeUntangleBoard,
  type RopeUntangleRope,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeCurve,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  doRopesCross,
  listUntangledRopeIds,
} from "@/games/rope-untangle/puzzle/rules";
import {
  getBounceScale,
  getBounceStartMs,
  rippleRope,
} from "@/games/rope-untangle/ui/board/clear/clear-ripple";
import { RopeUntangleGapMask } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleGapMask";
import {
  type RopeUntangleRopeEnd,
  RopeUntangleRopeShape,
} from "@/games/rope-untangle/ui/board/RopeUntangleBoard/RopeUntangleRopeShape";
import type { ClearRipple } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-clear-ripple";
import type { RopeMotions } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-rope-motions";
import {
  getRopeCurvePath,
  getRopeCurveSectionPath,
} from "@/games/rope-untangle/ui/board/rope-curve";
import {
  type RopeUntangleRopeTone,
  ropeUntangleToneClassNames,
} from "@/games/rope-untangle/ui/board/rope-untangle-tone";

type RopeUntangleFigureProps = {
  board: RopeUntangleBoard;
  ropes: RopeUntangleRopes;
  /** 選んでいるか運んでいる端の、元の穴。 */
  grippedHole: number | null;
  /** 運んでいる端が、今離すと入る穴。 */
  snappedHole: number | null;
  blockNotice: RopeUntangleBlockNotice | null;
  motions: RopeMotions;
  ripple: ClearRipple | null;
};

// 長さはどれも盤の座標。
const EMPTY_HOLE_DIAMETER = 19;
const TARGET_RING_RADIUS = 14;

type DrawnRope = {
  rope: RopeUntangleRope;
  ends: readonly [RopeUntangleRopeEnd, RopeUntangleRopeEnd];
  curve: RopeCurve;
  path: string;
  lightPaths: readonly string[];
  litPaths: readonly string[];
};

const viewBox = `0 0 ${ROPE_UNTANGLE_BOARD_WIDTH} ${ROPE_UNTANGLE_BOARD_HEIGHT}`;

/** 穴とロープの絵。 */
export function RopeUntangleFigure({
  board,
  ropes,
  grippedHole,
  snappedHole,
  blockNotice,
  motions: {
    getRopeCurve,
    getEndScale,
    listRopeLights,
    slidingRopeIds,
    coloredRopes,
  },
  ripple,
}: RopeUntangleFigureProps) {
  const { holeCount, pinnedHoles } = board;
  const idPrefix = `rope-untangle-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const holePoints = getHolePoints(holeCount);
  const blockingRopeIds =
    blockNotice?.block.reason === "covered"
      ? blockNotice.block.coveringRopeIds
      : [];
  const untangledRopeIds = listUntangledRopeIds(coloredRopes);
  const isCleared = untangledRopeIds.length === ropes.length;
  const grippedRope =
    grippedHole === null ? null : findRopeAtHole(ropes, grippedHole);

  function isLifted({ id }: RopeUntangleRope): boolean {
    return id === grippedRope?.id || slidingRopeIds.includes(id);
  }

  function getBounceMs(hole: number): number {
    return getBounceStartMs(holeCount, ripple?.originHole ?? 0, hole);
  }

  function drawRope(rope: RopeUntangleRope): DrawnRope {
    const curve = getRopeCurve(rope);
    const [first, second] = rope.holes;
    const rippled =
      ripple === null
        ? null
        : rippleRope(
            curve,
            [getBounceMs(first), getBounceMs(second)],
            ripple.elapsedMs,
          );
    function createEnd(
      hole: number,
      point: RopeUntanglePoint,
    ): RopeUntangleRopeEnd {
      return {
        hole,
        point,
        pinned: pinnedHoles.includes(hole),
        selected: hole === grippedHole,
        lifted:
          hole === grippedHole ||
          // 滑っている端は、まだ穴に入っていない。
          (slidingRopeIds.includes(rope.id) && point !== holePoints[hole]),
        scale:
          ripple === null
            ? getEndScale(rope.id)
            : getBounceScale(getBounceMs(hole), ripple.elapsedMs),
        blocking:
          blockNotice?.block.reason === "pinned" && blockNotice.hole === hole,
      };
    }
    const path = rippled?.path ?? getRopeCurvePath(curve);
    return {
      rope,
      ends: [createEnd(first, curve.from), createEnd(second, curve.to)],
      curve,
      path,
      lightPaths:
        rippled?.lightPaths ??
        listRopeLights(rope.id).map(([start, end]) =>
          getRopeCurveSectionPath(curve, start, end),
        ),
      litPaths:
        rippled?.passedPaths ?? (isCleared && ripple === null ? [path] : []),
    };
  }

  function getTone(id: number): RopeUntangleRopeTone {
    if (blockingRopeIds.includes(id)) {
      return "blocking";
    }
    return untangledRopeIds.includes(id) ? "untangled" : "tangled";
  }

  // 持ち上げたロープは、差すといちばん上に乗るので、先にいちばん上に描く。
  const drawnRopes = [
    ...ropes.filter((rope) => !isLifted(rope)),
    ...ropes.filter(isLifted),
  ].map(drawRope);

  function renderRope({
    rope,
    ends,
    curve,
    path,
    lightPaths,
    litPaths,
  }: DrawnRope) {
    const uppers = drawnRopes
      .slice(drawnRopes.findIndex((drawn) => drawn.rope === rope) + 1)
      .filter((upper) => isLifted(upper.rope) || doRopesCross(rope, upper.rope))
      .map((upper) => ({ id: upper.rope.id, curve: upper.curve }));
    const gapMaskId = `${idPrefix}-gap-${rope.id}`;
    return (
      <Fragment key={rope.id}>
        {uppers.length > 0 && (
          <RopeUntangleGapMask id={gapMaskId} lower={curve} uppers={uppers} />
        )}
        <RopeUntangleRopeShape
          path={path}
          lightPaths={lightPaths}
          litPaths={litPaths}
          gapMaskId={uppers.length > 0 ? gapMaskId : null}
          ends={ends}
          tone={getTone(rope.id)}
          lifted={isLifted(rope)}
        />
      </Fragment>
    );
  }

  // 吸い付いた穴では、端の丸が輪に重なって二重の線に見える。
  const targetHoles =
    grippedRope === null
      ? []
      : listEmptyHoles(board, ropes).filter((hole) => hole !== snappedHole);

  return (
    <div className="pointer-events-none absolute inset-0 [container-type:inline-size]">
      {/* へこみの影を、盤の大きさによらず画面の画素の長さで落とすため、HTML の要素で描く。 */}
      {holePoints.map(({ x, y }, hole) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: 穴の番号は、盤の上の穴の識別になる
          key={hole}
          className="absolute aspect-square -translate-1/2 rounded-full bg-play-recess shadow-recess"
          style={{
            left: `${(x / ROPE_UNTANGLE_BOARD_WIDTH) * 100}%`,
            top: `${(y / ROPE_UNTANGLE_BOARD_HEIGHT) * 100}%`,
            width: `${(EMPTY_HOLE_DIAMETER / ROPE_UNTANGLE_BOARD_WIDTH) * 100}%`,
          }}
        />
      ))}
      <svg
        viewBox={viewBox}
        aria-hidden="true"
        className="absolute inset-0 size-full overflow-visible"
      >
        {targetHoles.map((hole) => (
          <circle
            key={hole}
            data-target-hole={hole}
            cx={holePoints[hole]!.x}
            cy={holePoints[hole]!.y}
            r={TARGET_RING_RADIUS}
            className={ropeUntangleToneClassNames.targetRing}
          />
        ))}
        {drawnRopes.filter(({ rope }) => !isLifted(rope)).map(renderRope)}
      </svg>
      {ropes.some(isLifted) && (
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
            {drawnRopes.filter(({ rope }) => isLifted(rope)).map(renderRope)}
          </svg>
        </div>
      )}
    </div>
  );
}
