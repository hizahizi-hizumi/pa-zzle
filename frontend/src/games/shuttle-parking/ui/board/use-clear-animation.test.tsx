import { act, cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { ShuttleParkingClearCrowd } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot/ShuttleParkingClearCrowd";
import { useShuttleParkingClearAnimation } from "@/games/shuttle-parking/ui/board/use-clear-animation";

function ClearingLot({
  departureShown = true,
  onComplete,
}: {
  departureShown?: boolean;
  onComplete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useShuttleParkingClearAnimation(ref, true, departureShown, onComplete);
  return (
    <div ref={ref}>
      <ShuttleParkingClearCrowd size={4} colors={["a", "b"]} shown={false} />
    </div>
  );
}

describe("useShuttleParkingClearAnimation", () => {
  const originalAnimate = Element.prototype.animate;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    Element.prototype.animate = originalAnimate;
  });

  test("全員が現れ終えてから、完了を1回だけ知らせること", async () => {
    const finishers: (() => void)[] = [];
    Element.prototype.animate = vi.fn(
      () =>
        ({
          finished: new Promise<void>((resolve) => {
            finishers.push(resolve);
          }),
          cancel: vi.fn(),
        }) as unknown as Animation,
    );
    const onComplete = vi.fn();

    render(<ClearingLot onComplete={onComplete} />);

    expect(finishers).toHaveLength(7);
    for (const finish of finishers.slice(1)) finish();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(onComplete).not.toHaveBeenCalled();

    finishers[0]!();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  test("最後の車の出発を見せ終えるまで、始めないこと", async () => {
    const onComplete = vi.fn();
    const { rerender } = render(
      <ClearingLot departureShown={false} onComplete={onComplete} />,
    );
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(onComplete).not.toHaveBeenCalled();

    rerender(<ClearingLot departureShown onComplete={onComplete} />);
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
