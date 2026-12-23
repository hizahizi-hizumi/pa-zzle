import {
  type RefObject,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  rasterizeZukanSheet,
  readZukanSheetPixelRatio,
  type ZukanSheetArea,
  type ZukanSheetPicture,
} from "@/features/zukan/ui/zukan-sheet-preview";
import { orderFromSelected } from "@/views/PuzzleSelectionView/carousel-order";
import type { GameSelectionSheetPreview } from "@/views/PuzzleSelectionView/GameSelectionGallery/game-selection-sheet-preview";

/** 台紙を見せる窓の大きさ。`maxHeight` は、窓がいちばん縦に長いときの高さ。 */
type PaperSize = { width: number; maxHeight: number; pixelRatio: number };

export function findFramedSheetOffsetPx(
  preview: Pick<
    GameSelectionSheetPreview,
    "columnCount" | "rowCount" | "firstRow"
  >,
  width: number,
  height: number,
): number {
  const squareSize = width / preview.columnCount;
  return Math.max(
    0,
    Math.min(
      preview.firstRow * squareSize,
      squareSize * preview.rowCount - height,
    ),
  );
}

function toSheetArea(
  preview: GameSelectionSheetPreview,
  width: number,
  height: number,
): ZukanSheetArea {
  const squareSize = width / preview.columnCount;
  const offset = findFramedSheetOffsetPx(preview, width, height);
  return {
    left: 0,
    top: offset / squareSize,
    width: preview.columnCount,
    height: height / squareSize,
  };
}

type CachedPicture = {
  key: string;
  picture: ZukanSheetPicture;
};

// パズル選択へ戻るたびに描き直さないよう、ゲームごとに最後に描いた絵をアプリが開いている間持っておく。
let cachedPictures: ReadonlyMap<string, CachedPicture> = new Map();
const cacheListeners = new Set<() => void>();

function storePicture(gameId: string, drawn: CachedPicture): void {
  cachedPictures.get(gameId)?.picture.release();
  cachedPictures = new Map(cachedPictures).set(gameId, drawn);
  for (const listener of cacheListeners) listener();
}

function subscribeCachedPictures(onChange: () => void): () => void {
  cacheListeners.add(onChange);
  return () => cacheListeners.delete(onChange);
}

function getCachedPictures(): ReadonlyMap<string, CachedPicture> {
  return cachedPictures;
}

function findPictureKey(
  preview: GameSelectionSheetPreview,
  size: PaperSize,
): string {
  return `${size.width}x${size.maxHeight}@${size.pixelRatio}:${preview.difficulty}:${preview.appearanceKey}`;
}

async function drawPicture(
  preview: GameSelectionSheetPreview,
  size: PaperSize,
): Promise<CachedPicture | null> {
  const { width, maxHeight, pixelRatio } = size;
  const height = Math.min(
    maxHeight,
    (width / preview.columnCount) * preview.rowCount,
  );
  const picture = await rasterizeZukanSheet(
    preview,
    toSheetArea(preview, width, height),
    Math.round(width * pixelRatio),
    Math.round(height * pixelRatio),
  );
  return picture === null
    ? null
    : { key: findPictureKey(preview, size), picture };
}

const latestRequestedKeys = new Map<string, string>();

function requestPicture(
  preview: GameSelectionSheetPreview,
  size: PaperSize,
): void {
  const key = findPictureKey(preview, size);
  if (latestRequestedKeys.get(preview.gameId) === key) return;
  // キャッシュ済みの絵に戻った場合も、それより前に始めた非同期描画の結果を捨てられるようにする。
  latestRequestedKeys.set(preview.gameId, key);
  if (cachedPictures.get(preview.gameId)?.key === key) return;
  void drawPicture(preview, size).then((drawn) => {
    const isLatest = latestRequestedKeys.get(preview.gameId) === key;
    if (drawn === null) {
      if (isLatest) latestRequestedKeys.delete(preview.gameId);
      return;
    }
    if (!isLatest) {
      drawn.picture.release();
      return;
    }
    storePicture(preview.gameId, drawn);
  });
}

function readPaperSize(scroller: HTMLElement | null): PaperSize | null {
  const paper = scroller?.querySelector(".game-selection__paper");
  const frameWindow = paper?.parentElement;
  const mount = frameWindow?.parentElement;
  if (!paper || !frameWindow || !mount) return null;
  const { width, height } = paper.getBoundingClientRect();
  if (width === 0 || height === 0) return null;
  const windowEdges = frameWindow.getBoundingClientRect().height - height;
  return {
    width,
    maxHeight: mount.getBoundingClientRect().height - windowEdges,
    pixelRatio: readZukanSheetPixelRatio(),
  };
}

function readCurrentPictures(
  cache: ReadonlyMap<string, CachedPicture>,
  previews: readonly (GameSelectionSheetPreview | undefined)[],
  size: PaperSize | null,
): ReadonlyMap<string, string> {
  const current = new Map<string, string>();
  if (size === null) return current;
  for (const preview of previews) {
    if (preview === undefined) continue;
    const cached = cache.get(preview.gameId);
    if (cached?.key === findPictureKey(preview, size)) {
      current.set(preview.gameId, cached.picture.url);
    }
  }
  return current;
}

export function useFramedSheetPictures(
  scrollerRef: RefObject<HTMLDivElement | null>,
  previews: readonly (GameSelectionSheetPreview | undefined)[],
  selectedIndex: number,
): ReadonlyMap<string, string> {
  const [size, setSize] = useState<PaperSize | null>(null);
  const cache = useSyncExternalStore(
    subscribeCachedPictures,
    getCachedPictures,
  );

  useEffect(() => {
    function measure() {
      const next = readPaperSize(scrollerRef.current);
      setSize((current) =>
        current !== null &&
        next !== null &&
        current.width === next.width &&
        current.maxHeight === next.maxHeight &&
        current.pixelRatio === next.pixelRatio
          ? current
          : next,
      );
    }
    measure();
    window.addEventListener("resize", measure);
    const scroller = scrollerRef.current;
    const observer =
      typeof ResizeObserver === "function" && scroller !== null
        ? new ResizeObserver(measure)
        : null;
    if (scroller !== null) observer?.observe(scroller);
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [scrollerRef]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 選んでいるゲームが変わっても、描き直しはしない。描き始める順だけに使う。
  useEffect(() => {
    if (size === null) return;
    // 送っている間に通り過ぎる額が空白にならないよう、選んでいる額の近くから描く。
    for (const preview of orderFromSelected(previews, selectedIndex)) {
      if (preview !== undefined) requestPicture(preview, size);
    }
  }, [previews, size]);

  return useMemo(
    () => readCurrentPictures(cache, previews, size),
    [cache, previews, size],
  );
}

export const _private = { requestPicture, getCachedPictures };
