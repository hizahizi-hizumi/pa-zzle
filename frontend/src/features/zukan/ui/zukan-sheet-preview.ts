import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import {
  findZukanPieceShape,
  getZukanPiecePath,
  type ZukanPieceShape,
} from "@/features/zukan/ui/zukan-piece-shape";

import {
  isSolvedZukanStatus,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import type { GameResultLevel } from "@/games/result";

export type ZukanSheetArea = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type SheetContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export type ZukanSheetColors = Readonly<
  Partial<Record<GameResultLevel, string>>
>;

export function readZukanSheetColors(
  statuses: readonly ZukanProblemStatus[],
): ZukanSheetColors {
  const colors: Partial<Record<GameResultLevel, string>> = {};
  // キャンバスに渡す評価色には CSS トークンの実値が必要なので、現在の値を読む。
  const style = getComputedStyle(document.documentElement);
  for (const status of new Set(statuses)) {
    if (!isSolvedZukanStatus(status)) continue;
    colors[status] = style.getPropertyValue(`--grade-${status}`).trim();
  }
  return colors;
}

// 形は辺の組み合わせの数しかないので、同じ形には作り置いた図形を返す。
const pieceOutlines = new Map<ZukanPieceShape, Path2D>();

function findPieceOutline(shape: ZukanPieceShape): Path2D {
  const cached = pieceOutlines.get(shape);
  if (cached !== undefined) {
    return cached;
  }
  const outline = new Path2D(getZukanPiecePath(shape));
  pieceOutlines.set(shape, outline);
  return outline;
}

function strokeLine(
  context: SheetContext,
  outline: Path2D,
  { color, width }: { color: string; width: number },
): void {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke(outline);
}

function paintSlot(
  context: SheetContext,
  outline: Path2D,
  isAttempted: boolean,
): void {
  if (isAttempted) {
    context.fillStyle = ZUKAN_SHEET_MATERIAL.attemptedColor;
    context.fill(outline);
  }
  strokeLine(context, outline, ZUKAN_SHEET_MATERIAL.slotLine);
}

function paintPiece(
  context: SheetContext,
  outline: Path2D,
  color: string,
): void {
  context.fillStyle = color;
  context.fill(outline);
  strokeLine(context, outline, ZUKAN_SHEET_MATERIAL.pieceSeam);
}

function listPiecesInArea(
  problemCount: number,
  columnCount: number,
  area: ZukanSheetArea,
): number[] {
  const rowCount = Math.ceil(problemCount / columnCount);
  const firstRow = Math.max(0, Math.floor(area.top) - 1);
  const lastRow = Math.min(rowCount - 1, Math.ceil(area.top + area.height));
  const firstColumn = Math.max(0, Math.floor(area.left) - 1);
  const lastColumn = Math.min(
    columnCount - 1,
    Math.ceil(area.left + area.width),
  );
  const positions: number[] = [];
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const position = row * columnCount + column;
      if (position < problemCount) {
        positions.push(position);
      }
    }
  }
  return positions;
}

/** 絞り込みで2つに分けた台紙の片方が、分ける前の並びで占める位置。ピースの形はこの位置で決まる。 */
export type ZukanSheetPlacement = {
  offset: number;
  matchedCount: number;
  problemCount: number;
};

export type ZukanSheetDrawing = {
  statuses: readonly ZukanProblemStatus[];
  columnCount: number;
  placement?: ZukanSheetPlacement;
};

/** 辺の重なり方を揃えるため、番号順にマスを1つずつ描く。 */
function paintPieces(
  context: SheetContext,
  { statuses, columnCount, placement }: ZukanSheetDrawing,
  area: ZukanSheetArea,
  colors: ZukanSheetColors,
  positions: readonly number[],
): void {
  const { width, height } = context.canvas;
  const { offset, matchedCount, problemCount }: ZukanSheetPlacement =
    placement ?? {
      offset: 0,
      matchedCount: statuses.length,
      problemCount: statuses.length,
    };
  context.save();
  context.setTransform(width / area.width, 0, 0, height / area.height, 0, 0);
  context.lineJoin = "round";
  const placedPieces = positions.map((position) => ({
    x: (position % columnCount) - area.left,
    y: Math.floor(position / columnCount) - area.top,
    status: statuses[position] ?? "untouched",
    outline: findPieceOutline(
      findZukanPieceShape(
        position + offset,
        matchedCount,
        problemCount,
        columnCount,
      ),
    ),
  }));

  for (const { outline, status, x, y } of placedPieces) {
    context.translate(x, y);
    if (isSolvedZukanStatus(status)) {
      paintPiece(context, outline, colors[status] ?? "");
    } else {
      paintSlot(context, outline, status === "attempted");
    }
    context.translate(-x, -y);
  }
  context.restore();
}

/** 地は塗らず、置く側に任せる。 */
function paintZukanSheet(
  context: SheetContext,
  drawing: ZukanSheetDrawing,
  area: ZukanSheetArea,
  colors: ZukanSheetColors,
): void {
  const { statuses, columnCount } = drawing;
  const positions = listPiecesInArea(statuses.length, columnCount, area);
  paintPieces(context, drawing, area, colors, positions);
}

const MAX_PIXEL_RATIO = 3;

export function readZukanSheetPixelRatio(): number {
  return Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
}

const MAX_CANVAS_PIXELS = 8_000_000;
const MAX_CANVAS_SIDE_PX = 8192;

/** キャンバスが持つ画素を抑えるため、1枚の画素の数と辺の長さの上限に細かさを収める。 */
export function limitZukanSheetPixelRatio(
  ratio: number,
  width: number,
  height: number,
): number {
  return Math.min(
    ratio,
    Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
    MAX_CANVAS_SIDE_PX / Math.max(width, height),
  );
}

/** Worker に渡すため、構造化複製できる値だけで持つ。 */
export type ZukanSheetRasterRequest = ZukanSheetDrawing & {
  area: ZukanSheetArea;
  widthPx: number;
  heightPx: number;
  colors: ZukanSheetColors;
  /** 省くと地を塗らず、置く側に任せる。 */
  groundColor?: string;
};

/** 描いた画素を、写さずに渡せる形で返す。 */
export function drawZukanSheetBitmap(
  request: ZukanSheetRasterRequest,
): ImageBitmap | null {
  if (typeof OffscreenCanvas !== "function") return null;
  const canvas = new OffscreenCanvas(request.widthPx, request.heightPx);
  const context = canvas.getContext("2d");
  if (context === null) return null;
  if (request.groundColor !== undefined) {
    context.fillStyle = request.groundColor;
    context.fillRect(0, 0, request.widthPx, request.heightPx);
  }
  paintZukanSheet(context, request, request.area, request.colors);
  return canvas.transferToImageBitmap();
}

/**
 * 台紙の絵をキャンバスに見せる。
 * 直に描いたキャンバスは、止まっていても画面を動かすたびに画素を送り直して動きを途切れさせるので、描き終えた画像を渡すだけにする。
 */
export function showZukanSheetBitmap(
  canvas: HTMLCanvasElement,
  picture: ImageBitmap,
): void {
  const { width, height } = picture;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  canvas.getContext("bitmaprenderer")?.transferFromImageBitmap(picture);
}

export type ZukanSheetRasterJob = {
  id: number;
  request: ZukanSheetRasterRequest;
};
export type ZukanSheetRasterReply = {
  id: number;
  picture: ImageBitmap | null;
};

const MAX_RASTER_WORKER_COUNT = 3;

let rasterWorkers: Worker[] | null | undefined;
let nextRequestId = 0;
const pendingReplies = new Map<
  number,
  (picture: ZukanSheetRasterReply["picture"]) => void
>();

function startRasterWorker(): Worker {
  const worker = new Worker(
    new URL("./zukan-sheet-raster-worker.ts", import.meta.url),
    { type: "module" },
  );
  worker.addEventListener(
    "message",
    (event: MessageEvent<ZukanSheetRasterReply>) => {
      const { id, picture } = event.data;
      pendingReplies.get(id)?.(picture);
      pendingReplies.delete(id);
    },
  );
  worker.addEventListener("error", () => {
    stopRasterWorkers();
  });
  return worker;
}

function stopRasterWorkers(): void {
  for (const worker of rasterWorkers ?? []) worker.terminate();
  rasterWorkers = null;
  for (const reply of pendingReplies.values()) reply(null);
  pendingReplies.clear();
}

function findRasterWorkers(): Worker[] | null {
  if (rasterWorkers !== undefined) return rasterWorkers;
  rasterWorkers = null;
  if (typeof Worker !== "function" || typeof OffscreenCanvas !== "function") {
    return null;
  }
  const count = Math.max(
    1,
    Math.min(MAX_RASTER_WORKER_COUNT, (navigator.hardwareConcurrency || 2) - 1),
  );
  try {
    rasterWorkers = Array.from({ length: count }, startRasterWorker);
  } catch {
    stopRasterWorkers();
  }
  return rasterWorkers;
}

function requestInWorker(
  workers: readonly Worker[],
  request: ZukanSheetRasterRequest,
): Promise<ZukanSheetRasterReply["picture"]> {
  const id = nextRequestId++;
  return new Promise((resolve) => {
    pendingReplies.set(id, resolve);
    const job: ZukanSheetRasterJob = { id, request };
    workers[id % workers.length]?.postMessage(job);
  });
}

export type ZukanSheetPreparation = {
  /** まだ渡していない画像を、待たずにその場で描いて渡す。 */
  finish: () => void;
  cancel: () => void;
};

/**
 * 台紙を描いた画像を用意して `onReady` に渡す。画面の動きを途切れさせないよう Worker で描き、使えなければその場で描く。
 */
export function prepareZukanSheetBitmap(
  request: ZukanSheetRasterRequest,
  onReady: (picture: ImageBitmap) => void,
): ZukanSheetPreparation {
  let isWaiting = true;
  function receive(picture: ZukanSheetRasterReply["picture"]) {
    if (!isWaiting) {
      picture?.close();
      return;
    }
    isWaiting = false;
    const ready = picture ?? drawZukanSheetBitmap(request);
    if (ready !== null) onReady(ready);
  }
  const workers = findRasterWorkers();
  if (workers === null) receive(null);
  else void requestInWorker(workers, request).then(receive);
  return {
    finish: () => receive(null),
    cancel() {
      isWaiting = false;
    },
  };
}

export const _private = { listPiecesInArea };
