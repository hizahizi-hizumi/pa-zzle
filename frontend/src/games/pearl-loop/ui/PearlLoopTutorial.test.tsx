import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { pearlLoopTutorial } from "@/games/pearl-loop/tutorial/tutorial";
import { PearlLoopTutorial } from "@/games/pearl-loop/ui/PearlLoopTutorial";
import { finishTutorialIntro, startTutorial } from "@/games/tutorial";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

const started = finishTutorialIntro(startTutorial(pearlLoopTutorial));
/** 手順を全部終えて、手を離した所。 */
const handedOver = { ...started, stepIndex: pearlLoopTutorial.steps.length };
const branching = {
  ...handedOver,
  earnedRuleIds: ["black", "white", "loop"],
  violated: true,
  boardState: {
    session: {
      ...handedOver.boardState.session,
      puzzleState: parsePearlLoopThreads([
        "・・・・・",
        "・╷・・・",
        "╶┼╴・・",
        "・╵・・・",
      ]),
    },
  },
} as const;
const completed = { ...started, phase: "completed" } as const;

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

/** 盤面にフォーカスがあるマスから、矢印の向きへ操作する。 */
function pressArrow(key: "ArrowRight" | "ArrowDown", shiftKey: boolean) {
  fireEvent.keyDown(screen.getByRole("group", { name: /盤面/ }), {
    key,
    shiftKey,
  });
}

function listPlayedNames() {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

describe("PearlLoopTutorial", () => {
  test("始める前に、何をするパズルかを言うこと", () => {
    render(<PearlLoopTutorial open onClose={vi.fn()} />);

    const purpose = screen.getByText(pearlLoopTutorial.intro.purpose);

    expect(purpose).toBeTruthy();
  });

  test("最初の手順で、黒い真珠の通し方を言うこと", () => {
    render(
      <PearlLoopTutorial open initialProgress={started} onClose={vi.fn()} />,
    );

    const headline = screen.getByText(
      "黒い真珠では曲がり、その前と次はまっすぐ通します",
    );

    expect(headline).toBeTruthy();
  });

  describe("黒い真珠の通し方を教える手順の場合", () => {
    beforeEach(() => {
      render(
        <PearlLoopTutorial open initialProgress={started} onClose={vi.fn()} />,
      );
    });

    test("糸を引いて真珠を通すと、本番と同じ音を鳴らすこと", () => {
      pressArrow("ArrowRight", true);
      pressArrow("ArrowDown", true);

      expect(listPlayedNames()).toEqual(["line-drawn", "pearl-passed"]);
    });

    test("手順に無い所を操作しても、盤面が変わらないので鳴らさないこと", () => {
      pressArrow("ArrowRight", false);
      pressArrow("ArrowDown", true);

      expect(listPlayedNames()).toEqual([]);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      render(
        <PearlLoopTutorial
          open
          initialProgress={handedOver}
          onClose={vi.fn()}
        />,
      );
    });

    test("ヒントを押すと、次に糸を通せる所を言うこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const headline = screen.getByText("次はここに糸を通せます");

      expect(headline).toBeTruthy();
    });
  });

  describe("糸が枝分かれした直後の場合", () => {
    const violationHeadline = "糸が枝分かれしています";

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <PearlLoopTutorial
          open
          initialProgress={branching}
          onClose={vi.fn()}
        />,
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("違反が続いてから、当たったルールの一言に替えること", () => {
      const shownAtOnce = screen.queryByText(violationHeadline);
      act(() => {
        vi.advanceTimersByTime(500);
      });
      const shownAfterDelay = screen.queryByText(violationHeadline);

      expect(shownAtOnce).toBeNull();
      expect(shownAfterDelay).toBeTruthy();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      render(
        <PearlLoopTutorial
          open
          initialProgress={completed}
          playStart={{ difficulty: "1", onStart }}
          onClose={vi.fn()}
        />,
      );
    });

    test("選んでいたレベルを始められること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 1を遊ぶ" }));

      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    const onClose = vi.fn();

    beforeEach(() => {
      render(
        <PearlLoopTutorial
          open
          initialProgress={completed}
          onClose={onClose}
        />,
      );
    });

    test("プレイに戻れること", () => {
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
