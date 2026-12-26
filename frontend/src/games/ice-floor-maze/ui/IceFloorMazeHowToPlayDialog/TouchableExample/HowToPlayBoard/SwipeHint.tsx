import type { CSSProperties } from "react";

import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
} from "@/components/HowToPlayPressHint";
import {
  getIceFloorMazeCellPosition,
  type IceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import {
  getIceFloorMazeBoardViewBox,
  getIceFloorMazeCellCenter,
  type IceFloorMazePoint,
  iceFloorMazeDirectionVectors,
} from "@/games/ice-floor-maze/ui/board/board-geometry";

/** 動けない手の矢印を、駒の枠の外で、指と反対の側に置くずれ。 */
const blockedArrowShifts = {
  up: { x: -0.66, y: 0 },
  right: { x: 0, y: -0.66 },
  down: { x: -0.66, y: 0 },
  left: { x: 0, y: -0.66 },
} as const satisfies Record<IceFloorMazeDirection, IceFloorMazePoint>;

type SwipeHintProps = {
  board: IceFloorMazeBoard;
  position: number;
  direction: IceFloorMazeDirection;
  blocked: boolean;
};

/** 明るい氷の上で枠と矢印が1つの手がかりに見えるよう、共通の ground="light" の枠と同じ色を使う。 */
const ARROW_COLOR = "rgba(0, 0, 0, 0.7)";

const ARROW_START = 0.5;
const ARROW_END = 0.95;
const BLOCKED_ARROW_START = -0.25;
const BLOCKED_ARROW_END = 0.25;
const ARROW_STROKE = 0.07;
const ARROW_HEAD = 0.16;

/** 狭い画面でも指の印が駒に重ならないよう、マスの外側の角に置く。 */
const pointerCorners = {
  up: "bottom-right",
  right: "bottom-left",
  down: "top-right",
  left: "bottom-right",
} as const satisfies Record<IceFloorMazeDirection, HowToPlayPressHintCorner>;

function getCellBoxStyle(
  board: IceFloorMazeBoard,
  position: number,
): CSSProperties {
  const viewBox = getIceFloorMazeBoardViewBox(board);
  const { x, y } = getIceFloorMazeCellPosition(board, position);
  return {
    left: `${((x - viewBox.minX) / viewBox.width) * 100}%`,
    top: `${((y - viewBox.minY) / viewBox.height) * 100}%`,
    width: `${(1 / viewBox.width) * 100}%`,
    height: `${(1 / viewBox.height) * 100}%`,
  };
}

export function SwipeHint({
  board,
  position,
  direction,
  blocked,
}: SwipeHintProps) {
  const viewBox = getIceFloorMazeBoardViewBox(board);
  const center = getIceFloorMazeCellCenter(board, position);
  const vector = iceFloorMazeDirectionVectors[direction];
  // 駒と止め役の間は矢印が入らないほど狭く、止め役に重ねると「押せ」と誤読されるので、動けない手の矢印は駒の横に並べる。
  const shift = blocked ? blockedArrowShifts[direction] : { x: 0, y: 0 };
  const startRatio = blocked ? BLOCKED_ARROW_START : ARROW_START;
  const endRatio = blocked ? BLOCKED_ARROW_END : ARROW_END;
  const start = {
    x: center.x + shift.x + vector.x * startRatio,
    y: center.y + shift.y + vector.y * startRatio,
  };
  const end = {
    x: center.x + shift.x + vector.x * endRatio,
    y: center.y + shift.y + vector.y * endRatio,
  };
  const across = { x: -vector.y, y: vector.x };
  const headBase = {
    x: end.x - vector.x * ARROW_HEAD,
    y: end.y - vector.y * ARROW_HEAD,
  };
  const head = [
    end,
    {
      x: headBase.x + across.x * ARROW_HEAD * 0.7,
      y: headBase.y + across.y * ARROW_HEAD * 0.7,
    },
    {
      x: headBase.x - across.x * ARROW_HEAD * 0.7,
      y: headBase.y - across.y * ARROW_HEAD * 0.7,
    },
  ]
    .map(({ x, y }) => `${x},${y}`)
    .join(" ");
  return (
    <div
      aria-hidden="true"
      data-swipe-hint={direction}
      data-swipe-hint-blocked={blocked ? "" : undefined}
      // 操作する物ではないため、入力を下の盤面へ通す。
      className="pointer-events-none absolute inset-0 [--how-to-play-unit:var(--ice-floor-maze-figure-cell)]"
    >
      <span className="absolute" style={getCellBoxStyle(board, position)}>
        <HowToPlayPressHint
          frame="inside"
          outline="rounded"
          pointer="outside-corner"
          corner={pointerCorners[direction]}
          ground="light"
        />
      </span>
      <svg
        viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <line
          data-hint-arrow=""
          x1={start.x}
          y1={start.y}
          x2={headBase.x}
          y2={headBase.y}
          stroke={ARROW_COLOR}
          strokeWidth={ARROW_STROKE}
          strokeLinecap="round"
        />
        <polygon
          data-hint-arrowhead=""
          points={head}
          fill={ARROW_COLOR}
          stroke={ARROW_COLOR}
          strokeWidth={ARROW_STROKE * 0.5}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
