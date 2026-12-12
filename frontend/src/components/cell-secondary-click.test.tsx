import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";

function Cell({ onSecondaryClick }: { onSecondaryClick: () => void }) {
  const { handlePointerDown, handleContextMenu } = useCellSecondaryClick();
  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onContextMenu={(event) => handleContextMenu(event, onSecondaryClick)}
    >
      マス
    </button>
  );
}

afterEach(cleanup);

describe("useCellSecondaryClick", () => {
  const onSecondaryClick = vi.fn();
  let cell: HTMLElement;

  beforeEach(() => {
    onSecondaryClick.mockClear();
    render(<Cell onSecondaryClick={onSecondaryClick} />);
    cell = screen.getByText("マス");
  });

  test("マウスの右クリックで別の操作を呼び、メニューを開かないこと", () => {
    fireEvent.pointerDown(cell, { pointerType: "mouse" });
    const notPrevented = fireEvent.contextMenu(cell);

    expect(onSecondaryClick).toHaveBeenCalledOnce();
    expect(notPrevented).toBe(false);
  });

  test("タッチの長押しで届く contextmenu では呼ばず、メニューも開かないこと", () => {
    fireEvent.pointerDown(cell, { pointerType: "touch" });
    const notPrevented = fireEvent.contextMenu(cell);

    expect(onSecondaryClick).not.toHaveBeenCalled();
    expect(notPrevented).toBe(false);
  });
});
