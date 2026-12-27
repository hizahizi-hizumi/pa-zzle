import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { samplePictogram, sampleSilhouette } from "@/testing/sample-pictogram";
import { GameSearchResults } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSearchResults";

vi.mock("@/components/app-decision-sound");

const nanpure = {
  name: "ナンプレ",
  pictogram: samplePictogram,
  silhouette: sampleSilhouette,
  to: "/puzzles/nanpure",
  isUnreleased: false,
} as const;

function CurrentPath() {
  return <output aria-label="開いている画面">{useLocation().pathname}</output>;
}

function renderResults(games: readonly (typeof nanpure)[]) {
  render(
    <MemoryRouter>
      <GameSearchResults games={games} />
      <CurrentPath />
    </MemoryRouter>,
  );
}

describe("GameSearchResults", () => {
  afterEach(() => {
    cleanup();
  });

  describe("当たるゲームがある場合", () => {
    beforeEach(() => {
      renderResults([nanpure]);
    });

    test("背表紙を1回押すと、そのゲームを開くこと", () => {
      fireEvent.click(screen.getByRole("link", { name: "ナンプレを開く" }));
      const path = screen.getByLabelText("開いている画面").textContent;

      expect(path).toBe("/puzzles/nanpure");
    });
  });

  describe("当たるゲームが無い場合", () => {
    beforeEach(() => {
      renderResults([]);
    });

    test("見つからなかったことを見せること", () => {
      const message = screen.queryByText("見つかりませんでした");

      expect(message).not.toBeNull();
    });
  });
});
