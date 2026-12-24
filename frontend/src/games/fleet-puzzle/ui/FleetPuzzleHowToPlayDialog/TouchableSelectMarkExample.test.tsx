import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableSelectMarkExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableSelectMarkExample";

afterEach(cleanup);

describe("TouchableSelectMarkExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableSelectMarkExample />
      </HowToPlayExamplePanel>,
    );
  });

  function press(name: RegExp) {
    fireEvent.click(screen.getByRole("button", { name }));
  }

  function findHintedButton(): string | null | undefined {
    const button = document
      .querySelector("[data-how-to-play-press-hint]")
      ?.closest("button");
    return button?.getAttribute("aria-label") ?? button?.textContent;
  }

  test("手がかりを、船を置くマス・「海」・海を置くマスの順に移し、終えると消すこと", () => {
    const hinted = [findHintedButton()];
    for (const name of [/^2行1列/, /^海$/, /^2行2列/]) {
      press(name);
      hinted.push(findHintedButton());
    }

    expect(hinted).toEqual(["2行1列 空白", "海", "2行2列 空白", undefined]);
    expect(screen.getByRole("button", { name: "2行1列 船" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "2行2列 海" })).toBeTruthy();
  });

  test("元に戻すと、盤面も選んだ物も始めに戻ること", () => {
    press(/^2行1列/);
    press(/^海$/);
    press(/^例を元に戻す$/);
    const selected = screen
      .getByRole("button", { name: "船" })
      .getAttribute("aria-pressed");

    expect(selected).toBe("true");
    expect(findHintedButton()).toBe("2行1列 空白");
  });
});
