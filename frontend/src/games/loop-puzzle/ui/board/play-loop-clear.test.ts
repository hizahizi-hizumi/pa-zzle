import {
  getLoopWaveDurationMs,
  loopClearParts,
  playLoopClear,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";

describe("getLoopWaveDurationMs", () => {
  test.each([
    ["短い輪でも波を目で追える長さ", 6, 600],
    ["輪の長さに合わせた長さ", 40, 960],
    ["長い輪でも待たせない長さ", 90, 1_050],
  ])("%s にすること", (_, lineCount, expected) => {
    const durationMs = getLoopWaveDurationMs(lineCount);

    expect(durationMs).toBe(expected);
  });
});

describe("playLoopClear", () => {
  const SWELL_ENDS_AT_MS = 500;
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
      createPart(loopClearParts.swell, "1", SWELL_ENDS_AT_MS),
      createPart(loopClearParts.swell, "0", SWELL_ENDS_AT_MS),
      createPart(loopClearParts.enclosure, ""),
    );
    ({ skip } = playLoopClear(figure, 26, vi.fn()));
  });

  test("輪の線が少しずつ太くなった後に、輪の中が明るくなること", () => {
    const names = started
      .toSorted((earlier, later) => earlier.delay - later.delay)
      .map(({ name }) => name);

    expect(names).toEqual([
      "data-loop-swell:0",
      "data-loop-swell:1",
      "data-loop-enclosure:",
    ]);
  });

  test("先に戻り終えた線があっても、途中で飛ばすと、全部の部品を完成した姿まで進めること", () => {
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
