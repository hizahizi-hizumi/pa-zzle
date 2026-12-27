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

  test("船を置くと、手がかりを「海」へ移すこと", () => {
    press(/^2行1列/);

    expect(
      screen.getByRole("button", { name: "2行1列 1マスの船" }),
    ).toBeTruthy();
    expect(findHintedButton()).toBe("海");
  });

  describe("「海」を選んだ場合", () => {
    beforeEach(() => {
      press(/^海$/);
    });

    test("マスを押すと、海を置くこと", () => {
      press(/^2行2列/);

      expect(screen.getByRole("button", { name: "2行2列 海" })).toBeTruthy();
    });
  });

  describe("「海」を選んで海を置いた場合", () => {
    beforeEach(() => {
      press(/^海$/);
      press(/^2行2列/);
    });

    test("元に戻すと、盤面も選んだ物も始めに戻ること", () => {
      press(/^例を元に戻す$/);
      const selected = screen
        .getByRole("button", { name: "船" })
        .getAttribute("aria-pressed");

      expect(selected).toBe("true");
      expect(findHintedButton()).toBe("2行1列 空白");
    });
  });
});
