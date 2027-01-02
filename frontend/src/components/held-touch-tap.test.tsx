import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { useHeldTouchTap } from "@/components/held-touch-tap";

function TapTarget({ onTap }: { onTap: () => void }) {
  const { getTapHandlers } = useHeldTouchTap();

  return (
    <button type="button" {...getTapHandlers(onTap)}>
      押す
    </button>
  );
}

const firstFinger = { pointerId: 1, pointerType: "touch", isPrimary: true };
const secondFinger = { pointerId: 2, pointerType: "touch", isPrimary: false };

afterEach(cleanup);

describe("useHeldTouchTap", () => {
  const onTap = vi.fn();

  beforeEach(() => {
    onTap.mockReset();
    render(<TapTarget onTap={onTap} />);
  });

  test("ほかの所に指が残っていても、離したときに1回知らせること", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerDown(button, secondFinger);
    const calledWhileHeld = onTap.mock.calls.length;
    fireEvent.pointerUp(button, secondFinger);

    expect(calledWhileHeld).toBe(0);
    expect(onTap).toHaveBeenCalledOnce();
  });

  test("離す前に次の指がほかの所へ触れたら、そこで知らせ、元の指を離してももう一度知らせないこと", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerDown(button, firstFinger);
    fireEvent.pointerDown(document.body, secondFinger);
    const calledAtNextTouch = onTap.mock.calls.length;
    fireEvent.pointerUp(button, firstFinger);

    expect(calledAtNextTouch).toBe(1);
    expect(onTap).toHaveBeenCalledOnce();
  });

  test("スクロールに取られた指では、次の指が触れても知らせないこと", () => {
    const button = screen.getByText("押す");
    fireEvent.pointerDown(button, firstFinger);
    fireEvent.pointerCancel(button, firstFinger);
    fireEvent.pointerDown(document.body, secondFinger);

    expect(onTap).not.toHaveBeenCalled();
  });

  test("マウスでは、押しただけでは知らせず、クリックで知らせること", () => {
    const button = screen.getByText("押す");
    const mouse = { pointerId: 1, pointerType: "mouse" };
    fireEvent.pointerDown(button, mouse);
    fireEvent.pointerDown(document.body, mouse);
    const calledBeforeClick = onTap.mock.calls.length;
    fireEvent.click(button, { detail: 1 });

    expect(calledBeforeClick).toBe(0);
    expect(onTap).toHaveBeenCalledOnce();
  });
});
