import {
  type LineConnectClearPlayback,
  playLineConnectClear,
} from "@/games/line-connect/ui/board/clear/play-line-clear";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

const svgNamespace = "http://www.w3.org/2000/svg";

function createFigure(): SVGSVGElement {
  const figure = document.createElementNS(svgNamespace, "svg");
  for (const [attribute, value] of [
    [lineConnectFigureParts.solvedThread, "0"],
    [lineConnectFigureParts.solvedThread, "1"],
    [lineConnectFigureParts.terminal, "0"],
  ] as const) {
    const part = document.createElementNS(svgNamespace, "g");
    part.setAttribute(attribute, value);
    figure.append(part);
  }
  return figure;
}

describe("playLineConnectClear", () => {
  const animate = vi.fn();
  const onFinished = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    animate.mockReset();
    onFinished.mockReset();
    animate.mockReturnValue({ finished: Promise.resolve(), cancel: vi.fn() });
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: animate,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  test("線を番号の順に動かし、全部の線が完成した姿になってから丸を動かすこと", () => {
    playLineConnectClear(createFigure(), onFinished);
    const timings = animate.mock.calls.map(([, timing]) => timing);
    const [firstLine, secondLine, terminal] = timings;

    expect(timings).toHaveLength(3);
    expect(secondLine.delay).toBeGreaterThan(firstLine.delay);
    expect(terminal.delay).toBeGreaterThanOrEqual(
      secondLine.delay + secondLine.duration,
    );
  });

  test("動きが終わった後の間を置いてから、終わりを知らせること", async () => {
    playLineConnectClear(createFigure(), onFinished);
    await vi.advanceTimersByTimeAsync(0);
    const finishedAtOnce = onFinished.mock.calls.length;
    await vi.runAllTimersAsync();

    expect(finishedAtOnce).toBe(0);
    expect(onFinished).toHaveBeenCalledOnce();
  });

  describe("演出の途中の場合", () => {
    const finish = vi.fn();
    let playedMs: number;
    let playback: LineConnectClearPlayback;

    beforeEach(() => {
      finish.mockClear();
      animate.mockImplementation((_, { delay, duration }) => ({
        // 先に終わった部品の時刻は、本物の動きと同じように止める。
        get currentTime() {
          return Math.min(playedMs, delay + duration);
        },
        finished: new Promise(() => {}),
        finish,
        cancel: vi.fn(),
      }));
      playback = playLineConnectClear(createFigure(), onFinished);
    });

    describe("先に終わった部品がある場合", () => {
      beforeEach(() => {
        playedMs = 1_000;
      });

      test("飛ばすと、全部の部品を仕上がった姿まで進めること", () => {
        const skipped = playback.skip();

        expect(skipped).toBe(true);
        expect(finish).toHaveBeenCalledTimes(animate.mock.calls.length);
      });
    });

    describe("始まってすぐの場合", () => {
      beforeEach(() => {
        playedMs = 200;
      });

      test("続けて押した2回目とみなして飛ばさないこと", () => {
        const skipped = playback.skip();

        expect(skipped).toBe(false);
        expect(finish).not.toHaveBeenCalled();
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    test("動かさずに間を置いて、終わりを知らせること", () => {
      playLineConnectClear(createFigure(), onFinished);
      vi.runAllTimers();

      expect(animate).not.toHaveBeenCalled();
      expect(onFinished).toHaveBeenCalledOnce();
    });
  });
});
