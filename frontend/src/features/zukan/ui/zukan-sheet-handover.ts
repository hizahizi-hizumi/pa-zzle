import type {
  ZukanSheetDrawing,
  ZukanSheetPlacement,
} from "@/features/zukan/ui/zukan-sheet-preview";

/** 台紙の絵の一部。位置と大きさは台紙の幅と高さに対する割合。 */
export type ZukanSheetPicturePart = {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
  width: number;
  height: number;
};

/** 絞り込みで分けた台紙か。分けた台紙は、状態の並びが同じでもピースの形が違う。 */
function isSplit(placement: ZukanSheetPlacement | undefined): boolean {
  return (
    placement !== undefined && placement.matchedCount < placement.problemCount
  );
}

type HandedSheet = {
  drawing: ZukanSheetDrawing;
  parts: readonly ZukanSheetPicturePart[];
};

let handedSheet: HandedSheet | null = null;

/** 閉じる画面が見せていた台紙の絵を、行き来した先の画面や、次にこの台紙を開く画面が、描き上げるまで見せられるよう渡す。 */
export function handOverZukanSheet(sheet: HandedSheet): void {
  handedSheet = sheet;
}

/** 渡された台紙が `drawing` と同じ中身なら、その絵を `widthPx`×`heightPx` に写して返す。 */
export function copyHandedZukanSheet(
  { statuses, columnCount, placement }: ZukanSheetDrawing,
  widthPx: number,
  heightPx: number,
): ImageBitmap | null {
  if (
    handedSheet === null ||
    isSplit(handedSheet.drawing.placement) ||
    isSplit(placement) ||
    handedSheet.drawing.columnCount !== columnCount ||
    handedSheet.drawing.statuses.length !== statuses.length ||
    handedSheet.drawing.statuses.some(
      (status, position) => status !== statuses[position],
    )
  ) {
    return null;
  }
  const copy = new OffscreenCanvas(widthPx, heightPx);
  const context = copy.getContext("2d");
  if (context === null) return null;
  for (const { canvas, left, top, width, height } of handedSheet.parts) {
    context.drawImage(
      canvas,
      left * widthPx,
      top * heightPx,
      width * widthPx,
      height * heightPx,
    );
  }
  return copy.transferToImageBitmap();
}
