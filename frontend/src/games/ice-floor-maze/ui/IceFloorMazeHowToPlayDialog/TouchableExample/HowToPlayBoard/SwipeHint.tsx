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
  iceFloorMazeDirectionVectors,
} from "@/games/ice-floor-maze/ui/board/board-geometry";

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
const BLOCKED_ARROW_END = 0.46;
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
  const start = {
    x: center.x + vector.x * ARROW_START,
    y: center.y + vector.y * ARROW_START,
  };
  // 隣の止め役を指して「押せ」と誤読されないよう、動けない手は駒の枠内に矢じりを置く。
  const endRatio = blocked ? BLOCKED_ARROW_END : ARROW_END;
  const end = {
    x: center.x + vector.x * endRatio,
    y: center.y + vector.y * endRatio,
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
  ];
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
        {blocked ? null : (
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
        )}
        <polygon
          data-hint-arrowhead=""
          points={head.map(({ x, y }) => `${x},${y}`).join(" ")}
          fill={ARROW_COLOR}
          stroke={ARROW_COLOR}
          strokeWidth={ARROW_STROKE * 0.5}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
