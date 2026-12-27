import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { MemoryRouter } from "react-router";
import { GameHomeHeading } from "@/app/game-home/GameHomeScreen/GameHomeHeading";

describe("GameHomeHeading", () => {
  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameHomeHeading gameId="nanpure" actionsRef={createRef()}>
          <button type="button">メニュー</button>
        </GameHomeHeading>
      </MemoryRouter>,
    );
  });

  test("設定への入口で、開いていたゲームを渡すこと", () => {
    const settings = screen.getByRole("link", { name: "設定" });

    expect(settings.getAttribute("href")).toBe("/settings?game=nanpure");
  });
});
