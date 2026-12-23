import { cleanup, render, screen } from "@testing-library/react";
import { ClueSign } from "@/games/skyscrapers/ui/board/ClueSign";

afterEach(cleanup);

describe("ClueSign", () => {
  const states = ["open", "matched", "unmatched"] as const;

  describe.each([true, false])("見ているかが %s の場合", (viewed) => {
    beforeEach(() => {
      render(
        states.map((state, index) => (
          <ClueSign
            key={state}
            clue={index + 1}
            state={state}
            viewed={viewed}
          />
        )),
      );
    });

    test("まだ決まらない・合った・合わないを、どれも違う見た目にすること", () => {
      const looks = states.map(
        (_, index) => screen.getByText(String(index + 1)).className,
      );

      expect(new Set(looks).size).toBe(states.length);
    });
  });
});
