import { useLayoutEffect, useMemo, useRef } from "react";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import {
  copyHandedZukanSheet,
  handOverZukanSheet,
  type ZukanSheetPicturePart,
} from "@/features/zukan/ui/zukan-sheet-handover";
import {
  limitZukanSheetPixelRatio,
  prepareZukanSheetBitmap,
  readZukanSheetColors,
  readZukanSheetPixelRatio,
  showZukanSheetBitmap,
  type ZukanSheetColors,
  type ZukanSheetDrawing,
  type ZukanSheetPlacement,
  type ZukanSheetPreparation,
} from "@/features/zukan/ui/zukan-sheet-preview";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";
import type { DifficultyLevel } from "@/games/difficulty";

type ZukanSheetBoardProps = {
  difficulty: DifficultyLevel;
  statuses: readonly ZukanProblemStatus[];
  columnCount: number;
  placement: ZukanSheetPlacement;
  isFilteredOut: boolean;
};

type Size = { widthPx: number; heightPx: number };
type Painted = Size & {
  difficulty: DifficultyLevel;
  drawing: ZukanSheetDrawing;
  patches: readonly ZukanSheetPicturePart[];
};

/** 重ねた絵がこれより増えたら、全体を描き直してまとめる。 */
const MAX_PATCH_COUNT = 24;
/** ピースの出っ張りと影が、マスの外へ出る幅。 */
const PIECE_REACH = 0.45;

function listChangedPositions(
  painted: ZukanSheetDrawing,
  next: ZukanSheetDrawing,
): number[] | null {
  if (
    painted.columnCount !== next.columnCount ||
    painted.placement !== next.placement ||
    painted.statuses.length !== next.statuses.length
  ) {
    return null;
  }
  return next.statuses.flatMap((status, position) =>
    status === painted.statuses[position] ? [] : [position],
  );
}

/** `position` のマスとその周りの、台紙の画素の上での範囲。下の絵との境目に線が出ないよう、画素の境目で切る。 */
function findPatchBounds(
  { statuses, columnCount }: ZukanSheetDrawing,
  position: number,
  { widthPx, heightPx }: Size,
) {
  const squareWidth = widthPx / columnCount;
  const squareHeight = heightPx / Math.ceil(statuses.length / columnCount);
  const column = position % columnCount;
  const row = Math.floor(position / columnCount);
  const left = Math.max(0, Math.floor((column - PIECE_REACH) * squareWidth));
  const top = Math.max(0, Math.floor((row - PIECE_REACH) * squareHeight));
  const right = Math.min(
    widthPx,
    Math.ceil((column + 1 + PIECE_REACH) * squareWidth),
  );
  const bottom = Math.min(
    heightPx,
    Math.ceil((row + 1 + PIECE_REACH) * squareHeight),
  );
  return {
    left,
    top,
    width: right - left,
    height: bottom - top,
    squareWidth,
    squareHeight,
  };
}

/**
 * `position` のマスとその周りだけを描いた、台紙の絵に重ねる小さな絵を作る。
 * はまる瞬間の動きを途切れさせないよう Worker で描くので、描き上がるまでは何も見えない。重なる順は、描き上がる順によらず、重ねた順になる。
 */
function createPatch(
  drawing: ZukanSheetDrawing,
  position: number,
  size: Size,
  colors: ZukanSheetColors,
): ZukanSheetPicturePart {
  const { left, top, width, height, squareWidth, squareHeight } =
    findPatchBounds(drawing, position, size);
  const canvas = document.createElement("canvas");
  const patch = {
    canvas,
    left: left / size.widthPx,
    top: top / size.heightPx,
    width: width / size.widthPx,
    height: height / size.heightPx,
  };
  Object.assign(canvas.style, {
    position: "absolute",
    left: toPercent(patch.left),
    top: toPercent(patch.top),
    width: toPercent(patch.width),
    height: toPercent(patch.height),
  });
  prepareZukanSheetBitmap(
    {
      ...drawing,
      area: {
        left: left / squareWidth,
        top: top / squareHeight,
        width: width / squareWidth,
        height: height / squareHeight,
      },
      widthPx: width,
      heightPx: height,
      colors,
      groundColor: ZUKAN_SHEET_MATERIAL.boardColor,
    },
    (picture) => showZukanSheetBitmap(canvas, picture),
  );
  return patch;
}

function toPercent(ratio: number): string {
  return `${ratio * 100}%`;
}

/** 台紙の絵。マスを1つずつ要素で組むと、画面を開くときとピースがはまるときに動きが途切れるので、1枚の絵にする。 */
export function ZukanSheetBoard({
  difficulty,
  statuses,
  columnCount,
  placement,
  isFilteredOut,
}: ZukanSheetBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const patchesRef = useRef<HTMLDivElement>(null);
  const paintedRef = useRef<Painted | null>(null);
  const hasRequestedRef = useRef(false);
  const rowCount = Math.ceil(statuses.length / columnCount);
  const drawing = useMemo(
    () => ({ statuses, columnCount, placement }),
    [statuses, columnCount, placement],
  );

  useLayoutEffect(() => {
    let preparation: ZukanSheetPreparation | undefined;

    function paint() {
      const canvas = canvasRef.current;
      const patches = patchesRef.current;
      if (canvas === null || patches === null) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const ratio = limitZukanSheetPixelRatio(
        readZukanSheetPixelRatio(),
        width,
        height,
      );
      const size = {
        widthPx: Math.round(width * ratio),
        heightPx: Math.round(height * ratio),
      };
      const colors = readZukanSheetColors(drawing.statuses);
      const painted = paintedRef.current;
      const changed =
        painted?.widthPx === size.widthPx && painted.difficulty === difficulty
          ? listChangedPositions(painted.drawing, drawing)
          : null;
      preparation?.cancel();
      // 1マス変わるたびに全体の絵を渡し直すと、ピースがはまる瞬間に動きが途切れるので、変わった所だけを重ねる。
      if (
        painted !== null &&
        changed !== null &&
        painted.patches.length + changed.length <= MAX_PATCH_COUNT
      ) {
        const added = changed.map((position) =>
          createPatch(drawing, position, size, colors),
        );
        patches.append(...added.map(({ canvas }) => canvas));
        paintedRef.current = {
          ...size,
          difficulty,
          drawing,
          patches: [...painted.patches, ...added],
        };
        return;
      }

      // 描き上がるまで台紙が空に見えないよう、前にこの台紙を閉じたときの絵があれば、先に見せる。
      if (painted === null) {
        const handed = copyHandedZukanSheet(
          drawing,
          size.widthPx,
          size.heightPx,
        );
        if (handed !== null) showZukanSheetBitmap(canvas, handed);
      }
      preparation = prepareZukanSheetBitmap(
        {
          ...drawing,
          ...size,
          area: { left: 0, top: 0, width: columnCount, height: rowCount },
          colors,
        },
        (picture) => {
          showZukanSheetBitmap(canvas, picture);
          patches.replaceChildren();
          paintedRef.current = { ...size, difficulty, drawing, patches: [] };
        },
      );
      const isFirstPaintInterrupted =
        painted === null && hasRequestedRef.current;
      hasRequestedRef.current = true;
      // 最初の絵ができる前にピースがはまり続けると、取り消しと頼み直しが続いて台紙が空のままになる。
      // 前の台紙の絵が残ったまま別のマスを押せると、見えている問題と違う問題が開くので、待たずに替える。
      if (
        isFirstPaintInterrupted ||
        (painted !== null && changed === null && painted.drawing !== drawing)
      ) {
        preparation.finish();
      }
    }
    paint();
    window.addEventListener("resize", paint);
    return () => {
      preparation?.cancel();
      window.removeEventListener("resize", paint);
    };
  }, [difficulty, drawing, columnCount, rowCount]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      const painted = paintedRef.current;
      if (canvas === null || painted === null) return;
      handOverZukanSheet({
        drawing: painted.drawing,
        parts: [
          { canvas, left: 0, top: 0, width: 1, height: 1 },
          ...painted.patches,
        ],
      });
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-sheet-board=""
      className={`pointer-events-none absolute inset-x-0 ${isFilteredOut ? "bottom-0 opacity-30" : "top-0"}`}
      style={{ aspectRatio: `${columnCount} / ${rowCount}` }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <div ref={patchesRef} className="absolute inset-0" />
    </div>
  );
}

export const _private = { listChangedPositions };
