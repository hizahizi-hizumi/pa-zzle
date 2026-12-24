import { type CSSProperties, useCallback } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  BOARD_MARGIN,
  getBoardAspectRatio,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { PaintedCanvas } from "@/games/pearl-loop/ui/trial/PaintedCanvas";
import type { PaintSize, TraySize } from "@/games/pearl-loop/ui/trial/paint";
import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";
import { cn } from "@/lib/utils";

type TrialTrayProps = {
  world: TrialWorld;
  board: PearlLoopBoard;
  clearing: boolean;
};

/** 盤面の後ろに敷く台。盤面の領域は外側を切り取るので、台のふちと影を切らないよう、同じ寸法の別の層に描く。 */
export function TrialTray({ world, board, clearing }: TrialTrayProps) {
  const { columns, rows } = board;
  const { paintTray, paintGrid, trayBleedPx } = world;

  const toTraySize = useCallback(
    function measure({ width, height }: PaintSize): TraySize {
      const unit = (width - trayBleedPx * 2) / (columns + BOARD_MARGIN * 2);
      return {
        width,
        height,
        columns,
        rows,
        unit,
        left: trayBleedPx + unit * BOARD_MARGIN,
        top: trayBleedPx + unit * BOARD_MARGIN,
        bleed: trayBleedPx,
      };
    },
    [columns, rows, trayBleedPx],
  );
  const paintTrayLayer = useCallback(
    (context: CanvasRenderingContext2D, size: PaintSize) =>
      paintTray(context, toTraySize(size)),
    [paintTray, toTraySize],
  );
  const paintGridLayer = useCallback(
    (context: CanvasRenderingContext2D, size: PaintSize) =>
      paintGrid(context, toTraySize(size)),
    [paintGrid, toTraySize],
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 flex flex-col"
    >
      <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size]">
        <div
          className="relative aspect-(--board-aspect-ratio) w-[min(100cqw,100cqh*var(--board-aspect-ratio),40rem)]"
          style={
            {
              "--board-aspect-ratio": getBoardAspectRatio(board),
            } as CSSProperties
          }
        >
          <div className="absolute" style={{ inset: -trayBleedPx }}>
            <PaintedCanvas paint={paintTrayLayer} />
          </div>
          <div
            className={cn("absolute", clearing && "trial-grid-leaving")}
            style={{ inset: -trayBleedPx }}
          >
            <PaintedCanvas paint={paintGridLayer} />
          </div>
        </div>
      </div>
      <div className="h-28 shrink-0" />
    </div>
  );
}
