import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";

afterEach(cleanup);

describe("FleetPuzzleMarkToggle", () => {
  const onSelect = vi.fn();
  const firstFinger = { pointerId: 1, pointerType: "touch", isPrimary: true };
  const secondFinger = { pointerId: 2, pointerType: "touch", isPrimary: false };

  function getWater(): HTMLElement {
    return screen.getByRole("button", { name: "海" });
  }

  beforeEach(() => {
    onSelect.mockClear();
    render(
      <FleetPuzzleMarkToggle
        selectedMark="ship"
        disabled={false}
        onSelect={onSelect}
      />,
    );
  });

  test("ほかの所に指が残っていても、押したほうを選ぶこと", () => {
    fireEvent.pointerDown(getWater(), secondFinger);
    fireEvent.pointerUp(getWater(), secondFinger);

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("water");
  });

  test("離す前に次の指がほかの所へ触れたら、そこで選ぶこと", () => {
    fireEvent.pointerDown(getWater(), firstFinger);
    const selectedWhileHeld = onSelect.mock.calls.length;
    fireEvent.pointerDown(document.body, secondFinger);

    expect(selectedWhileHeld).toBe(0);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("water");
  });

  test("スクロールに取られた指では、選ばないこと", () => {
    fireEvent.pointerDown(getWater(), firstFinger);
    fireEvent.pointerCancel(getWater(), firstFinger);
    fireEvent.pointerDown(document.body, secondFinger);

    expect(onSelect).not.toHaveBeenCalled();
  });
});
