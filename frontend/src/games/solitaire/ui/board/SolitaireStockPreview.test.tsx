import { cleanup, render, screen } from "@testing-library/react";

import { _private as cardPrivate } from "@/games/solitaire/puzzle/card";
import { SolitaireStockPreview } from "@/games/solitaire/ui/board/SolitaireStockPreview";
import { getSolitaireStockPreviewLayout } from "@/games/solitaire/ui/board/stock-preview-layout";

const { parseSolitaireCard } = cardPrivate;

afterEach(cleanup);

describe("SolitaireStockPreview", () => {
  beforeEach(() => {
    render(
      <SolitaireStockPreview
        stock={[parseSolitaireCard("QS")!, parseSolitaireCard("KS")!]}
        waste={[parseSolitaireCard("5C")!, parseSolitaireCard("2H")!]}
        layout={getSolitaireStockPreviewLayout(368)}
      />,
    );
  });

  test("めくり終えた札の後に、これからめくる札をめくる順で並べること", () => {
    const names = screen
      .getAllByText(/^[♠♥♦♣]/)
      .map((name) => name.textContent);

    expect(names).toEqual(["♣5", "♥2", "♠Q", "♠K"]);
  });

  test("いまめくれている札だけを、いまの札として示すこと", () => {
    const current = screen
      .getAllByRole("listitem")
      .filter((item) => item.getAttribute("aria-current") === "true");

    expect(current).toEqual([screen.getByText("♥2").parentElement]);
  });
});
