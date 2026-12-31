import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import {
  CLEAR_SKIP_GUARD_MS,
  ClearSkipButton,
} from "@/components/ClearSkipButton";
import { cancelPendingSounds } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({ cancelPendingSounds: vi.fn() }));

describe("ClearSkipButton", () => {
  const onSkip = vi.fn();

  function getButton(): HTMLElement {
    return screen.getByRole("button", { name: "演出を飛ばす" });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["performance"] });
    render(<ClearSkipButton onSkip={onSkip} />);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const skipGestures = [
    ["マウスで押す", () => fireEvent.click(getButton())],
    ["指を離す", () => fireEvent.touchEnd(getButton())],
    ["Enter を押す", () => fireEvent.keyDown(document.body, { key: "Enter" })],
  ] as const;

  test.each(skipGestures)(
    "出てすぐの間は、%sと何も起こさないこと",
    (_, press) => {
      vi.advanceTimersByTime(CLEAR_SKIP_GUARD_MS - 1);

      press();

      expect(onSkip).not.toHaveBeenCalled();
      expect(cancelPendingSounds).not.toHaveBeenCalled();
    },
  );

  test.each(skipGestures)(
    "その後は、%sと残りの音を取りやめて演出を飛ばすこと",
    (_, press) => {
      vi.advanceTimersByTime(CLEAR_SKIP_GUARD_MS);

      press();

      expect(onSkip).toHaveBeenCalledOnce();
      expect(cancelPendingSounds).toHaveBeenCalledOnce();
    },
  );

  test("Enter を押し続けた繰り返しでは、飛ばさないこと", () => {
    vi.advanceTimersByTime(CLEAR_SKIP_GUARD_MS);

    fireEvent.keyDown(document.body, { key: "Enter", repeat: true });

    expect(onSkip).not.toHaveBeenCalled();
  });

  test("指を離した後に続く click を、次の画面へ届けないこと", () => {
    vi.advanceTimersByTime(CLEAR_SKIP_GUARD_MS);

    const clickFollows = fireEvent.touchEnd(getButton());

    expect(clickFollows).toBe(false);
  });
});
