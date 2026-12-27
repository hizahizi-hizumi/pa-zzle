import { useLayoutEffect, useRef } from "react";
import { copyHandedZukanSheet } from "@/features/zukan/ui/zukan-sheet-handover";
import { estimateZukanSheetWidthPx } from "@/features/zukan/ui/zukan-sheet-layout";
import {
  limitZukanSheetPixelRatio,
  prepareZukanSheetBitmap,
  readZukanSheetColors,
  readZukanSheetPixelRatio,
  showZukanSheetBitmap,
  type ZukanSheetPreparation,
} from "@/features/zukan/ui/zukan-sheet-preview";
import type { GameSelectionSheetPreview } from "@/views/PuzzleSelectionView/GameSelectionGallery/game-selection-sheet-preview";

type FramedSheetCanvasProps = {
  preview: GameSelectionSheetPreview;
};

/**
 * 描く細かさ。台紙の絵は、額からゲームのホームへ寄る動きで、ゲームのホームの台紙の大きさまで引き伸ばされるので、寄り切ってもぼやけない細かさで描く。
 */
function findPixelRatio(width: number, height: number): number {
  const deviceRatio = readZukanSheetPixelRatio();
  const zoom = Math.max(
    1,
    estimateZukanSheetWidthPx(window.innerWidth) / width,
  );
  return limitZukanSheetPixelRatio(deviceRatio * zoom, width, height);
}

// ゲームのホームへ入る動きは額の中の台紙の全体を寄せるので、入る前に、まだ見せていない絵を描き終える。
const waitingPreparations = new Set<ZukanSheetPreparation>();

export function finishFramedSheetPaints(): void {
  for (const { finish } of waitingPreparations) finish();
}

export function FramedSheetCanvas({ preview }: FramedSheetCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    let preparation: ZukanSheetPreparation | undefined;
    function stopPreparing() {
      if (preparation === undefined) return;
      preparation.cancel();
      waitingPreparations.delete(preparation);
      delete canvas?.dataset.sheetPainting;
    }
    function paint() {
      if (canvas === null) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const ratio = findPixelRatio(width, height);
      const widthPx = Math.round(width * ratio);
      const heightPx = Math.round(height * ratio);
      // ゲームのホームから戻る動きは額の中の台紙の全体を写すので、描き上がるまでは、直前まで見せていた絵を見せる。
      const handed = copyHandedZukanSheet(preview, widthPx, heightPx);
      if (handed !== null) showZukanSheetBitmap(canvas, handed);
      stopPreparing();
      canvas.dataset.sheetPainting = "";
      preparation = prepareZukanSheetBitmap(
        {
          statuses: preview.statuses,
          columnCount: preview.columnCount,
          area: {
            left: 0,
            top: 0,
            width: preview.columnCount,
            height: preview.rowCount,
          },
          widthPx,
          heightPx,
          colors: readZukanSheetColors(preview.statuses),
        },
        (picture) => {
          showZukanSheetBitmap(canvas, picture);
          delete canvas.dataset.sheetPainting;
        },
      );
      waitingPreparations.add(preparation);
    }
    paint();
    window.addEventListener("resize", paint);
    return () => {
      window.removeEventListener("resize", paint);
      stopPreparing();
    };
  }, [preview]);

  // 額を送って止まるたびに大きな絵を作り直すので、外れた額の画素を、回収を待たずに手放す。
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      if (canvas === null) return;
      canvas.width = 0;
      canvas.height = 0;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="game-selection__canvas"
      aria-hidden="true"
    />
  );
}
