import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { MemoryRouter } from "react-router";
import { GameHomeHeading } from "@/app/game-home/GameHomeScreen/GameHomeHeading";
import { samplePictogram } from "@/testing/sample-pictogram";

describe("GameHomeHeading", () => {
  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameHomeHeading
          gameId="nanpure"
          gameTitle="ナンプレ"
          pictogram={samplePictogram}
          shownSolvedCount={3}
          problemCount={10}
          titleRef={createRef()}
          actionsRef={createRef()}
        >
          <button type="button">メニュー</button>
        </GameHomeHeading>
      </MemoryRouter>,
    );
  });

  test("設定への入口で、開いていたゲームを渡すこと", () => {
    const settings = screen.getByRole("link", { name: "設定" });

    expect(settings.getAttribute("href")).toBe("/settings?game=nanpure");
  });

  test("解いた問題の数を、全問の数と並べて読み上げること", () => {
    const count = screen.getByText("10問中3問を解いた");

    expect(count).toBeTruthy();
  });
});
