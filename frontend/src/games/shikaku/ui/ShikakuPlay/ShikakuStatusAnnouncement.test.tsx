import { cleanup, render, screen } from "@testing-library/react";

import { ShikakuStatusAnnouncement } from "@/games/shikaku/ui/ShikakuPlay/ShikakuStatusAnnouncement";

afterEach(cleanup);

describe("ShikakuStatusAnnouncement", () => {
  const fitting = {
    top: 0,
    left: 0,
    height: 2,
    width: 3,
    isFitting: true,
  } as const;
  const violating = { ...fitting, isFitting: false };

  const cases = [
    [
      "合う四角を引いた",
      { id: 1, type: "drawn", rectangle: fitting },
      false,
      "2行3列の四角を引いた。数字とマスの数が合っている",
    ],
    [
      "反した四角を引いた",
      { id: 1, type: "drawn", rectangle: violating },
      false,
      "2行3列の四角を引いた。決まりに反している",
    ],
    [
      "四角を消した",
      { id: 1, type: "removed", rectangle: fitting },
      false,
      "2行3列の四角を消した",
    ],
    [
      "待ったをした",
      { id: 1, type: "undone", rectangle: null },
      false,
      "1つ前の盤面に戻した",
    ],
    [
      "盤面を戻した",
      { id: 1, type: "restarted", rectangle: null },
      false,
      "四角を全部消した",
    ],
    [
      "最後の四角を引いた",
      { id: 1, type: "drawn", rectangle: fitting },
      true,
      "完成。余りなく切り分けた",
    ],
  ] as const;

  test.each(cases)("%s ことを伝えること", (_, operation, solved, expected) => {
    render(<ShikakuStatusAnnouncement operation={operation} solved={solved} />);

    expect(screen.getByRole("status").textContent).toBe(expected);
  });
});
