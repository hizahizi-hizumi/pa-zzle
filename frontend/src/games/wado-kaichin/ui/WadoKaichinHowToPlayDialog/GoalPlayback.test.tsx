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

const { GOAL_FRAME_MS } = _private;

function readCoin(): string | null {
  return screen.getByRole("img").getAttribute("aria-label");
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  render(<GoalPlayback />);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoalPlayback", () => {
  test("時間がたつと、一部だけ熟語になる字を見せること", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_FRAME_MS);
    });
    const coin = readCoin();

    expect(coin).toContain("熟語は大物");
  });

  test("押すと、4つとも熟語になった姿まで飛ばすこと", () => {
    fireEvent.click(screen.getByLabelText("4つとも熟語になった姿まで飛ばす"));
    const coin = readCoin();

    expect(coin).toContain("熟語は人生、学生、生命、生物");
  });
});
