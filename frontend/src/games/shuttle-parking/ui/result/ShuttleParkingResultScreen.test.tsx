import {
  cleanup,
  render as renderWithoutRouter,
  screen,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import { createShuttleParkingResult } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import { ShuttleParkingResultScreen } from "@/games/shuttle-parking/ui/result/ShuttleParkingResultScreen";

/** 結果画面はブランドの帯とパズル選択からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const result = createShuttleParkingResult(
  {
    elapsedMs: 60_000,
    exitCount: 16,
    blockedExitCount: 0,
    stuckCount: 2,
    undoCount: 3,
    restartCount: 0,
  },
  { carCount: 12, passengerCount: 31 },
);

const handlers = {
  recordFeedback: { kind: "none" } as const,
  onReplay: vi.fn(),
  onStartNewProblem: vi.fn(),
  onOpenGameHome: vi.fn(),
};

afterEach(cleanup);

describe("ShuttleParkingResultScreen", () => {
  test("手詰まりになった回数を示すこと", () => {
    render(
      <ShuttleParkingResultScreen
        difficulty="5"
        result={result}
        {...handlers}
      />,
    );

    expect(screen.getByText("手詰まり")).toBeTruthy();
    expect(screen.getByText("2回")).toBeTruthy();
  });
});
