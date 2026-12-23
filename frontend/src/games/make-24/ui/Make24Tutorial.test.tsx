import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  make24Tutorial,
  make24TutorialLastCombination,
} from "@/games/make-24/tutorial/tutorial";
import { Make24Tutorial } from "@/games/make-24/ui/Make24Tutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

type Progress = ReturnType<typeof startInSteps>;

function startInSteps() {
  return finishTutorialIntro(startTutorial(make24Tutorial));
}

const stepCombinations = make24Tutorial.steps.map(
  ({ combination }) => combination,
);

function finishSteps(count: number): Progress {
  return stepCombinations.slice(0, count).reduce(
    (progress, combination) =>
      performTutorialAction(make24Tutorial, progress, {
        type: "combine",
        combination,
      }),
    startInSteps(),
  );
}

const completedProgress = completeTutorial(
  performTutorialAction(make24Tutorial, finishSteps(2), {
    type: "combine",
    combination: make24TutorialLastCombination,
  }),
);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function press(...names: readonly string[]): void {
  for (const name of names) {
    fireEvent.click(
      document.querySelector(`[data-key-target="${name}"]`) ?? document.body,
    );
  }
}

function waitForResult(): void {
  act(() => {
    vi.runAllTimers();
  });
}

function listCuedTargets(kind: "mark" | "pointer"): (string | null)[] {
  return Array.from(
    document.querySelectorAll("[data-overlaid-target]"),
    (overlay) =>
      overlay.querySelector(`[data-tutorial-cue="${kind}"]`)
        ? overlay.getAttribute("data-overlaid-target")
        : null,
  ).filter((target) => target !== null);
}

function listPressedNames(): (string | null)[] {
  return screen
    .queryAllByRole("button", { pressed: true })
    .map((button) => button.getAttribute("aria-label"));
}

describe("Make24Tutorial", () => {
  const onClose = vi.fn();
  const onStart = vi.fn();

  function renderTutorial(initialProgress: Progress) {
    render(
      <Make24Tutorial
        open
        playStart={{ difficulty: "2", onStart }}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(startInSteps());
    });

    test("数・記号・数の順に、押す所へ印を移すこと", () => {
      const first = listCuedTargets("pointer");
      press("card-3");
      const second = listCuedTargets("pointer");
      press("operator-1");
      const third = listCuedTargets("pointer");

      expect(first).toEqual(["card-3"]);
      expect(second).toEqual(["operator-1"]);
      expect(third).toEqual(["card-1"]);
    });

    test("印のほかを押すと、選ばず、印を濃くし直すこと", () => {
      press("card-0");

      const pressed = listPressedNames();
      const recall = document.querySelector('[data-tutorial-cue="recall"]');

      expect(pressed).toEqual([]);
      expect(recall).not.toBeNull();
    });

    test("戻す手が無い間は、待ったを押せないこと", () => {
      const undoDisabled = screen.getByRole<HTMLButtonElement>("button", {
        name: "待った",
      }).disabled;

      expect(undoDisabled).toBe(true);
    });

    test("印の所を押し終えると、できた数を見せてから、次の一言へ替えること", () => {
      press("card-3", "operator-1", "card-1");
      const held = screen.queryByText(/10から2を引きます/);
      const acknowledged = document.querySelector(
        '[data-tutorial-cue="acknowledgement"]',
      );
      waitForResult();

      const next = screen.queryByText("24は3×8で作れます");

      expect(held).not.toBeNull();
      expect(acknowledged).not.toBeNull();
      expect(next).not.toBeNull();
    });
  });

  describe("3を作る手を選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(finishSteps(1));
    });

    test("使う2つの数に指の無い印を付け、選んだ数からは印を外すこと", () => {
      const before = listCuedTargets("mark");
      const pointers = listCuedTargets("pointer");
      press("card-2");
      const after = listCuedTargets("mark");

      expect(before).toEqual(["card-2", "card-0"]);
      expect(pointers).toEqual([]);
      expect(after).toEqual(["card-0"]);
    });

    test("外れた手の後は、待ったへ印を付け、数を押しても選ばないこと", () => {
      press("card-2", "operator-0", "card-0");
      waitForResult();
      press("card-1");

      const message = screen.queryByText("4+1は5になりました");
      const undoButton = screen.getByRole("button", { name: "待った" });
      const pressed = listPressedNames();

      expect(message).not.toBeNull();
      expect(
        undoButton.closest(".relative")?.querySelector("[data-tutorial-cue]"),
      ).not.toBeNull();
      expect(pressed).toEqual(["5、4+1"]);
    });

    test.each([
      [
        "待ったのボタン",
        () => fireEvent.click(screen.getByRole("button", { name: "待った" })),
      ],
      [
        "Backspace",
        () =>
          fireEvent.keyDown(
            document.querySelector('[data-key-target="card-0"]') ??
              document.body,
            { key: "Backspace" },
          ),
      ],
    ])(
      "外れた手の後に%sを押すと、計算の前へ戻り、1つ目の数を選んでおくこと",
      (_, undo) => {
        press("card-2", "operator-0", "card-0");
        waitForResult();
        undo();

        const message = screen.queryByText("24は3×8で作れます");
        const pressed = listPressedNames();

        expect(message).not.toBeNull();
        expect(pressed).toEqual(["4"]);
      },
    );
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(finishSteps(2));
    });

    test("ヒントを押すまで、印を付けないこと", () => {
      const pointersBefore = listCuedTargets("pointer");
      const marksBefore = listCuedTargets("mark");
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const pointersAfter = listCuedTargets("pointer");

      expect(pointersBefore).toEqual([]);
      expect(marksBefore).toEqual([]);
      expect(pointersAfter).toEqual(["card-1"]);
    });

    test("3から押し始めていても、ヒントで続きの所を示すこと", () => {
      press("card-0");
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const operator = listCuedTargets("pointer");
      press("operator-2");
      const card = listCuedTargets("pointer");

      expect(operator).toEqual(["operator-2"]);
      expect(card).toEqual(["card-1"]);
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("遊び始める操作で、開いていた難易度のプレイを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 2を遊ぶ" }));

      expect(onStart).toHaveBeenCalledOnce();
      expect(onClose).not.toHaveBeenCalled();
    });

    test("もう一度を押すと、導入を見せずに最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

      const pointed = listCuedTargets("pointer");

      expect(pointed).toEqual(["card-3"]);
    });
  });
});
