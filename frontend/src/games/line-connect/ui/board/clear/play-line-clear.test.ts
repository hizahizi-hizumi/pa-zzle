import {
  type LineConnectClearPlayback,
  playLineConnectClear,
} from "@/games/line-connect/ui/board/clear/play-line-clear";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

const svgNamespace = "http://www.w3.org/2000/svg";

function createFigure(): SVGSVGElement {
  const figure = document.createElementNS(svgNamespace, "svg");
  for (const [attribute, value, order] of [
    [lineConnectFigureParts.clearCell, "1", "0"],
    [lineConnectFigureParts.clearCell, "1", "0.5"],
    [lineConnectFigureParts.clearHem, "", "0"],
    [lineConnectFigureParts.clearHem, "", "0.9"],
    [lineConnectFigureParts.terminal, "0", ""],
  ] as const) {
    const part = document.createElementNS(svgNamespace, "g");
    part.setAttribute(attribute, value);
    part.setAttribute("data-order", order);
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

  test("線の道筋の順に布を仕上げ、縁の目の間を縫い閉じてからボタンを動かすこと", () => {
    playLineConnectClear(createFigure(), onFinished);
    const timings = animate.mock.calls.map(([, timing]) => timing);
    const [firstCell, secondCell, firstHem, lastHem, terminal] = timings;

    expect(timings).toHaveLength(5);
    expect(secondCell.delay).toBeGreaterThan(firstCell.delay);
    expect(firstHem.delay).toBeGreaterThan(secondCell.delay);
    expect(lastHem.delay).toBeGreaterThan(firstHem.delay);
    expect(terminal.delay).toBeGreaterThanOrEqual(
      lastHem.delay + lastHem.duration,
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
