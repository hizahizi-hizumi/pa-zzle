import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameHomeTour } from "@/app/game-home/GameHomeScreen/GameHomeTour";
import { _private, appTour } from "@/features/app-tour/app-tour";

type TourCase = { isPaused?: boolean; hasSolvedSelection?: boolean };

function renderTour({
  isPaused = false,
  hasSolvedSelection = false,
}: TourCase = {}) {
  const menuButton = document.createElement("button");
  menuButton.innerHTML = "<svg></svg>";
  const square = document.createElement("button");
  return render(
    <GameHomeTour
      isPaused={isPaused}
      findSolvedSquare={hasSolvedSelection ? () => square : null}
      menuButtonRef={{ current: menuButton }}
    />,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  _private.reset();
});

describe("GameHomeTour", () => {
  describe("初めてパズルを開いた場合", () => {
    test("閉じると、遊び方の場所を示し終えること", async () => {
      renderTour();
      fireEvent.click(await screen.findByRole("button", { name: "閉じる" }));
      const stage = appTour.getStage();

      expect(stage).toBe("piece");
    });
  });

  describe("前回からの変化を見せている場合", () => {
    test("案内を重ねないこと", async () => {
      renderTour({ isPaused: true });
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const note = screen.queryByRole("note");

      expect(note).toBeNull();
    });
  });

  describe("遊び方の場所を示し終えた場合", () => {
    beforeEach(() => {
      appTour.finishHowToPlay();
    });

    test("解いた問題を選んでいなければ、案内を出さないこと", async () => {
      renderTour();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const note = screen.queryByRole("note");

      expect(note).toBeNull();
    });

    test("吹き出しの外を押すと、指を離す前に、示し終えたことを覚えること", async () => {
      renderTour({ hasSolvedSelection: true });
      await screen.findByRole("note");
      fireEvent.pointerDown(document.body);
      const stage = appTour.getStage();

      expect(stage).toBe("closed");
    });
  });
});
