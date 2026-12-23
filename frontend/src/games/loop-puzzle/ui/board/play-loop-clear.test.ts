import {
  getFenceWaveDurationMs,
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
  const finish = vi.fn();
  let currentTime: number;
  let skip: () => void;

  beforeEach(() => {
    finish.mockClear();
    const figure = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    const grass = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "circle",
    );
    grass.setAttribute("data-lush-grass", "");
    grass.animate = () =>
      ({
        get currentTime() {
          return currentTime;
        },
        finished: new Promise(() => {}),
        finish,
        cancel: vi.fn(),
      }) as unknown as Animation;
    figure.append(grass);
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
