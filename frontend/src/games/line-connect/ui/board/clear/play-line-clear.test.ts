import { playLineConnectClear } from "@/games/line-connect/ui/board/clear/play-line-clear";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/LineConnectFigure";

const svgNamespace = "http://www.w3.org/2000/svg";

function createFigure(): SVGSVGElement {
  const figure = document.createElementNS(svgNamespace, "svg");
  for (const attribute of [
    lineConnectFigureParts.clearTrace,
    lineConnectFigureParts.clearTrace,
    lineConnectFigureParts.terminal,
  ]) {
    const part = document.createElementNS(svgNamespace, "g");
    part.setAttribute(attribute, "0");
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

  test("線を順にたどり、最後の線をたどり終えてから丸を動かすこと", () => {
    playLineConnectClear(createFigure(), onFinished);
    const timings = animate.mock.calls.map(([, timing]) => timing);
    const [first, second, terminal] = timings;

    expect(timings).toHaveLength(3);
    expect(second.delay).toBeGreaterThan(first.delay);
    expect(terminal.delay).toBe(second.delay + second.duration);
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
