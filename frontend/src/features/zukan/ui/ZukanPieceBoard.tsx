import { useLayoutEffect, useMemo, useRef } from "react";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import {
  prepareZukanSheetBitmap,
  readZukanSheetColors,
  readZukanSheetPixelRatio,
  showZukanSheetBitmap,
  type ZukanSheetColors,
  type ZukanSheetPreparation,
} from "@/features/zukan/ui/zukan-sheet-preview";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

/** 0 は空き枠で、大きいほど濃いピースにする。 */
export type ZukanPieceAmount = 0 | 1 | 2 | 3;

type ZukanPieceBoardProps = { columnCount: number } & (
  | { statuses: readonly ZukanProblemStatus[]; amounts?: undefined }
  | { statuses?: undefined; amounts: readonly ZukanPieceAmount[] }
);

// 量は評価ではないので、評価の色を使わずに濃さだけで示す。台紙の描き方は評価段階ごとに色を引くので、量を段階に割り当てて色を差し替える。
const amountStatuses: Record<ZukanPieceAmount, ZukanProblemStatus> = {
  0: "untouched",
  1: "clear",
  2: "good",
  3: "great",
};
const amountColors: ZukanSheetColors = {
  clear: "#a5b0b8",
  good: "#6b7882",
  great: "#2f3a44",
};

type BoardPaint = {
  canvas: HTMLCanvasElement;
  paint: (width: number, height: number) => void;
};
const waitingPaints = new Set<BoardPaint>();

// 並べた台紙を1つずつ測って描くと、描くたびに配置を計算し直すので、全部を測ってから描く。
function flushPaints(): void {
  const measured = Array.from(waitingPaints, ({ canvas, paint }) => ({
    paint,
    rect: canvas.getBoundingClientRect(),
  }));
  waitingPaints.clear();
  for (const { paint, rect } of measured) paint(rect.width, rect.height);
}

function schedulePaint(paint: BoardPaint): void {
  if (waitingPaints.size === 0) queueMicrotask(flushPaints);
  waitingPaints.add(paint);
}

export function ZukanPieceBoard({
  statuses: shownStatuses,
  amounts,
  columnCount,
}: ZukanPieceBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isAmount = amounts !== undefined;
  const statuses = useMemo(
    () =>
      amounts?.map((amount) => amountStatuses[amount]) ?? shownStatuses ?? [],
    [amounts, shownStatuses],
  );
  const rowCount = Math.ceil(statuses.length / columnCount);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    let preparation: ZukanSheetPreparation | undefined;
    const board: BoardPaint = {
      canvas,
      paint(width, height) {
        if (width === 0 || height === 0) return;
        const ratio = readZukanSheetPixelRatio();
        preparation?.cancel();
        preparation = prepareZukanSheetBitmap(
          {
            statuses,
            columnCount,
            area: { left: 0, top: 0, width: columnCount, height: rowCount },
            widthPx: Math.round(width * ratio),
            heightPx: Math.round(height * ratio),
            colors: isAmount ? amountColors : readZukanSheetColors(statuses),
          },
          (picture) => showZukanSheetBitmap(canvas, picture),
        );
      },
    };
    function paint() {
      schedulePaint(board);
    }
    paint();
    window.addEventListener("resize", paint);
    return () => {
      waitingPaints.delete(board);
      preparation?.cancel();
      window.removeEventListener("resize", paint);
    };
  }, [statuses, columnCount, rowCount, isAmount]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block w-full"
      style={{
        aspectRatio: `${columnCount} / ${rowCount}`,
        backgroundColor: ZUKAN_SHEET_MATERIAL.boardColor,
      }}
    />
  );
}
