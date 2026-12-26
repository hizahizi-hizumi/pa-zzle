import { memo } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import {
  type BoardLayout,
  getTinGeometry,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type PackingPuzzleTinProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
};

function PackingPuzzleTinArt({ frame, layout }: PackingPuzzleTinProps) {
  const { rowCount, columnCount } = frame;
  const { x, y, cellPx } = layout.frame;
  const tin = getTinGeometry(layout, frame);
  // マスの区切りの線は、缶の壁まで届かせる。
  const left = -tin.floorMargin;
  const right = columnCount * cellPx + tin.floorMargin;
  const bottom = rowCount * cellPx + tin.floorMargin;
  const rulePath = [
    ...Array.from(
      { length: columnCount - 1 },
      (_, index) => `M${(index + 1) * cellPx} ${left}V${bottom}`,
    ),
    ...Array.from(
      { length: rowCount - 1 },
      (_, index) => `M${left} ${(index + 1) * cellPx}H${right}`,
    ),
  ].join("");
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute bg-(--packing-tin)"
        style={{
          left: tin.rect.x,
          top: tin.rect.y,
          width: tin.rect.width,
          height: tin.rect.height,
          borderRadius: tin.cornerRadius,
        }}
      >
        <span
          className="absolute border border-(--packing-tin-lip)"
          style={{
            // 線の太さの真ん中を、線を引く所に合わせる。
            inset: tin.lipInset - 0.5,
            borderRadius: tin.lipCornerRadius + 0.5,
          }}
        />
        <span
          className={cn("absolute", playPartStyles.board, "shadow-recess-deep")}
          style={{ inset: tin.wall, borderRadius: tin.floorCornerRadius }}
        />
      </span>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute overflow-visible"
        style={{ left: x, top: y }}
        width={columnCount * cellPx}
        height={rowCount * cellPx}
      >
        <path d={rulePath} className={playPartStyles.rule} />
      </svg>
    </>
  );
}

export const PackingPuzzleTin = memo(PackingPuzzleTinArt);
