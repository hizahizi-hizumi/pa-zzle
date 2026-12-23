import {
  drawZukanSheetBitmap,
  encodeZukanSheet,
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

async function draw({
  request,
  output,
}: ZukanSheetRasterJob): Promise<ZukanSheetRasterReply["picture"]> {
  return output === "bitmap"
    ? drawZukanSheetBitmap(request)
    : encodeZukanSheet(request);
}

scope.addEventListener("message", (event) => {
  const { id } = event.data;
  draw(event.data).then(
    (picture) =>
      scope.postMessage(
        { id, picture },
        picture === null || picture instanceof Blob ? [] : [picture],
      ),
    () => scope.postMessage({ id, picture: null }),
  );
});
