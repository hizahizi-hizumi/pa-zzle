import type { Ref } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  CELL_UNIT,
  getInnerSeamPath,
  getPixelLength,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";

type ShikakuViolationProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  ref?: Ref<SVGSVGElement>;
};

const FRAME_WIDTH_PX = 2.4;
const HATCH_SPACING = CELL_UNIT / 4;

function getHatchPath({ top, left, width, height }: ShikakuRectangle): string {
  const rise = height * CELL_UNIT;
  const bottom = (top + height) * CELL_UNIT;
  return Array.from(
    { length: ((width + height) * CELL_UNIT) / HATCH_SPACING },
    (_, index) =>
      `M${left * CELL_UNIT - rise + index * HATCH_SPACING} ${bottom}l${rise} ${-rise}`,
  ).join("");
}

/** 決まりに反した四角を、赤鉛筆の斜線と枠を入れた姿。 */
export function ShikakuViolation({
  board,
  rectangle,
  ref,
}: ShikakuViolationProps) {
  const { top, left, width, height } = rectangle;
  const pixel = getPixelLength(board);
  // 盤面の端では、枠の太さの半分が切れないよう内側へ寄せる。
  const inset = (FRAME_WIDTH_PX / 2) * pixel;
  const x = left * CELL_UNIT + (left === 0 ? inset : 0);
  const y = top * CELL_UNIT + (top === 0 ? inset : 0);
  const box = {
    x,
    y,
    width:
      (left + width) * CELL_UNIT -
      (left + width === board.columns ? inset : 0) -
      x,
    height:
      (top + height) * CELL_UNIT -
      (top + height === board.rows ? inset : 0) -
      y,
  };
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block size-full overflow-visible"
      viewBox={getRectangleViewBox(rectangle)}
      preserveAspectRatio="none"
    >
      <rect className={playPartStyles.wrongFace} {...box} />
      {/* 入れ子の svg の枠で切り、斜線を四角の外へ出さない。 */}
      <svg
        aria-hidden="true"
        {...box}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        className="fill-none stroke-(--floor-plan-violated-line)"
        strokeWidth={pixel}
      >
        <path d={getHatchPath(rectangle)} />
      </svg>
      {/* 数を数え直せるよう、マスの区切りを残す。 */}
      <path className={playPartStyles.rule} d={getInnerSeamPath(rectangle)} />
      <rect
        className="fill-none stroke-play-wrong"
        strokeWidth={FRAME_WIDTH_PX * pixel}
        strokeLinejoin="round"
        {...box}
      />
      <ShikakuClues board={board} area={rectangle} ground="violated" />
    </svg>
  );
}
