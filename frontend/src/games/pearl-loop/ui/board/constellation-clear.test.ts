import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  _private,
  getPearlTwinkleStartMs,
  playConstellationClear,
} from "@/games/pearl-loop/ui/board/constellation-clear";
import { getConstellationPath } from "@/games/pearl-loop/ui/board/constellation-lines";

const { listTwinklingPearls } = _private;

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** 真珠は、輪をたどった順に 0・1・5・3。 */
const board = parsePearlLoopBoard(["BW.", "W.B"]);
const loopCells = [0, 1, 2, 5, 4, 3];

describe("getPearlTwinkleStartMs", () => {
  test("真珠の数によらず、最初と最後の真珠を同じ時刻にまたたかせること", () => {
    const starts = [3, 12].map((count) => [
      getPearlTwinkleStartMs(0, count),
      getPearlTwinkleStartMs(count - 1, count),
    ]);

    expect(starts[0]).toEqual(starts[1]);
  });
});

describe("listTwinklingPearls", () => {
  test.each([
    ["輪をたどる向きに引いた", { from: 1, to: 2 }, [5, 3, 0, 1]],
    ["輪をたどる向きと逆に引いた", { from: 5, to: 2 }, [1, 0, 3, 5]],
    ["輪の外の糸を引いた", { from: 7, to: 8 }, [0, 1, 5, 3]],
    ["何も引いていない", null, [0, 1, 5, 3]],
  ])("最後に%sときの、またたく順を返すこと", (_, lastDrawn, expected) => {
    const pearls = listTwinklingPearls(board, loopCells, lastDrawn);

    expect(pearls).toEqual(expected);
  });
});

describe("playConstellationClear", () => {
  let started: { part: string; delay: number }[];
  let progress: number;
  let frames: FrameRequestCallback[];
  let line: Element;
  let cancelAnimation: ReturnType<typeof vi.fn>;
  let figure: SVGSVGElement;

  function createPart(name: string, attribute: string, value: string) {
    const element = document.createElementNS(SVG_NAMESPACE, "path");
    element.setAttribute(attribute, value);
    element.animate = (_, options) => {
      const { delay = 0 } = options as KeyframeAnimationOptions;
      started.push({ part: name, delay });
      return {
        effect: { getComputedTiming: () => ({ progress }) },
        finished: new Promise(() => {}),
        cancel: cancelAnimation,
      } as unknown as Animation;
    };
    return element;
  }

  function readLine() {
    return [line.getAttribute("d"), line.getAttribute("stroke-width")];
  }

  function playClear(): () => void {
    return playConstellationClear(figure, {
      board,
      loopCells,
      lastDrawn: { from: 1, to: 2 },
      lineShapes: {
        from: { gap: 0.2, width: 0.1 },
        to: { gap: 0.4, width: 0.05 },
      },
      onFinished: vi.fn(),
    });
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
    figure = document.createElementNS(SVG_NAMESPACE, "svg");
    line = createPart("線", "data-line", "");
    figure.append(
      line,
      createPart("マスの点", "data-clear-fade", ""),
      ...[0, 1, 3, 5].map((cell) =>
        createPart(`真珠 ${cell}`, "data-pearl", String(cell)),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("マスの点を消し、線を途切れさせてから、最後に引いた所から順に真珠をまたたかせること", () => {
    playClear();
    const parts = started
      .toSorted((earlier, later) => earlier.delay - later.delay)
      .map(({ part }) => part);

    expect(parts).toEqual([
      "マスの点",
      "線",
      "真珠 5",
      "真珠 3",
      "真珠 0",
      "真珠 1",
    ]);
  });

  test("最後の1本が伸びている間は描き替えず、その後に線を細くしながら途切れさせること", () => {
    playClear();
    const shown = [0, 1].map(function drawAt(ratio) {
      progress = ratio;
      frames.pop()?.(0);
      return readLine();
    });

    expect(shown).toEqual([
      [null, null],
      [getConstellationPath(board, loopCells, 0.4), "0.05"],
    ]);
    expect(frames).toEqual([]);
  });

  test("途中で打ち切ると、始めた動きと、線を描き続ける次のコマを止めること", () => {
    const cancel = playClear();
    cancel();

    expect(cancelAnimation).toHaveBeenCalledTimes(started.length);
    expect(cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(frames.length);
  });
});
