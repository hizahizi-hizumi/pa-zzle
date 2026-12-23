import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  createNecklaceGathering,
  getGatheringThreadPath,
  getPearlShineStartMs,
  playNecklaceClear,
} from "@/games/pearl-loop/ui/board/necklace-clear";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const board = parsePearlLoopBoard(["B.W.", "....", "...B"]);
const gathering = createNecklaceGathering(
  board,
  parsePearlLoopThreads(["┌──┐", "│・・│", "└──┘"]),
);
const pearlCells = gathering.cells.filter(
  (cell) => board.pearls[cell] !== null,
);

describe("getPearlShineStartMs", () => {
  test("真珠の数によらず、最初と最後の真珠を同じ時刻に照らすこと", () => {
    const starts = [3, 12].map((count) => [
      getPearlShineStartMs(0, count),
      getPearlShineStartMs(count - 1, count),
    ]);

    expect(starts[0]).toEqual(starts[1]);
  });
});

describe("playNecklaceClear", () => {
  let started: { part: string; delay: number }[];
  let progress: number;
  let frames: FrameRequestCallback[];
  let thread: SVGPathElement;
  let cancelAnimation: ReturnType<typeof vi.fn>;
  let cancel: () => void;

  function createPart(name: string, attribute: string, value: string) {
    const element = document.createElementNS(SVG_NAMESPACE, "g");
    element.setAttribute(attribute, value);
    element.animate = (_, options) => {
      const { delay = 0 } = options as KeyframeAnimationOptions;
      started.push({ part: `${name} ${value}`.trim(), delay });
      return {
        effect: { getComputedTiming: () => ({ progress }) },
        finished: new Promise(() => {}),
        cancel: cancelAnimation,
      } as unknown as Animation;
    };
    return element;
  }

  function drawNextFrame(): void {
    frames.pop()?.(0);
  }

  beforeEach(() => {
    started = [];
    progress = 0;
    frames = [];
    cancelAnimation = vi.fn();
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const figure = document.createElementNS(SVG_NAMESPACE, "svg");
    thread = document.createElementNS(SVG_NAMESPACE, "path");
    thread.setAttribute("data-necklace-thread", "true");
    figure.append(
      thread,
      createPart("布の線", "data-clear-fade", ""),
      ...pearlCells
        .toReversed()
        .flatMap((cell) => [
          createPart("集まる", "data-pearl", String(cell)),
          createPart("照る", "data-pearl-body", String(cell)),
        ]),
    );
    cancel = playNecklaceClear(figure, gathering, vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("布の線を消しながら真珠を首飾りの形へ集め、輪をたどった順に照らすこと", () => {
    const parts = started
      .toSorted((earlier, later) => earlier.delay - later.delay)
      .map(({ part }) => part);

    expect(parts).toEqual([
      "布の線",
      ...pearlCells.map((cell) => `集まる ${cell}`),
      ...pearlCells.map((cell) => `照る ${cell}`),
    ]);
  });

  test("糸を、真珠の動きと同じ進み具合で描くこと", () => {
    const paths = [0, 0.5, 1].map(function drawAt(ratio) {
      progress = ratio;
      drawNextFrame();
      return thread.getAttribute("d");
    });

    expect(paths).toEqual(
      [0, 0.5, 1].map((ratio) => getGatheringThreadPath(gathering, ratio)),
    );
    expect(frames).toEqual([]);
  });

  test("途中で打ち切ると、動きを止め、糸を首飾りの形で終えること", () => {
    progress = 0.5;
    drawNextFrame();

    cancel();
    const path = thread.getAttribute("d");

    expect(path).toBe(getGatheringThreadPath(gathering, 1));
    expect(cancelAnimation).toHaveBeenCalledTimes(started.length);
  });
});
