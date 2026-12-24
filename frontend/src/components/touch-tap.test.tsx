import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { useOverlappingTouchTap, useTouchTap } from "@/components/touch-tap";

type TapTargetProps = {
  disabled?: boolean;
  ariaDisabled?: boolean;
  onTap: () => void;
};

function TapTarget({
  disabled = false,
  ariaDisabled = false,
  onTap,
}: TapTargetProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      disabled={disabled}
      aria-disabled={ariaDisabled}
      {...getTapHandlers(onTap)}
    >
      押す
    </button>
  );
}

const touch = { pointerType: "touch", isPrimary: true } as const;

afterEach(() => {
  cleanup();
});

describe("useTouchTap", () => {
  const onTap = vi.fn();

  beforeEach(() => {
    onTap.mockReset();
    render(<TapTarget onTap={onTap} />);
  });

  test("タッチは指を離したときに受け、続けて届く click を捨てること", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerUp(button, touch);
    fireEvent.click(button, { detail: 1 });

    expect(onTap).toHaveBeenCalledTimes(1);
  });

  test("マウスは click で受けること", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerUp(button, { pointerType: "mouse", isPrimary: true });
    fireEvent.click(button, { detail: 1 });

    expect(onTap).toHaveBeenCalledTimes(1);
  });

  test("タッチの直後でもキーボードの click は受けること", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerUp(button, touch);
    fireEvent.click(button, { detail: 0 });

    expect(onTap).toHaveBeenCalledTimes(2);
  });

  test("押したまま外へずらして離したタッチは受けないこと", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerUp(button, { ...touch, clientX: 10, clientY: 10 });

    expect(onTap).not.toHaveBeenCalled();
  });
});

describe("useTouchTap の受け口を押せないボタンに付けた場合", () => {
  const onTap = vi.fn();

  beforeEach(() => {
    onTap.mockReset();
    render(<TapTarget disabled onTap={onTap} />);
  });

  test("タッチで離しても受けないこと", () => {
    fireEvent.pointerUp(screen.getByText("押す"), touch);

    expect(onTap).not.toHaveBeenCalled();
  });
});

describe("useTouchTap の受け口をフォーカスを残したまま押せなくしたボタンに付けた場合", () => {
  const onTap = vi.fn();

  beforeEach(() => {
    onTap.mockReset();
    render(<TapTarget ariaDisabled onTap={onTap} />);
  });

  test("タッチで離しても、click でも受けないこと", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerUp(button, touch);
    fireEvent.click(button, { detail: 1 });

    expect(onTap).not.toHaveBeenCalled();
  });
});

describe("useOverlappingTouchTap", () => {
  const onTap = vi.fn();
  const firstTouch = { pointerType: "touch", pointerId: 1, isPrimary: true };
  const secondTouch = { pointerType: "touch", pointerId: 2, isPrimary: false };

  function OverlappingTapTargets() {
    const { getTapHandlers } = useOverlappingTouchTap();
    return ["先", "後"].map((name) => (
      <button key={name} type="button" {...getTapHandlers(() => onTap(name))}>
        {name}
      </button>
    ));
  }

  beforeEach(() => {
    onTap.mockReset();
    render(<OverlappingTapTargets />);
  });

  test.each([
    ["先に押した指から離す", [firstTouch, secondTouch]],
    ["後に押した指から離す", [secondTouch, firstTouch]],
  ])("指が重なっても、%s とき、押した順に1回ずつ受けること", (_, releases) => {
    const buttons = new Map([
      [firstTouch, screen.getByText("先")],
      [secondTouch, screen.getByText("後")],
    ]);
    for (const [touchPoint, button] of buttons) {
      fireEvent.pointerDown(button, touchPoint);
    }

    for (const touchPoint of releases) {
      fireEvent.pointerUp(buttons.get(touchPoint) as HTMLElement, touchPoint);
    }

    expect(onTap.mock.calls).toEqual([["先"], ["後"]]);
  });

  test("タッチの後に続けて届く click を捨てること", () => {
    const button = screen.getByText("先");
    fireEvent.pointerDown(button, firstTouch);
    fireEvent.pointerUp(button, firstTouch);

    fireEvent.click(button, { detail: 1 });

    expect(onTap).toHaveBeenCalledTimes(1);
  });

  test("押したまま外へずらして離したタッチは受けないこと", () => {
    const button = screen.getByText("先");
    fireEvent.pointerDown(button, firstTouch);

    fireEvent.pointerUp(button, { ...firstTouch, clientX: 10, clientY: 10 });

    expect(onTap).not.toHaveBeenCalled();
  });

  test("ブラウザが打ち切ったタッチは受けないこと", () => {
    const button = screen.getByText("先");
    fireEvent.pointerDown(button, firstTouch);
    fireEvent.pointerCancel(button, firstTouch);

    fireEvent.pointerDown(screen.getByText("後"), secondTouch);

    expect(onTap).not.toHaveBeenCalled();
  });

  test("マウスは click で受けること", () => {
    const button = screen.getByText("先");
    fireEvent.pointerDown(button, { pointerType: "mouse", pointerId: 1 });
    fireEvent.pointerUp(button, { pointerType: "mouse", pointerId: 1 });

    fireEvent.click(button, { detail: 1 });

    expect(onTap).toHaveBeenCalledTimes(1);
  });
});
