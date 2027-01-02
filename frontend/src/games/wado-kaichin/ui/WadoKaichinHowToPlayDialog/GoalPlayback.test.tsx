import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  _private,
  GoalPlayback,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/GoalPlayback";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, GOAL_READ_MS } = _private;
/** クリア演出が終わるまでより長い時間。 */
const CLEAR_MS = 3_000;
const SOLVED_WORDS = "熟語は人生、学生、生命、生物";

function readCoin(): string | null {
  return screen.getByRole("img").getAttribute("aria-label");
}

function wait(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
    hidden: true,
  });
}

beforeEach(() => {
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  render(<GoalPlayback />);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoalPlayback", () => {
  test("真ん中の空いた硬貨から、できる熟語を1つ、3つ、4つと増やし、クリア演出の後に見せ直せること", () => {
    const shown = [readCoin()];
    for (const interval of [GOAL_START_HOLD_MS, GOAL_READ_MS, GOAL_READ_MS]) {
      wait(interval);
      shown.push(readCoin());
    }
    const replayableAtGoal = !getReplayButton().disabled;
    wait(CLEAR_MS);
    const replayableAfterClear = !getReplayButton().disabled;

    expect(shown.map((coin) => coin?.split("。")[2] ?? null)).toEqual([
      null,
      "熟語は大物",
      "熟語は人名、学名、名物",
      SOLVED_WORDS,
    ]);
    expect([replayableAtGoal, replayableAfterClear]).toEqual([false, true]);
  });

  test("動きを減らす設定では、途中を見せずに、4つとも熟語になった姿に替えること", () => {
    vi.mocked(prefersReducedMotion).mockReturnValue(true);
    wait(GOAL_START_HOLD_MS);
    const coin = readCoin();

    expect(coin).toContain(SOLVED_WORDS);
    expect(getReplayButton().disabled).toBe(false);
  });

  describe("押して飛ばした場合", () => {
    beforeEach(() => {
      fireEvent.click(screen.getByLabelText("4つとも熟語になった姿まで飛ばす"));
    });

    test("4つとも熟語になった姿を見せること", () => {
      const coin = readCoin();

      expect(coin).toContain(SOLVED_WORDS);
    });

    test("見せ直すと、真ん中の空いた硬貨に戻ること", () => {
      fireEvent.click(getReplayButton());
      const coin = readCoin();

      expect(coin).toContain("真ん中は空き");
    });
  });
});
