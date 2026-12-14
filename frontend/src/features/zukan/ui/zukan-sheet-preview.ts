import {
  findZukanPieceShape,
  getZukanPiecePath,
  ZUKAN_PIECE_GROOVE_WIDTH,
  type ZukanPieceShape,
} from "@/features/zukan/ui/zukan-piece-shape";
import {
  countZukanSheetColumns,
  estimateZukanSheetMaxVisibleHeightPx,
  estimateZukanSheetWidthPx,
} from "@/features/zukan/ui/zukan-sheet-layout";

import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";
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

export type ZukanSheetLayer = "sheet" | "grooves";

const GROOVE_COLOR = "oklch(1 0 0)";
const UNSOLVED_COLORS = {
  untouched: "oklch(0.95 0 0)",
  attempted: "oklch(0.86 0 0)",
} as const;

export type ZukanSheetColors = Readonly<
  Partial<Record<ZukanProblemStatus, string>>
>;

export function readZukanSheetColors(
  statuses: readonly ZukanProblemStatus[],
): ZukanSheetColors {
  const colors: Partial<Record<ZukanProblemStatus, string>> = {
    ...UNSOLVED_COLORS,
  };
  // キャンバスに渡す評価色には CSS トークンの実値が必要なので、現在の値を読む。
  const style = getComputedStyle(document.documentElement);
  for (const status of new Set(statuses)) {
    colors[status] ??= style.getPropertyValue(`--grade-${status}`).trim();
  }
  return colors;
}

// 形は辺の組み合わせの数しかないので、同じ形には作り置いた図形を返す。
const piecePaths = new Map<ZukanPieceShape, Path2D>();

function findPiecePath(shape: ZukanPieceShape): Path2D {
  const cached = piecePaths.get(shape);
  if (cached !== undefined) {
    return cached;
  }
  const path = new Path2D(getZukanPiecePath(shape));
  piecePaths.set(shape, path);
  return path;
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

/** 隣り合うピースは同じ線で接するので、同じ色の塗りと溝をまとめて描き、描く回数を減らす。 */
export function paintZukanSheet(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  preview: Pick<ZukanSheetPreview, "statuses" | "columnCount">,
  area: ZukanSheetArea,
  layer: ZukanSheetLayer,
  colors: ZukanSheetColors = readZukanSheetColors(preview.statuses),
  rows?: { start: number; end: number },
): void {
  const { statuses, columnCount } = preview;
  const { width, height } = context.canvas;
  const problemCount = statuses.length;
  const fills = new Map<string, Path2D>();
  const grooves = new Path2D();
  for (const position of listPiecesInArea(problemCount, columnCount, area)) {
    const row = Math.floor(position / columnCount);
    if (rows !== undefined && (row < rows.start || row >= rows.end)) {
      continue;
    }
    const path = findPiecePath(
      findZukanPieceShape(position, problemCount, problemCount, columnCount),
    );
    const place = {
      e: (position % columnCount) - area.left,
      f: row - area.top,
    };
    grooves.addPath(path, place);
    if (layer === "sheet") {
      const color =
        colors[statuses[position] ?? "untouched"] ?? UNSOLVED_COLORS.untouched;
      let fill = fills.get(color);
      if (fill === undefined) {
        fill = new Path2D();
        fills.set(color, fill);
      }
      fill.addPath(path, place);
    }
  }
  context.setTransform(width / area.width, 0, 0, height / area.height, 0, 0);
  for (const [color, fill] of fills) {
    context.fillStyle = color;
    context.fill(fill);
  }
  context.lineWidth = ZUKAN_PIECE_GROOVE_WIDTH;
  context.lineJoin = "round";
  context.strokeStyle = GROOVE_COLOR;
  context.stroke(grooves);
  context.setTransform(1, 0, 0, 1, 0, 0);
}

/** Worker に渡すため、構造化複製できる値だけで持つ。 */
export type ZukanSheetRasterRequest = {
  statuses: readonly ZukanProblemStatus[];
  columnCount: number;
  area: ZukanSheetArea;
  widthPx: number;
  heightPx: number;
  layer: ZukanSheetLayer;
  colors: ZukanSheetColors;
};

export async function encodeZukanSheet(
  request: ZukanSheetRasterRequest,
): Promise<Blob | null> {
  const { widthPx, heightPx } = request;
  if (typeof OffscreenCanvas === "function") {
    const canvas = new OffscreenCanvas(widthPx, heightPx);
    const context = canvas.getContext("2d");
    if (context === null) return null;
    paintZukanSheet(
      context,
      request,
      request.area,
      request.layer,
      request.colors,
    );
    return canvas.convertToBlob({ type: "image/png" });
  }
  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  paintZukanSheet(
    context,
    request,
    request.area,
    request.layer,
    request.colors,
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

type RasterReply = { id: number; blob: Blob | null };

const MAX_RASTER_WORKER_COUNT = 3;

let rasterWorkers: Worker[] | null | undefined;
let nextRequestId = 0;
const pendingReplies = new Map<number, (blob: Blob | null) => void>();

function startRasterWorker(): Worker {
  const worker = new Worker(
    new URL("./zukan-sheet-raster-worker.ts", import.meta.url),
    { type: "module" },
  );
  worker.addEventListener("message", (event: MessageEvent<RasterReply>) => {
    const { id, blob } = event.data;
    pendingReplies.get(id)?.(blob);
    pendingReplies.delete(id);
  });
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

function encodeInWorker(
  workers: readonly Worker[],
  request: ZukanSheetRasterRequest,
): Promise<Blob | null> {
  const id = nextRequestId++;
  return new Promise((resolve) => {
    pendingReplies.set(id, resolve);
    // 全ゲームの絵を早く揃えるため、複数の Worker に分けて描く。
    workers[id % workers.length]?.postMessage({ id, request });
  });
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
  layer: ZukanSheetLayer,
): Promise<ZukanSheetPicture | null> {
  const request: ZukanSheetRasterRequest = {
    statuses: preview.statuses,
    columnCount: preview.columnCount,
    area,
    widthPx,
    heightPx,
    layer,
    colors: readZukanSheetColors(preview.statuses),
  };
  const workers = findRasterWorkers();
  let blob = workers === null ? null : await encodeInWorker(workers, request);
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
