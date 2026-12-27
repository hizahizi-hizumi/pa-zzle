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
  const CLUE_ENDS_AT_MS = 120;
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
      createPart(loopClearParts.enclosure, ""),
      createPart(loopClearParts.clue, "0.5"),
      createPart(loopClearParts.clue, "0", CLUE_ENDS_AT_MS),
    );
    ({ skip } = playLoopClear(figure, 26, vi.fn()));
  });

  test("輪の中の数字を、塗りが着くのに合わせて替えること", () => {
    const delays = Object.fromEntries(
      started.map(({ name, delay }) => [name, delay]),
    );

    expect(delays).toEqual({
      "data-loop-enclosure:": 0,
      "data-loop-clue:0": 0,
      "data-loop-clue:0.5": 312,
    });
  });

  test("先に替わり終えた数字があっても、途中で飛ばすと、全部の部品を完成した姿まで進めること", () => {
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
