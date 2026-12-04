import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import type { ShuttleParkingResult } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import { ShuttleParkingResultScreen } from "@/games/shuttle-parking/ui/result/ShuttleParkingResultScreen";

/** 結果画面はブランドの帯とパズル選択からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const result: ShuttleParkingResult = {
  elapsedMs: 60_000,
  exitCount: 16,
  blockedExitCount: 0,
  trapCount: 2,
  trapMoveNumbers: [9, 4],
  undoCount: 3,
  restartCount: 0,
  speedReference: { carCount: 12, passengerCount: 31, trapWeight: 6 },
  speedRule: { fullScoreMs: 57_000, zeroScoreMs: 114_000 },
  timeDeltaMs: 3_000,
  score: { total: 58, breakdown: { accuracy: 20, speed: 38 } },
};

const handlers = {
  recordFeedback: { kind: "none" } as const,
  onReplay: vi.fn(),
  onStartNewProblem: vi.fn(),
  onOpenGameHome: vi.fn(),
};

afterEach(cleanup);

describe("ShuttleParkingResultScreen", () => {
  test("採点の内訳に、罠になった手が何手目だったかを入った順に示すこと", () => {
    render(
      <ShuttleParkingResultScreen
        difficulty="5"
        result={result}
        {...handlers}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

    expect(screen.getByText("9手目・4手目")).toBeTruthy();
  });

  test("罠に入らなかったときは、罠の手を示さないこと", () => {
    render(
      <ShuttleParkingResultScreen
        difficulty="5"
        result={{ ...result, trapCount: 0, trapMoveNumbers: [] }}
        {...handlers}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

    expect(screen.queryByText("罠の手")).toBeNull();
  });
});
