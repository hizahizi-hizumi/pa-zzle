import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";

afterEach(cleanup);

describe("FleetPuzzleMarkToggle", () => {
  const onSelect = vi.fn();

  beforeEach(() => {
    onSelect.mockClear();
    render(
      <FleetPuzzleMarkToggle
        selectedMark="ship"
        disabled={false}
        onSelect={onSelect}
        cue={{ mark: "water", overlay: <span>手がかり</span> }}
      />,
    );
  });

  test("選んでいる「船」を押されたボタンとして示し、手がかりを指すほうに重ねること", () => {
    const pressed = screen
      .getAllByRole("button", { pressed: true })
      .map((button) => button.textContent);
    const cued = screen.getByText("手がかり").closest("button")?.textContent;

    expect(pressed).toEqual(["船"]);
    expect(cued).toContain("海");
  });

  test("「海」を押すと、海を選んだと知らせること", () => {
    fireEvent.click(screen.getByRole("button", { name: /^海/ }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("water");
  });
});
