import type { CSSProperties } from "react";

import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
} from "@/components/HowToPlayPressHint";
import {
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
  hakoiriMusumePieceShapes,
} from "@/games/hakoiri-musume/puzzle/board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import {
  getBoxCellOrigin,
  getBoxExtent,
  getPieceRect,
  toBoxStyle,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import {
  type HakoiriMusumeExampleHint,
  type HakoiriMusumeHintReach,
  listHakoiriMusumeHintPoints,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";

type MoveHintProps = {
  layout: HakoiriMusumeLayout;
  state: HakoiriMusumeState;
  hint: HakoiriMusumeExampleHint;
  reach: HakoiriMusumeHintReach;
};

/** 矢じりの長さと、付け根の幅の半分（マス幅に対する割合）。 */
const ARROW_HEAD = { length: 0.26, halfWidth: 0.19 } as const;

const ARROW_STROKE_CELLS = 0.1;

/** 矢印の周りに敷く明るい縁取りの太さ。白い床の上で読める濃い矢印を、駒の上でも読ませる。 */
const ARROW_HALO_CELLS = 0.07;

/** 指の印が、矢印の出る辺に掛からない角。 */
const pointerCorners = {
  up: "bottom-right",
  right: "bottom-left",
  down: "top-right",
  left: "bottom-right",
} as const satisfies Record<HakoiriMusumeDirection, HowToPlayPressHintCorner>;

export function MoveHint({ layout, state, hint, reach }: MoveHintProps) {
  const extent = getBoxExtent(layout);
  const origin = getBoxCellOrigin(layout);
  const piece = state.pieces[hint.pieceIndex]!;
  const points = listHakoiriMusumeHintPoints(layout, state, hint, reach).map(
    ({ x, y }) => ({ x: x + origin.x, y: y + origin.y }),
  );
  const tip = points.at(-1)!;
  const beforeTip = points.at(-2)!;
  const vector = {
    x: Math.sign(tip.x - beforeTip.x),
    y: Math.sign(tip.y - beforeTip.y),
  };
  const headBase = {
    x: tip.x - vector.x * ARROW_HEAD.length,
    y: tip.y - vector.y * ARROW_HEAD.length,
  };
  const shape = hakoiriMusumePieceShapes[piece.kind];
  const line = [...points.slice(0, -1), headBase]
    .map(({ x, y }) => `${x},${y}`)
    .join(" ");
  const head = [
    tip,
    {
      x: headBase.x - vector.y * ARROW_HEAD.halfWidth,
      y: headBase.y + vector.x * ARROW_HEAD.halfWidth,
    },
    {
      x: headBase.x + vector.y * ARROW_HEAD.halfWidth,
      y: headBase.y - vector.x * ARROW_HEAD.halfWidth,
    },
  ]
    .map(({ x, y }) => `${x},${y}`)
    .join(" ");

  return (
    <span
      data-testid="move-hint"
      data-hinted-piece={hint.pieceIndex}
      data-hint-directions={hint.directions.join(" ")}
    >
      <span
        className="absolute"
        style={
          {
            ...toBoxStyle(
              getPieceRect(
                layout,
                getHakoiriMusumeCellPosition(layout, piece.cell),
                shape,
              ),
            ),
            // 手がかりの部品は自身がサイズコンテナなので、cqw は駒の幅で解ける。
            "--how-to-play-unit": `calc(100cqw / ${shape.columns})`,
          } as CSSProperties
        }
      >
        <HowToPlayPressHint
          frame="inside"
          outline="slightly-rounded"
          pointer="inside-corner"
          corner={pointerCorners[hint.directions[0]!]}
          ground="dark"
        />
      </span>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${extent.width} ${extent.height}`}
        className="absolute inset-0 size-full"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g
          className="fill-play-touch stroke-play-touch"
          strokeWidth={ARROW_STROKE_CELLS + ARROW_HALO_CELLS}
        >
          <polyline points={line} fill="none" />
          <polygon points={head} strokeWidth={ARROW_HALO_CELLS} />
        </g>
        <g className="fill-play-line stroke-play-line">
          <polyline
            points={line}
            fill="none"
            strokeWidth={ARROW_STROKE_CELLS}
          />
          <polygon points={head} stroke="none" />
        </g>
      </svg>
    </span>
  );
}
