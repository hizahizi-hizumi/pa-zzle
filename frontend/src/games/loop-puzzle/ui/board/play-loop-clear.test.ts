import {
  getFenceWaveDurationMs,
  loopClearParts,
  playLoopClear,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";

describe("getFenceWaveDurationMs", () => {
  test.each([
    ["短い輪でも波を目で追える長さ", 6, 600],
    ["輪の長さに合わせた長さ", 40, 960],
    ["長い輪でも待たせない長さ", 90, 1_050],
  ])("%s にすること", (_, sectionCount, expected) => {
    const durationMs = getFenceWaveDurationMs(sectionCount);

    expect(durationMs).toBe(expected);
  });
});

describe("playLoopClear", () => {
  const FENCE_HOP_MS = 260;
  const finish = vi.fn();
  let currentTime: number;
  let started: { name: string; delay: number }[];
  let skip: () => void;

  /** `endsAt` を過ぎると、本物の動きと同じように時刻が止まる部品。 */
  function createPart(
    part: string,
    order: string,
    endsAt = Number.POSITIVE_INFINITY,
  ): SVGElement {
    const element = document.createElementNS("http://www.w3.org/2000/svg", "g");
    element.setAttribute(part, order);
    element.animate = (_, options) => {
      const { delay = 0 } = options as KeyframeAnimationOptions;
      started.push({ name: `${part}:${order}`, delay });
      return {
        get currentTime() {
          return Math.min(currentTime, endsAt);
        },
        finished: new Promise(() => {}),
        finish,
        cancel: vi.fn(),
      } as unknown as Animation;
    };
    return element;
  }

  beforeEach(() => {
    finish.mockClear();
    started = [];
    const figure = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    figure.append(
      createPart(loopClearParts.loopOrder, "1", FENCE_HOP_MS),
      createPart(loopClearParts.loopOrder, "0", FENCE_HOP_MS),
      createPart(loopClearParts.lushGrass, ""),
      createPart(loopClearParts.sheep, "0"),
    );
    ({ skip } = playLoopClear(figure, 2, vi.fn()));
  });

  test("閉じた所の柵から順に跳ね、草が広がり、羊が入ること", () => {
    const names = started
      .toSorted((earlier, later) => earlier.delay - later.delay)
      .map(({ name }) => name);

    expect(names).toEqual([
      "data-loop-order:0",
      "data-loop-order:1",
      "data-lush-grass:",
      "data-sheep:0",
    ]);
  });

  test("先に跳ね終えた柵があっても、途中で飛ばすと、全部の部品を完成した姿まで進めること", () => {
    currentTime = 600;

    skip();

    expect(finish).toHaveBeenCalledTimes(started.length);
  });

  test("始まってすぐは、続けて押した2回目とみなして飛ばさないこと", () => {
    currentTime = 200;

    skip();

    expect(finish).not.toHaveBeenCalled();
  });
});
