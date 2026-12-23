import {
  getLightDurationMs,
  playLoopClear,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";

describe("getLightDurationMs", () => {
  test.each([
    ["短い輪でも光を目で追える長さ", 6, 700],
    ["輪の長さに合わせた長さ", 40, 1_120],
    ["長い輪でも待たせない長さ", 90, 1_300],
  ])("%s にすること", (_, lineCount, expected) => {
    const durationMs = getLightDurationMs(lineCount);

    expect(durationMs).toBe(expected);
  });
});

describe("playLoopClear", () => {
  const finish = vi.fn();
  let currentTime: number;
  let skip: () => void;

  beforeEach(() => {
    finish.mockClear();
    const figure = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    const cloth = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "circle",
    );
    cloth.setAttribute("data-cloth", "");
    cloth.animate = () =>
      ({
        get currentTime() {
          return currentTime;
        },
        finished: new Promise(() => {}),
        finish,
        cancel: vi.fn(),
      }) as unknown as Animation;
    figure.append(cloth);
    ({ skip } = playLoopClear(figure, 10, vi.fn()));
  });

  test("途中で飛ばすと、完成した姿まで進めること", () => {
    currentTime = 600;

    skip();

    expect(finish).toHaveBeenCalledOnce();
  });

  test("始まってすぐは、続けて押した2回目とみなして飛ばさないこと", () => {
    currentTime = 200;

    skip();

    expect(finish).not.toHaveBeenCalled();
  });
});
