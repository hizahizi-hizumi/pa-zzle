import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  _private,
  getPearlBounceStartMs,
  playPearlClear,
} from "@/games/pearl-loop/ui/board/play-pearl-clear";

const { followLoop, createLoopLightMotion } = _private;

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** 真珠は、輪をたどった順に 0・1・5・3。 */
const board = parsePearlLoopBoard(["BW.", "W.B"]);
const loopCells = [0, 1, 2, 5, 4, 3];

describe("getPearlBounceStartMs", () => {
  test("真珠の数によらず、最初と最後の真珠を同じ時刻に弾ませること", () => {
    const starts = [3, 12].map((count) => [
      getPearlBounceStartMs(0, count),
      getPearlBounceStartMs(count - 1, count),
    ]);

    expect(starts[0]).toEqual(starts[1]);
  });
});

describe("followLoop", () => {
  test.each([
    ["輪をたどる向きに引いた", { from: 1, to: 2 }, [2, 5, 4, 3, 0, 1]],
    ["輪をたどる向きと逆に引いた", { from: 5, to: 2 }, [2, 1, 0, 3, 4, 5]],
    ["輪の外の糸を引いた", { from: 7, to: 8 }, loopCells],
    ["何も引いていない", null, loopCells],
  ])("最後に%sときの、たどるマスの順を返すこと", (_, lastDrawn, expected) => {
    const followed = followLoop(loopCells, lastDrawn);

    expect(followed).toEqual(expected);
  });
});

describe("createLoopLightMotion", () => {
  /** 光っている範囲。輪の線の長さを 1 とし、線の始まりから測る。 */
  function measureLit(keyframe: Keyframe | undefined) {
    const length = Number(String(keyframe?.strokeDasharray).split(" ")[0]);
    const start = (3 - Number(keyframe?.strokeDashoffset)) % 1;
    return { start, length };
  }

  test.each([
    ["輪の線と同じ向き", { from: 1, to: 2 }, { start: 1.5 / 6, length: 3 / 6 }],
    ["輪の線と逆の向き", { from: 5, to: 2 }, { start: 5.5 / 6, length: 2 / 6 }],
  ])(
    "%sに引いたとき、弾む真珠に光を届かせながら輪を1周させること",
    (_, lastDrawn, litToSecondPearl) => {
      const { keyframes, durationMs } = createLoopLightMotion(
        board,
        loopCells,
        followLoop(loopCells, lastDrawn),
      );
      const [, , atSecondPearl] = keyframes;
      const lit = measureLit(atSecondPearl);

      expect(lit.length).toBeCloseTo(litToSecondPearl.length);
      expect(lit.start).toBeCloseTo(litToSecondPearl.start);
      expect(Number(atSecondPearl?.offset) * durationMs).toBeCloseTo(
        getPearlBounceStartMs(1, 4),
      );
      expect(measureLit(keyframes.at(-1)).length).toBe(1);
    },
  );
});

describe("playPearlClear", () => {
  let started: { part: string; delay: number }[];
  let cancelAnimation: ReturnType<typeof vi.fn>;
  let figure: SVGSVGElement;

  function createPart(name: string, attribute: string, value: string) {
    const element = document.createElementNS(SVG_NAMESPACE, "path");
    element.setAttribute(attribute, value);
    element.animate = (_, options) => {
      const { delay = 0 } = options as KeyframeAnimationOptions;
      started.push({ part: name, delay });
      return {
        finished: new Promise(() => {}),
        cancel: cancelAnimation,
      } as unknown as Animation;
    };
    return element;
  }

  function playClear(): () => void {
    return playPearlClear(figure, {
      board,
      loopCells,
      lastDrawn: { from: 1, to: 2 },
      onFinished: vi.fn(),
    });
  }

  beforeEach(() => {
    started = [];
    cancelAnimation = vi.fn();
    figure = document.createElementNS(SVG_NAMESPACE, "svg");
    figure.append(
      createPart("マスの点", "data-clear-fade", ""),
      ...[0, 1, 3, 5].map((cell) =>
        createPart(`真珠 ${cell}`, "data-pearl", String(cell)),
      ),
    );
  });

  test("マスの点を消してから、最後に引いた所から順に真珠を弾ませること", () => {
    playClear();
    const parts = started
      .toSorted((earlier, later) => earlier.delay - later.delay)
      .map(({ part }) => part);

    expect(parts).toEqual(["マスの点", "真珠 5", "真珠 3", "真珠 0", "真珠 1"]);
  });

  test("途中で打ち切ると、始めた動きを止めること", () => {
    const cancel = playClear();
    cancel();

    expect(cancelAnimation).toHaveBeenCalledTimes(started.length);
  });
});
