import { cleanup, render, screen } from "@testing-library/react";
import { ClueSign } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/ClueButton/ClueSign";

afterEach(cleanup);

describe("ClueSign", () => {
  const states = ["open", "matched", "unmatched"] as const;

  describe.each([true, false])("見ているかが %s の場合", (viewed) => {
    beforeEach(() => {
      render(
        states.map((state, index) => (
          <ClueSign
            key={state}
            side="left"
            clue={index + 1}
            state={state}
            viewed={viewed}
          />
        )),
      );
    });

    test("まだ決まらない・合った・合わないを、どれも違う見た目にすること", () => {
      const looks = states.map((_, index) => {
        const label = screen.getByText(String(index + 1));
        const sign = label.closest("svg");
        const plate = sign?.querySelector("path");
        return [
          sign?.getAttribute("opacity"),
          plate?.getAttribute("fill"),
          label.getAttribute("fill"),
        ].join(" ");
      });

      expect(new Set(looks).size).toBe(states.length);
    });
  });
});
