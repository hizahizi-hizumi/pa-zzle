import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  type PearlLoopTutorialAction,
  pearlLoopTutorial,
} from "@/games/pearl-loop/tutorial/tutorial";
import { PearlLoopTutorial } from "@/games/pearl-loop/ui/PearlLoopTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

const started = finishTutorialIntro(startTutorial(pearlLoopTutorial));

function trace(...cells: readonly number[]): PearlLoopTutorialAction[] {
  return [
    { type: "begin-stroke", cell: cells[0]! },
    ...cells.slice(1).map((cell) => ({ type: "move-stroke", cell }) as const),
    { type: "end-stroke" },
  ];
}

function performAll(
  actions: readonly PearlLoopTutorialAction[],
  progress = started,
) {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pearlLoopTutorial, current, action),
    progress,
  );
}

function createStepStart(stepIndex: number) {
  return performAll(
    pearlLoopTutorial.steps
      .slice(0, stepIndex)
      .flatMap(({ path }) => trace(...path)),
  );
}

/** 手順を全部終えて、手を離した所。 */
const handedOver = createStepStart(pearlLoopTutorial.steps.length);
const branching = performAll(trace(13, 19), handedOver);
const completed = { ...started, phase: "completed" } as const;

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

/** 文節で分けて描くので、文を1つにつないで探す。 */
function queryHeadline({ headline }: { headline: string }): Element | null {
  const text = headline.replaceAll("\n", "");
  return (
    Array.from(document.querySelectorAll("[role=dialog] *")).find(
      (element) => element.textContent?.replaceAll("\n", "") === text,
    ) ?? null
  );
}

function countCues() {
  return {
    marks: document.querySelectorAll("[data-tutorial-cue='mark']").length,
    pointers: document.querySelectorAll("[data-tutorial-cue='pointer']").length,
  };
}

function focusCell(cell: number) {
  fireEvent.focus(document.querySelector(`[data-cell="${cell}"]`)!);
}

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

    const purpose = screen.getByText(
      pearlLoopTutorial.intro.purpose.replace("\n", " "),
    );

    expect(purpose).toBeTruthy();
  });

  describe("最初の手順の場合", () => {
    const [{ message, offStepMessage }] = pearlLoopTutorial.steps as [
      (typeof pearlLoopTutorial.steps)[0],
    ];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <PearlLoopTutorial open initialProgress={started} onClose={vi.fn()} />,
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("糸の引き方を言い、引き始めるマスに指を、着くマスに印を出すこと", () => {
      const headline = queryHeadline(message);

      expect(headline).toBeTruthy();
      expect(countCues()).toEqual({ marks: 1, pointers: 1 });
    });

    test("糸を引くと、本番と同じ音を鳴らすこと", () => {
      focusCell(18);
      pressArrow("ArrowRight", true);

      expect(listPlayedNames()).toEqual(["line-drawn"]);
    });

    test("手順に無い糸は、鳴らさずに戻し、印を濃くし直して、することを言うこと", () => {
      focusCell(0);
      pressArrow("ArrowRight", true);

      expect(listPlayedNames()).toEqual([]);
      expect(queryHeadline(offStepMessage)).toBeTruthy();
      expect(
        document.querySelectorAll("[data-tutorial-cue='recall']"),
      ).toHaveLength(1);
    });

    test("マスの真ん中を押すと、印を濃くし直して、することを言うこと", () => {
      const input = document.querySelector("[data-board-input]")!;
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 280, 280),
      );
      const touch = {
        pointerId: 1,
        isPrimary: true,
        pointerType: "touch",
        clientX: 40,
        clientY: 160,
      };

      fireEvent.pointerDown(input, touch);
      fireEvent.pointerUp(input, touch);

      expect(queryHeadline(offStepMessage)).toBeTruthy();
      expect(
        document.querySelectorAll("[data-tutorial-cue='recall']"),
      ).toHaveLength(1);
    });

    test("手順を終えると、引いた糸を見せてから、次の一言と印に替えること", () => {
      const next = pearlLoopTutorial.steps[1]!.message;
      focusCell(18);
      pressArrow("ArrowRight", true);
      const lingering = [queryHeadline(message), queryHeadline(next)];
      const cuesWhileLingering = countCues();
      act(() => {
        vi.advanceTimersByTime(900);
      });

      expect(lingering[0]).toBeTruthy();
      expect(lingering[1]).toBeNull();
      expect(cuesWhileLingering).toEqual({ marks: 0, pointers: 0 });
      expect(queryHeadline(next)).toBeTruthy();
      expect(countCues()).toEqual({ marks: 1, pointers: 0 });
    });

    test("結果を見せている間に手順に無い所を触っても、次の手順の一言を見せること", () => {
      focusCell(18);
      pressArrow("ArrowRight", true);
      focusCell(0);
      pressArrow("ArrowRight", true);
      act(() => {
        vi.advanceTimersByTime(900);
      });

      expect(queryHeadline(pearlLoopTutorial.steps[1]!.message)).toBeTruthy();
    });
  });

  describe("手順の目標より長く糸を引いた直後の場合", () => {
    const trimmedMessage = { headline: "ここで引く糸だけを残しました" };
    const next = pearlLoopTutorial.steps[1]!.message;
    const touch = { pointerId: 1, isPrimary: true, pointerType: "touch" };

    function release() {
      fireEvent.pointerUp(document.querySelector("[data-board-input]")!, {
        ...touch,
        clientX: 160,
        clientY: 160,
      });
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <PearlLoopTutorial open initialProgress={started} onClose={vi.fn()} />,
      );
      const input = document.querySelector("[data-board-input]")!;
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 280, 280),
      );
      fireEvent.pointerDown(input, { ...touch, clientX: 40, clientY: 160 });
      fireEvent.pointerMove(input, { ...touch, clientX: 160, clientY: 160 });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("指を離すまで、残さなかったことの知らせを見せ続けること", () => {
      act(() => {
        vi.advanceTimersByTime(2500);
      });

      expect(queryHeadline(trimmedMessage)).toBeTruthy();
    });

    test("指を離すと、残さなかったことの知らせを読めるだけ見せてから、次の一言に替えること", () => {
      release();
      act(() => {
        vi.advanceTimersByTime(2400);
      });
      const whileReading = queryHeadline(trimmedMessage);
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(whileReading).toBeTruthy();
      expect(queryHeadline(next)).toBeTruthy();
    });
  });

  describe("最後の手順の目標で指を止め、次の一言が出た後の場合", () => {
    const touch = { pointerId: 1, isPrimary: true, pointerType: "touch" };

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <PearlLoopTutorial
          open
          initialProgress={performAll(
            trace(18, 12, 6, 0),
            createStepStart(pearlLoopTutorial.steps.length - 1),
          )}
          onClose={vi.fn()}
        />,
      );
      const input = document.querySelector("[data-board-input]")!;
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 280, 280),
      );
      fireEvent.pointerDown(input, { ...touch, clientX: 40, clientY: 40 });
      fireEvent.pointerMove(input, { ...touch, clientX: 80, clientY: 40 });
      act(() => {
        vi.advanceTimersByTime(900);
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("指を離さずに先へ続けると、残さなかったことを知らせること", () => {
      const before = queryHeadline(pearlLoopTutorial.freePlay);

      fireEvent.pointerMove(document.querySelector("[data-board-input]")!, {
        ...touch,
        clientX: 120,
        clientY: 40,
      });

      expect(before).toBeTruthy();
      expect(
        queryHeadline({ headline: "ここで引く糸だけを残しました" }),
      ).toBeTruthy();
    });
  });

  test("塞がった隣を見る手順で、真珠と塞がったマスを浮かび上がらせること", () => {
    const stepIndex = 4;
    render(
      <PearlLoopTutorial
        open
        initialProgress={createStepStart(stepIndex)}
        onClose={vi.fn()}
      />,
    );

    const spotlights = screen
      .getByRole("group", { name: /盤面/ })
      .querySelectorAll("[data-tutorial-spotlight]");

    expect(spotlights).toHaveLength(4);
    expect(
      queryHeadline(pearlLoopTutorial.steps[stepIndex]!.message),
    ).toBeTruthy();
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

    test("ヒントを求めるまで、印を出さないこと", () => {
      const cues = countCues();

      expect(cues).toEqual({ marks: 0, pointers: 0 });
    });

    test("ヒントを押すと、次に通し方が決まる真珠に印を付けること", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const cues = countCues();

      expect(cues).toEqual({ marks: 1, pointers: 0 });
    });
  });

  describe("糸が枝分かれした直後の場合", () => {
    const violation = { headline: "糸が枝分かれしています" };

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

    test("違反が続いてから、当たったルールの一言と、直す糸の印に替えること", () => {
      const shownAtOnce = queryHeadline(violation);
      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(shownAtOnce).toBeNull();
      expect(queryHeadline(violation)).toBeTruthy();
      expect(countCues()).toEqual({ marks: 1, pointers: 0 });
    });

    test("違反が残っている間は、触っても離しても、違反の一言を出したままにすること", () => {
      act(() => {
        vi.advanceTimersByTime(500);
      });
      const input = document.querySelector("[data-board-input]")!;
      const touch = { pointerId: 1, isPrimary: true, pointerType: "touch" };
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 280, 280),
      );

      fireEvent.pointerDown(input, { ...touch, clientX: 60, clientY: 60 });
      fireEvent.pointerMove(input, { ...touch, clientX: 100, clientY: 60 });
      const whileTracing = queryHeadline(violation);
      fireEvent.pointerMove(input, { ...touch, clientX: 60, clientY: 60 });
      fireEvent.pointerUp(input, { ...touch, clientX: 60, clientY: 60 });

      expect(whileTracing).toBeTruthy();
      expect(queryHeadline(violation)).toBeTruthy();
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
