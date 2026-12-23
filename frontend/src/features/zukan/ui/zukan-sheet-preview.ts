import {
  getZukanPieceLightAxis,
  listZukanPieceLayers,
  ZUKAN_PIECE_LIGHT_STOPS,
  ZUKAN_SHEET_MATERIAL,
  type ZukanPieceLayer,
} from "@/features/zukan/ui/zukan-piece-material";
import {
  findZukanPieceShape,
  getZukanPiecePath,
  type ZukanPieceShape,
} from "@/features/zukan/ui/zukan-piece-shape";
import {
  countZukanSheetColumns,
  estimateZukanSheetMaxVisibleHeightPx,
  estimateZukanSheetWidthPx,
} from "@/features/zukan/ui/zukan-sheet-layout";

import {
  isSolvedZukanStatus,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import type { GameResultLevel } from "@/games/result";
import { scheduleIdleTask } from "@/lib/idle-task";

export type ZukanSheetPreview = {
  statuses: readonly ZukanProblemStatus[];
  columnCount: number;
  rowCount: number;
  /** 台紙の先頭を 0 とする行の位置。 */
  firstRow: number;
  lastOpenableRow: number;
  appearanceKey: string;
};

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

type DrawablePiece = {
  outline: Path2D;
  layers: readonly { layer: ZukanPieceLayer; path: Path2D }[];
};
// 形は辺の組み合わせの数しかないので、同じ形には作り置いた図形を返す。
const drawablePieces = new Map<ZukanPieceShape, DrawablePiece>();

function findDrawablePiece(shape: ZukanPieceShape): DrawablePiece {
  const cached = drawablePieces.get(shape);
  if (cached !== undefined) {
    return cached;
  }
  const path = getZukanPiecePath(shape);
  const piece = {
    outline: new Path2D(path),
    layers: listZukanPieceLayers(path).map((layer) => ({
      layer,
      path: new Path2D(layer.d),
    })),
  };
  drawablePieces.set(shape, piece);
  return piece;
}

function createPieceLight(context: SheetContext): CanvasGradient {
  const { from, to } = getZukanPieceLightAxis();
  const light = context.createLinearGradient(from.x, from.y, to.x, to.y);
  for (const { offset, color, opacity } of ZUKAN_PIECE_LIGHT_STOPS) {
    const channel = color === "#fff" ? 255 : 0;
    light.addColorStop(
      offset,
      `rgba(${channel}, ${channel}, ${channel}, ${opacity})`,
    );
  }
  return light;
}

function strokeLine(
  context: SheetContext,
  outline: Path2D,
  line: { color: string; width: number; offset: { x: number; y: number } },
): void {
  context.translate(line.offset.x, line.offset.y);
  context.strokeStyle = line.color;
  context.lineWidth = line.width;
  context.stroke(outline);
  context.translate(-line.offset.x, -line.offset.y);
}

function paintSlot(
  context: SheetContext,
  { outline }: DrawablePiece,
  isAttempted: boolean,
): void {
  if (isAttempted) {
    context.fillStyle = ZUKAN_SHEET_MATERIAL.attemptedColor;
    context.fill(outline);
  }
  for (const line of ZUKAN_SHEET_MATERIAL.slotLines) {
    strokeLine(context, outline, line);
  }
}

function paintPiece(
  context: SheetContext,
  { outline, layers }: DrawablePiece,
  color: string,
  light: CanvasGradient,
): void {
  context.save();
  context.clip(outline);
  for (const { layer, path } of layers) {
    switch (layer.kind) {
      case "face":
        context.fillStyle = color;
        context.fill(path);
        break;
      case "light":
        context.fillStyle = light;
        context.fill(path);
        break;
      case "bevel-light":
        context.fillStyle = `rgba(255, 255, 255, ${layer.opacity})`;
        context.fill(path, "evenodd");
        break;
      case "bevel-shade":
        context.fillStyle = `rgba(0, 0, 0, ${layer.opacity})`;
        context.fill(path, "evenodd");
        break;
    }
  }
  context.restore();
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

export type ZukanSheetDrawing = Pick<
  ZukanSheetPreview,
  "statuses" | "columnCount"
> & { placement?: ZukanSheetPlacement };

/** 影と辺の重なり方を揃えるため、番号順にマスを1つずつ描く。 */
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
  const light = createPieceLight(context);
  context.save();
  context.setTransform(width / area.width, 0, 0, height / area.height, 0, 0);
  context.lineJoin = "round";
  const placedPieces = positions.map((position) => ({
    x: (position % columnCount) - area.left,
    y: Math.floor(position / columnCount) - area.top,
    status: statuses[position] ?? "untouched",
    piece: findDrawablePiece(
      findZukanPieceShape(
        position + offset,
        matchedCount,
        problemCount,
        columnCount,
      ),
    ),
  }));

  // 影は右下へ落ち、後に描くピースに隠れるので、先にまとめて塗っても1枚ずつ塗ったのと同じ絵になる。
  const solvedOutlines = new Path2D();
  for (const { piece, status, x, y } of placedPieces) {
    if (isSolvedZukanStatus(status)) {
      solvedOutlines.addPath(piece.outline, { e: x, f: y });
    }
  }
  for (const { color, offset } of ZUKAN_SHEET_MATERIAL.pieceShadows) {
    context.translate(offset.x, offset.y);
    context.fillStyle = color;
    context.fill(solvedOutlines);
    context.translate(-offset.x, -offset.y);
  }
  for (const { piece, status, x, y } of placedPieces) {
    context.translate(x, y);
    if (isSolvedZukanStatus(status)) {
      paintPiece(context, piece, colors[status] ?? "", light);
    } else {
      paintSlot(context, piece, status === "attempted");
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

export async function encodeZukanSheet(
  request: ZukanSheetRasterRequest,
): Promise<Blob | null> {
  const { widthPx, heightPx } = request;
  if (typeof OffscreenCanvas === "function") {
    const canvas = new OffscreenCanvas(widthPx, heightPx);
    const context = canvas.getContext("2d");
    if (context === null) return null;
    paintZukanSheet(context, request, request.area, request.colors);
    return canvas.convertToBlob({ type: "image/png" });
  }
  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  paintZukanSheet(context, request, request.area, request.colors);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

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
  output: "png" | "bitmap";
};
export type ZukanSheetRasterReply = {
  id: number;
  picture: Blob | ImageBitmap | null;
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
  output: ZukanSheetRasterJob["output"],
): Promise<ZukanSheetRasterReply["picture"]> {
  const id = nextRequestId++;
  return new Promise((resolve) => {
    pendingReplies.set(id, resolve);
    const job: ZukanSheetRasterJob = { id, request, output };
    // 全ゲームの絵を早く揃えるため、複数の Worker に分けて描く。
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
    const bitmap = picture instanceof Blob ? null : picture;
    if (!isWaiting) {
      bitmap?.close();
      return;
    }
    isWaiting = false;
    const ready = bitmap ?? drawZukanSheetBitmap(request);
    if (ready !== null) onReady(ready);
  }
  const workers = findRasterWorkers();
  if (workers === null) receive(null);
  else void requestInWorker(workers, request, "bitmap").then(receive);
  return {
    finish: () => receive(null),
    cancel() {
      isWaiting = false;
    },
  };
}

export type ZukanSheetPicture = {
  url: string;
  release: () => void;
};

/** 画面を動かすスレッドを塞がないよう、描画と PNG 化は Worker で行う。使えなければ空いている時間に行う。 */
export async function rasterizeZukanSheet(
  preview: Pick<ZukanSheetPreview, "statuses" | "columnCount">,
  area: ZukanSheetArea,
  widthPx: number,
  heightPx: number,
): Promise<ZukanSheetPicture | null> {
  const request: ZukanSheetRasterRequest = {
    statuses: preview.statuses,
    columnCount: preview.columnCount,
    area,
    widthPx,
    heightPx,
    colors: readZukanSheetColors(preview.statuses),
  };
  const workers = findRasterWorkers();
  const encoded =
    workers === null ? null : await requestInWorker(workers, request, "png");
  let blob = encoded instanceof Blob ? encoded : null;
  if (blob === null) {
    stopRasterWorkers();
    blob = await new Promise<Blob | null>((resolve) =>
      scheduleIdleTask(() => {
        void encodeZukanSheet(request).then(resolve, () => resolve(null));
      }),
    );
  }
  if (blob === null) {
    return null;
  }
  const url = URL.createObjectURL(blob);
  // 読み解いた画像を手放さないよう、この Image を絵と一緒に持っておく。
  let image: HTMLImageElement | null = new Image();
  image.src = url;
  try {
    // 並べた画像が読み解くまで空に見えないよう、復号完了を待つ。
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
  return {
    url,
    release() {
      image = null;
      URL.revokeObjectURL(url);
    },
  };
}

/** 14ゲームそれぞれについて画面の向きが変わった場合の分も持てる程度の容量を取る。 */
const MAX_PREVIEW_COUNT = 32;
const previews = new Map<string, ZukanSheetPreview>();

export function getZukanSheetPreview(
  statuses: readonly ZukanProblemStatus[],
  focusIndex: number | null,
  viewportWidthPx: number,
  viewportHeightPx: number,
): ZukanSheetPreview {
  const problemCount = statuses.length;
  const sheetWidthPx = estimateZukanSheetWidthPx(viewportWidthPx);
  const columnCount = countZukanSheetColumns(sheetWidthPx, problemCount);
  const squareSizePx = sheetWidthPx / columnCount;
  const rowCount = Math.max(1, Math.ceil(problemCount / columnCount));
  const firstRow =
    focusIndex === null
      ? 0
      : Math.max(
          0,
          Math.min(
            Math.floor(focusIndex / columnCount) - Math.floor(columnCount / 2),
            rowCount - columnCount,
          ),
        );
  // 台紙の末尾が見える範囲の下端より上に来ないよう、開ける行を制限する。
  const lastOpenableRow = Math.max(
    0,
    rowCount -
      Math.ceil(
        estimateZukanSheetMaxVisibleHeightPx(viewportHeightPx) / squareSizePx,
      ),
  );
  const appearanceKey = `${columnCount}:${firstRow}:${lastOpenableRow}:${statuses.join(",")}`;
  const cached = previews.get(appearanceKey);
  if (cached !== undefined) {
    return cached;
  }
  const preview = {
    statuses,
    columnCount,
    rowCount,
    firstRow,
    lastOpenableRow,
    appearanceKey,
  };
  if (previews.size >= MAX_PREVIEW_COUNT) {
    const oldestKey = previews.keys().next().value;
    if (oldestKey !== undefined) previews.delete(oldestKey);
  }
  previews.set(appearanceKey, preview);
  return preview;
}

export const _private = { listPiecesInArea };
