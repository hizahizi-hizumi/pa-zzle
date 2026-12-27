import {
  drawZukanSheetBitmap,
  type ZukanSheetRasterJob,
  type ZukanSheetRasterReply,
} from "@/features/zukan/ui/zukan-sheet-preview";

type WorkerScope = {
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<ZukanSheetRasterJob>) => void,
  ): void;
  postMessage(message: ZukanSheetRasterReply, transfer?: Transferable[]): void;
};

const scope = globalThis as unknown as WorkerScope;

function draw(request: ZukanSheetRasterJob["request"]): ImageBitmap | null {
  try {
    return drawZukanSheetBitmap(request);
  } catch {
    return null;
  }
}

scope.addEventListener("message", ({ data: { id, request } }) => {
  const picture = draw(request);
  scope.postMessage({ id, picture }, picture === null ? [] : [picture]);
});
