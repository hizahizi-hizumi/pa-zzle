import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";

const board = parseSkyscrapersBoard("103002000000");
const city = createSkyscrapersCityView(
  board,
  {
    heights: [3, 1, 2, 1, null, null, null, null, null],
    memos: createEmptySkyscrapersCity(3).memos.with(4, [2, 3]),
  },
  { side: "left", index: 1 },
);
const duplicatedCity = createSkyscrapersCityView(board, {
  ...createEmptySkyscrapersCity(3),
  heights: [1, 2, 1, null, null, null, null, null, null],
});

afterEach(cleanup);

describe("SkyscrapersBoard", () => {
  const onSelectCell = vi.fn();
  const onViewFrom = vi.fn();

  function renderBoard(shown = city, interactionDisabled = false) {
    render(
      <SkyscrapersBoard
        city={shown}
        selectedCellIndex={4}
        interactionDisabled={interactionDisabled}
        onSelectCell={onSelectCell}
        onViewFrom={onViewFrom}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の街の場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    const nameCases = [
      ["建ったビル", "1行1列 高さ3"],
      ["見ている所から見えるビル", "2行1列 高さ1 見える"],
      ["メモを書いた空き地", "2行2列 空き地 メモ 2 3"],
      ["何も無い空き地", "3行3列 空き地"],
      ["合った外の数字", "1行目の左から見える数 1 合った"],
      ["まだ合ったか決まらない外の数字", "3行目の右から見える数 2"],
    ] as const;

    test.each(nameCases)("%s を示すこと", (_, name) => {
      const button = screen.queryByRole("button", { name });

      expect(button).not.toBeNull();
    });

    test("選んだマスと見ている外の数字だけを、押した状態にすること", () => {
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));

      expect(pressed).toEqual([
        "2行2列 空き地 メモ 2 3",
        "2行目の左から見える数 3",
      ]);
    });

    test("マスを押すと、そのマスを選ぶことを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "3行3列 空き地" }));

      expect(onSelectCell).toHaveBeenCalledWith(8);
    });

    test("外の数字を押すと、そこから見ることを知らせること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "3行目の右から見える数 2" }),
      );

      expect(onViewFrom).toHaveBeenCalledWith({ side: "right", index: 2 });
    });
  });

  describe("同じ高さが並んで外の数字も合わない街の場合", () => {
    beforeEach(() => {
      renderBoard(duplicatedCity);
    });

    test("並んだビルと合わない数字を示すこと", () => {
      const names = [
        "1行1列 高さ1 同じ高さが並ぶ",
        "1行3列 高さ1 同じ高さが並ぶ",
        "1行目の左から見える数 1 合わない",
      ].map((name) => screen.queryByRole("button", { name }));

      expect(names.every((button) => button !== null)).toBe(true);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(city, true);
    });

    test("マスを押しても知らせないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "3行3列 空き地" }));

      expect(onSelectCell).not.toHaveBeenCalled();
    });
  });
});
