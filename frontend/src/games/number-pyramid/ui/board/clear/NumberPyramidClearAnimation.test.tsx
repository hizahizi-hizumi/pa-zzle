import { cleanup, render } from "@testing-library/react";

import { NumberPyramidClearAnimation } from "@/games/number-pyramid/ui/board/clear/NumberPyramidClearAnimation";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
});

describe("NumberPyramidClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <NumberPyramidClearAnimation active={active} onComplete={onComplete}>
        {[2, 1, 1, 0, 0, 0].map((row, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
          <span key={index} data-pyramid-row={row}>
            <span data-pyramid-number="">{row}</span>
          </span>
        ))}
      </NumberPyramidClearAnimation>,
    );
  }

  beforeEach(() => {
    onComplete.mockClear();
    animate = vi.fn<Element["animate"]>(
      () =>
        ({
          cancel: vi.fn(),
          finished: new Promise(() => {}),
        }) as unknown as Animation,
    );
    Element.prototype.animate = animate;
  });

  test("完成したら、下の段から上の段へ順に数を弾ませること", () => {
    renderAnimation(true);

    const delays = animate.mock.contexts.map((number, call) => ({
      row: (number as Element).textContent,
      delay: Number(
        (animate.mock.calls[call]?.[1] as KeyframeAnimationOptions | undefined)
          ?.delay,
      ),
    }));
    const rowsInOrder = delays
      .toSorted((left, right) => left.delay - right.delay)
      .map(({ row }) => row);

    expect(rowsInOrder).toEqual(["0", "0", "0", "1", "1", "2"]);
  });

  test("完成していなければ、動かさず完了も知らせないこと", () => {
    renderAnimation(false);

    const animated = animate.mock.calls.length;

    expect(animated).toBe(0);
    expect(onComplete).not.toHaveBeenCalled();
  });

  test("動きを減らす設定では、動かさずに完了を知らせること", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true }) as MediaQueryList),
    );
    renderAnimation(true);

    const animated = animate.mock.calls.length;

    expect(animated).toBe(0);
    expect(onComplete).toHaveBeenCalledOnce();
  });
});
