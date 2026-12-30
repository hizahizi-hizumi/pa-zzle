import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { loopPuzzleTutorial } from "@/games/loop-puzzle/tutorial/tutorial";
import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { LoopPuzzleTutorial } from "@/games/loop-puzzle/ui/LoopPuzzleTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(loopPuzzleTutorial));
/** 手順を全部終えて、手を離した所。 */
const handedOver = { ...started, stepIndex: loopPuzzleTutorial.steps.length };
const atLastStep: typeof started = {
  ...started,
  stepIndex: loopPuzzleTutorial.steps.length - 1,
  earnedRuleIds: ["clue", "path", "loop"],
};
const completed = { ...started, phase: "completed" } as const;

const IDLE_HINT_DELAY_MS = 6000;
const deadEndHeadline =
  "2の右に線を引いても上が0と1に囲まれて行き止まりになります";
const clueHeadline = "数字のまわりに数字と同じ数の線を引きます";

/** 点に合わせたフォーカスから、その向きの辺を押す。 */
function pressEdge(dotName: RegExp, arrowKey: string) {
  const dot = screen.getByRole("button", { name: dotName });
  fireEvent.focus(dot);
  fireEvent.keyDown(dot, { key: arrowKey, shiftKey: true });
}

function listCues(): (string | null)[] {
  return Array.from(document.querySelectorAll("[data-tutorial-cue]"), (cue) =>
    cue.getAttribute("data-tutorial-cue"),
  );
}

function countMarks(): number {
  return listCues().filter((cue) => cue === "mark").length;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LoopPuzzleTutorial", () => {
  describe("開いたばかりの場合", () => {
    beforeEach(() => {
      render(<LoopPuzzleTutorial open onClose={vi.fn()} />);
    });

    test("何をするパズルかを言うこと", () => {
      const purpose = screen.getByText(loopPuzzleTutorial.intro.purpose);

      expect(purpose).toBeTruthy();
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial open initialProgress={started} onClose={vi.fn()} />,
      );
    });

    test("なぞり方を言い、始める点と着く点に印を付け、始める点に指を添えること", () => {
      const headline = screen.getByText("点から点へなぞって線を引きます");
      const cues = listCues();

      expect(headline).toBeTruthy();
      expect(cues).toEqual(["mark", "pointer", "mark"]);
    });

    test("手順に無い辺を押すと、印を濃くし直すこと", () => {
      pressEdge(/^3行1列の点/, "ArrowRight");

      const cues = listCues();

      expect(cues).toContain("recall");
    });

    test("なぞり終えても、間を置くまでは次の一言と印へ替えないこと", () => {
      pressEdge(/^1行3列の点/, "ArrowRight");
      pressEdge(/^1行4列の点/, "ArrowRight");
      const lingering = screen.queryByText("点から点へなぞって線を引きます");
      const lingeringCues = listCues();
      act(() => vi.advanceTimersByTime(900));

      const next = screen.queryByText(clueHeadline);
      const nextCues = listCues();

      expect(lingering).not.toBeNull();
      expect(lingeringCues).toEqual(["acknowledgement", "acknowledgement"]);
      expect(next).not.toBeNull();
      expect(nextCues).toEqual(["mark", "mark", "mark", "mark"]);
    });
  });

  describe("数字の手順の場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={{
            ...started,
            stepIndex: 1,
            earnedRuleIds: ["clue"],
          }}
          onClose={vi.fn()}
        />,
      );
    });

    test("引く所に引いた線をもう一度押して消すと、また押せるよう印を残すこと", () => {
      pressEdge(/^2行3列の点/, "ArrowDown");
      pressEdge(/^2行3列の点/, "ArrowDown");

      const cues = listCues();

      expect(cues).toEqual(["mark", "mark", "mark", "mark"]);
    });

    test("0のまわりに引くと、赤くなるのを待ってから、何に当たったかを言うこと", () => {
      pressEdge(/^3行3列の点/, "ArrowRight");
      const before = screen.queryByText(
        "0のまわりの線が数字より多くなっています",
      );
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));

      const after = screen.queryByText(
        "0のまわりの線が数字より多くなっています",
      );

      expect(before).toBeNull();
      expect(after).not.toBeNull();
      expect(listCues()).toEqual(["mark"]);
    });

    test("手が止まったら、印を引く所の1つだけにし、そこに引くことを言うこと", () => {
      const before = listCues();
      act(() => vi.advanceTimersByTime(IDLE_HINT_DELAY_MS));

      const after = listCues();

      expect(before).toEqual(["mark", "mark", "mark", "mark"]);
      expect(after).toEqual(["mark", "recall"]);
      expect(screen.queryByText("ここに線を引きます")).not.toBeNull();
    });
  });

  describe("最後の手順で、手が止まって引く所を示している場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={atLastStep}
          onClose={vi.fn()}
        />,
      );
      act(() => vi.advanceTimersByTime(IDLE_HINT_DELAY_MS));
    });

    test("行き止まりになる辺を選ぶと、わけを言い、その辺を除いた、選べる所のすべてに印を付けること", () => {
      pressEdge(/^4行3列の点/, "ArrowDown");

      const headline = screen.queryByText(deadEndHeadline);
      const markCount = countMarks();

      expect(headline).not.toBeNull();
      expect(markCount).toBe(3);
    });
  });

  describe("最後の手順で、行き止まりになる辺を選んだ場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={performTutorialAction(
            loopPuzzleTutorial,
            atLastStep,
            { type: "press-edge", edge: 37, button: "primary" },
          )}
          onClose={vi.fn()}
        />,
      );
    });

    test("手が止まったら、わけを残したまま、引く所を1つだけ示すこと", () => {
      act(() => vi.advanceTimersByTime(IDLE_HINT_DELAY_MS));

      const headline = screen.queryByText(deadEndHeadline);
      const detail = screen.queryByText("ここに線を引きます");
      const markCount = countMarks();

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(markCount).toBe(1);
    });

    describe("引く所を1つだけ示す直前の場合", () => {
      beforeEach(() => {
        act(() => vi.advanceTimersByTime(IDLE_HINT_DELAY_MS - 1));
      });

      test("もう一度その辺を選ぶと、手が止まるまでを測り直すこと", () => {
        pressEdge(/^4行3列の点/, "ArrowDown");
        act(() => vi.advanceTimersByTime(IDLE_HINT_DELAY_MS - 1));

        const markCount = countMarks();

        expect(markCount).toBe(3);
      });
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={handedOver}
          onClose={vi.fn()}
        />,
      );
    });

    test("ヒントを押すまで印を出さず、押すと引く所を示し、次の手で消すこと", () => {
      const before = listCues();
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const hinted = listCues();
      pressEdge(/^1行1列の点/, "ArrowRight");

      const after = listCues();

      expect(before).toEqual([]);
      expect(hinted).toEqual(["mark", "recall"]);
      expect(after).toEqual([]);
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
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
        <LoopPuzzleTutorial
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
