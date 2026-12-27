import {
  _private,
  prepareZukanSheetBitmap,
} from "@/features/zukan/ui/zukan-sheet-preview";

const { listPiecesInArea } = _private;

// Worker はモジュールの中で使い回されるので、最初に起動したものをテストの間で共有する。
let startedWorkers: { reply: (id: number) => void }[] | undefined;
let lastRequestId = 0;

describe("listPiecesInArea", () => {
  const problemCount = 23;
  const columnCount = 5;

  test("範囲の行と列に、タブがはみ出してくる外側の1マスずつを加えたピースを番号の順に返すこと", () => {
    const positions = listPiecesInArea(problemCount, columnCount, {
      left: 2,
      top: 2,
      width: 1,
      height: 1,
    });

    expect(positions).toEqual([6, 7, 8, 11, 12, 13, 16, 17, 18]);
  });

  test("台紙の外と、末尾の問題より後のマスを含めないこと", () => {
    const positions = listPiecesInArea(problemCount, columnCount, {
      left: 0,
      top: 3.5,
      width: 5,
      height: 2,
    });

    expect(positions).toEqual([
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22,
    ]);
  });
});

describe("prepareZukanSheetBitmap", () => {
  const request = {
    statuses: [],
    columnCount: 1,
    area: { left: 0, top: 0, width: 1, height: 1 },
    widthPx: 1,
    heightPx: 1,
    colors: {},
  };
  const drawnHere = { close: vi.fn() } as unknown as ImageBitmap;
  const drawnInWorker = { close: vi.fn() } as unknown as ImageBitmap;
  const onReady = vi.fn();
  let replyFromWorker: () => Promise<void>;

  beforeEach(() => {
    vi.clearAllMocks();
    const workers: { reply: (id: number) => void }[] = [];
    vi.stubGlobal(
      "Path2D",
      class {
        addPath() {}
      },
    );
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () =>
          new Proxy(
            {},
            { get: () => () => ({ addColorStop() {} }), set: () => true },
          );
        transferToImageBitmap = () => drawnHere;
      },
    );
    vi.stubGlobal(
      "Worker",
      class {
        listener: (event: { data: unknown }) => void = () => {};
        constructor() {
          workers.push({
            reply: (id) =>
              this.listener({ data: { id, picture: drawnInWorker } }),
          });
        }
        addEventListener(type: string, listener: () => void) {
          if (type === "message") this.listener = listener;
        }
        postMessage({ id }: { id: number }) {
          lastRequestId = id;
        }
        terminate() {}
      },
    );
    replyFromWorker = async () => {
      startedWorkers ??= workers;
      startedWorkers[0]?.reply(lastRequestId);
      await Promise.resolve();
    };
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("Worker が描き終えた画像を渡すこと", async () => {
    prepareZukanSheetBitmap(request, onReady);
    await replyFromWorker();

    expect(onReady).toHaveBeenCalledExactlyOnceWith(drawnInWorker);
  });

  test("取り消した後に届いた画像は、渡さずに手放すこと", async () => {
    const preparation = prepareZukanSheetBitmap(request, onReady);
    preparation.cancel();
    await replyFromWorker();

    expect(onReady).not.toHaveBeenCalled();
    expect(drawnInWorker.close).toHaveBeenCalledOnce();
  });

  test("待たずに描くよう頼むとその場で一度だけ渡し、後から届いた画像は手放すこと", async () => {
    const preparation = prepareZukanSheetBitmap(request, onReady);
    preparation.finish();
    await replyFromWorker();

    expect(onReady).toHaveBeenCalledExactlyOnceWith(drawnHere);
    expect(drawnInWorker.close).toHaveBeenCalledOnce();
  });
});
