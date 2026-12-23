import { playLineConnectClear } from "@/games/line-connect/ui/board/clear/play-line-clear";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

const svgNamespace = "http://www.w3.org/2000/svg";

function createFigure(): SVGSVGElement {
  const figure = document.createElementNS(svgNamespace, "svg");
  for (const [attribute, value, order] of [
    [lineConnectFigureParts.clearCell, "1", "0"],
    [lineConnectFigureParts.clearCell, "1", "0.5"],
    [lineConnectFigureParts.clearTrace, "0", ""],
    [lineConnectFigureParts.clearTrace, "1", ""],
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

  test("線の道筋の順にマスを埋め、全部の線を埋め終えてからボタンを動かすこと", () => {
    playLineConnectClear(createFigure(), onFinished);
    const timings = animate.mock.calls.map(([, timing]) => timing);
    const [firstCell, secondCell, firstTrace, secondTrace, terminal] = timings;

    expect(timings).toHaveLength(5);
    expect(secondCell.delay).toBeGreaterThan(firstCell.delay);
    expect(secondTrace.delay).toBeGreaterThan(firstTrace.delay);
    expect(terminal.delay).toBe(secondTrace.delay + secondTrace.duration);
  });

  test("動きが終わった後の間を置いてから、終わりを知らせること", async () => {
    playLineConnectClear(createFigure(), onFinished);
    await vi.advanceTimersByTimeAsync(0);
    const finishedAtOnce = onFinished.mock.calls.length;
    await vi.runAllTimersAsync();

    expect(finishedAtOnce).toBe(0);
    expect(onFinished).toHaveBeenCalledOnce();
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
