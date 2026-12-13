import { useLayoutEffect, useRef } from "react";
import { estimateZukanSheetWidthPx } from "@/features/zukan/ui/zukan-sheet-layout";
import {
  paintZukanSheet,
  readZukanSheetColors,
  type ZukanSheetColors,
  type ZukanSheetLayer,
} from "@/features/zukan/ui/zukan-sheet-preview";
import { scheduleIdleTask } from "@/lib/idle-task";
import { isScreenTransitionRunning } from "@/lib/screen-transition";
import type { GameSelectionSheetPreview } from "@/views/PuzzleSelectionView/GameSelectionGallery/game-selection-sheet-preview";

type FramedSheetCanvasProps = {
  preview: GameSelectionSheetPreview;
  layer: ZukanSheetLayer;
};

const MAX_PIXEL_RATIO = 3;
const MAX_CANVAS_PIXELS = 8_000_000;
const MAX_CANVAS_SIDE_PX = 8192;
const ROWS_PER_IDLE_PAINT = 8;

function findPixelRatio(
  layer: ZukanSheetLayer,
  width: number,
  height: number,
): number {
  const deviceRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  const zoom =
    layer === "sheet"
      ? Math.max(1, estimateZukanSheetWidthPx(window.innerWidth) / width)
      : 1;
  return Math.min(
    deviceRatio * zoom,
    Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
    MAX_CANVAS_SIDE_PX / Math.max(width, height),
  );
}

function listRowBands(
  preview: Pick<
    GameSelectionSheetPreview,
    "columnCount" | "rowCount" | "firstRow"
  >,
): { start: number; end: number }[] {
  const { columnCount, rowCount, firstRow } = preview;
  const margin = Math.ceil(columnCount / 4);
  const first = {
    start: Math.max(0, firstRow - margin),
    end: Math.min(rowCount, firstRow + columnCount + margin),
  };
  const rest: { start: number; end: number }[] = [];
  for (const [start, end] of [
    [0, first.start],
    [first.end, rowCount],
  ] as const) {
    for (let row = start; row < end; row += ROWS_PER_IDLE_PAINT) {
      rest.push({ start: row, end: Math.min(end, row + ROWS_PER_IDLE_PAINT) });
    }
  }
  return [first, ...rest];
}

const unfinishedPaints = new Set<() => void>();

export function finishFramedSheetPaints(): void {
  for (const finish of Array.from(unfinishedPaints)) finish();
}

export function FramedSheetCanvas({ preview, layer }: FramedSheetCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    let cancelWaiting = function cancelNothing() {};
    let pendingBands: { start: number; end: number }[] = [];
    let colors: ZukanSheetColors = {};
    function paintBand(
      context: CanvasRenderingContext2D,
      rows: { start: number; end: number },
    ) {
      paintZukanSheet(
        context,
        preview,
        {
          left: 0,
          top: 0,
          width: preview.columnCount,
          height: preview.rowCount,
        },
        layer,
        colors,
        rows,
      );
    }
    function finish() {
      cancelWaiting();
      unfinishedPaints.delete(finish);
      const context = canvas?.getContext("2d");
      if (context) {
        for (const rows of pendingBands) paintBand(context, rows);
      }
      pendingBands = [];
    }
    function paintNextWhenIdle() {
      cancelWaiting = scheduleIdleTask(() => {
        const rows = pendingBands.shift();
        const context = canvas?.getContext("2d");
        if (rows === undefined || !context) {
          unfinishedPaints.delete(finish);
          return;
        }
        paintBand(context, rows);
        paintNextWhenIdle();
      });
    }
    function paint() {
      cancelWaiting();
      if (canvas === null) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const ratio = findPixelRatio(layer, width, height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const context = canvas.getContext("2d");
      if (context === null) return;
      colors = readZukanSheetColors(preview.statuses);
      const [first, ...rest] = listRowBands(preview);
      pendingBands = rest;
      if (first !== undefined) paintBand(context, first);
      if (isScreenTransitionRunning()) {
        finish();
        return;
      }
      unfinishedPaints.add(finish);
      paintNextWhenIdle();
    }
    paint();
    window.addEventListener("resize", paint);
    return () => {
      window.removeEventListener("resize", paint);
      cancelWaiting();
      unfinishedPaints.delete(finish);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [preview, layer]);

  return (
    <canvas
      ref={canvasRef}
      className="game-selection__canvas"
      aria-hidden="true"
    />
  );
}

export const _private = { listRowBands };
