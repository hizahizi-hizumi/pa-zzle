import { cleanup, render, screen } from "@testing-library/react";

import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { NumberSnakeStatusAnnouncement } from "@/games/number-snake/ui/NumberSnakePlay/NumberSnakeStatusAnnouncement";

afterEach(cleanup);

describe("NumberSnakeStatusAnnouncement", () => {
  const cases = [
    [
      "続く数字が離れていない",
      ["1 . 4", ". 2 .", "9 . ."],
      "次に置く数字は5。",
    ],
    [
      "続く数字が離れている",
      ["1 . 4", ". 2 .", "9 . 3"],
      "次に置く数字は5。離れている数字は3、4。",
    ],
  ] as const;

  test.each(cases)("%s盤面を読み上げること", (_, rows, expected) => {
    render(
      <NumberSnakeStatusAnnouncement
        board={parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."])}
        numbers={parseNumberSnakeNumbers(rows)}
        selectedNumber={5}
      />,
    );

    expect(screen.getByRole("status").textContent).toBe(expected);
  });
});
