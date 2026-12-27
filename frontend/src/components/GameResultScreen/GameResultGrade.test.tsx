import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { GameResultGrade } from "@/components/GameResultScreen/GameResultGrade";
import { getGameResultLevel } from "@/games/result";

const grade = {
  level: getGameResultLevel(91),
  score: 91,
  countUp: true,
} as const;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("GameResultGrade の得点演出", () => {
  let container: HTMLElement;
  let rerender: ReturnType<typeof render>["rerender"];

  beforeEach(() => {
    ({ container, rerender } = render(<GameResultGrade {...grade} />));
  });

  test("得点が変化している間も正しい評価点を読めること", () => {
    const scoreLabel = screen.getByText("91点（100点満点）");
    const animatedNumber = screen.getByText("0");

    expect(scoreLabel).toBeTruthy();
    expect(animatedNumber.getAttribute("aria-hidden")).toBe("true");
  });

  test("到達した点数の割合をグラフィックで示すこと", () => {
    const fill = container.querySelector(
      ".result-grade-progress-fill",
    ) as HTMLElement;

    expect(fill.style.width).toBe("91%");
    expect(container.querySelector(".result-grade-complete")).toBeNull();
  });

  test("演出をスキップすると途中の点数を残さず最終得点になること", () => {
    rerender(<GameResultGrade {...grade} countUp={false} />);

    expect(screen.getByText("91")).toBeTruthy();
    expect(screen.queryByText("0")).toBeNull();
  });
});

describe("GameResultGrade の動きを減らす設定", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<GameResultGrade {...grade} />);
  });

  test("最初から最終得点を表示すること", () => {
    const score = screen.getByText("91");

    expect(score).toBeTruthy();
    expect(screen.queryByText("0")).toBeNull();
  });
});

describe("GameResultGrade の演出を始めるまで待つ場合", () => {
  let frames: FrameRequestCallback[];
  let rerender: ReturnType<typeof render>["rerender"];

  function runFrames(...times: number[]) {
    for (const time of times) {
      const callbacks = frames;
      frames = [];
      act(() => {
        for (const callback of callbacks) callback(time);
      });
    }
  }

  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    ({ rerender } = render(<GameResultGrade {...grade} waitsToReveal />));
  });

  test("待つ間は数え上げず、0 のまま置くこと", () => {
    runFrames(0, 5000);

    expect(screen.getByText("0")).toBeTruthy();
  });

  test("待ち終えると、最終得点まで数え上げること", () => {
    rerender(<GameResultGrade {...grade} waitsToReveal={false} />);
    runFrames(0, 5000);

    expect(screen.getByText("91")).toBeTruthy();
  });
});
