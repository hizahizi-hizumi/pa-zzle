import { useLayoutEffect, useRef } from "react";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import {
  paintZukanSheet,
  readZukanSheetColors,
  type ZukanSheetColors,
} from "@/features/zukan/ui/zukan-sheet-preview";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

type ZukanPieceBoardProps = {
  statuses: readonly ZukanProblemStatus[];
  columnCount: number;
  /** 評価段階ではない量を示すときに、ピースの面の色を差し替える。 */
  pieceColors?: ZukanSheetColors;
};

const MAX_PIXEL_RATIO = 3;

export function ZukanPieceBoard({
  statuses,
  columnCount,
  pieceColors,
}: ZukanPieceBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rowCount = Math.ceil(statuses.length / columnCount);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    function paint() {
      if (canvas === null) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const context = canvas.getContext("2d");
      if (context === null) return;
      paintZukanSheet(
        context,
        { statuses, columnCount },
        { left: 0, top: 0, width: columnCount, height: rowCount },
        pieceColors ?? readZukanSheetColors(statuses),
      );
    }
    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [statuses, columnCount, rowCount, pieceColors]);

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
