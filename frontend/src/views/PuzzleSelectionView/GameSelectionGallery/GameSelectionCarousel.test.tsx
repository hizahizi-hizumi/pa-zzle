import {
  fireEvent,
  type RenderResult,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { samplePictogram, sampleSilhouette } from "@/testing/sample-pictogram";
import { GameSelectionCarousel } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel";

vi.mock("@/components/app-decision-sound", () => ({
  playCarouselMoveSound: vi.fn(),
  playPlayStartSound: vi.fn(),
}));

const games = (["/puzzles/nanpure", "/puzzles/minesweeper"] as const).map(
  (to) => ({
    name: to,
    pictogram: samplePictogram,
    silhouette: sampleSilhouette,
    to,
    isUnreleased: false,
  }),
);

describe("GameSelectionCarousel", () => {
  const onPassingIndexChange = vi.fn();
  let shelf: RenderResult;

  function createShelf(shownGames: typeof games) {
    return (
      <MemoryRouter>
        <GameSelectionCarousel
          games={shownGames}
          selectedIndex={0}
          onSelect={vi.fn()}
          onPassingIndexChange={onPassingIndexChange}
        />
      </MemoryRouter>
    );
  }

  beforeEach(() => {
    HTMLElement.prototype.scrollTo = vi.fn();
    onPassingIndexChange.mockClear();
    shelf = render(createShelf(games));
  });

  test("送ると、中央に来たゲームを伝えること", () => {
    fireEvent.keyDown(screen.getByRole("group"), { key: "ArrowRight" });
    const passingIndex = onPassingIndexChange.mock.lastCall?.[0];

    expect(passingIndex).toBe(1);
  });

  describe("送った後の場合", () => {
    beforeEach(() => {
      fireEvent.keyDown(screen.getByRole("group"), { key: "ArrowRight" });
    });

    test("ゲームの並びが変わったら、選んでいるゲームへ置き直したと伝えること", () => {
      shelf.rerender(createShelf(games.toReversed()));
      const passingIndex = onPassingIndexChange.mock.lastCall?.[0];

      expect(passingIndex).toBeNull();
    });
  });
});
