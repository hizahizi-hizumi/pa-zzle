import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { MemoryRouter } from "react-router";
import { GameHomeHeading } from "@/app/game-home/GameHomeScreen/GameHomeHeading";
import { SettingsButton } from "@/features/settings/SettingsButton";
import { samplePictogram } from "@/testing/sample-pictogram";

vi.mock("@/features/settings/SettingsButton", () => ({
  SettingsButton: vi.fn(() => null),
}));

afterEach(() => {
  vi.mocked(SettingsButton).mockClear();
});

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

  test("設定のボタンに、ゲームの ID を出題設定の適用先の初めの値として渡すこと", () => {
    const [props] = vi.mocked(SettingsButton).mock.calls.at(-1) ?? [];

    expect(props?.initialGameId).toBe("nanpure");
  });

  test("解いた問題の数を、全問の数と並べて読み上げること", () => {
    const count = screen.getByText("10問中3問を解いた");

    expect(count).toBeTruthy();
  });
});
