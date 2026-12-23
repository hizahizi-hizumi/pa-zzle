import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  type Make24TutorialAction,
  make24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import { CLEAR_GOLD_START_MS } from "@/games/make-24/ui/board/clear/clear-timing";
import { Make24Tutorial } from "@/games/make-24/ui/Make24Tutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

type Progress = ReturnType<typeof perform>;

function perform(...actions: readonly Make24TutorialAction[]) {
  return actions.reduce(
    (progress, action) =>
      performTutorialAction(make24Tutorial, progress, action),
    finishTutorialIntro(startTutorial(make24Tutorial)),
  );
}

const demonstrate = {
  type: "combine",
  combination: { firstIndex: 2, operator: "add", secondIndex: 1 },
} as const satisfies Make24TutorialAction;
const undoDemonstration = {
  type: "undo",
} as const satisfies Make24TutorialAction;
const makeFour = {
  type: "combine",
  combination: { firstIndex: 3, operator: "subtract", secondIndex: 2 },
} as const satisfies Make24TutorialAction;
const makeSix = {
  type: "combine",
  combination: { firstIndex: 1, operator: "subtract", secondIndex: 0 },
} as const satisfies Make24TutorialAction;
const makeTen = {
  type: "combine",
  combination: { firstIndex: 0, operator: "add", secondIndex: 2 },
} as const satisfies Make24TutorialAction;

const makeTwentyFour = {
  type: "combine",
  combination: { firstIndex: 0, operator: "multiply", secondIndex: 2 },
} as const satisfies Make24TutorialAction;
const completed = completeTutorial(
  perform(demonstrate, undoDemonstration, makeFour, makeSix, makeTwentyFour),
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
});

function getTarget(name: string): HTMLElement {
  return document.querySelector<HTMLElement>(`[data-key-target="${name}"]`)!;
}

function press(...names: readonly string[]): void {
  for (const name of names) {
    fireEvent.click(getTarget(name));
  }
}

function pressKeys(...keys: readonly string[]): void {
  for (const key of keys) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
  }
}

function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getUndoButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: "待った" });
}

/** 指の付いた所。待ったは `undo` とする。 */
function readPointed(): string | null {
  const pointer = document.querySelector('[data-tutorial-cue="pointer"]');
  const target = pointer?.closest("[data-overlaid-target]");
  return pointer && !target
    ? "undo"
    : (target?.getAttribute("data-overlaid-target") ?? null);
}

function listCardNames(): (string | null)[] {
  return Array.from(document.querySelectorAll("[data-key-target^=card]")).map(
    (card) => card.getAttribute("aria-label"),
  );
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

  describe("計算の仕方を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(perform());
    });

    test("数・記号・数の順に、押す所へ印を移すこと", () => {
      const first = readPointed();
      press("card-2");
      const second = readPointed();
      press("operator-0");
      const third = readPointed();

      expect([first, second, third]).toEqual([
        "card-2",
        "operator-0",
        "card-1",
      ]);
    });

    test("印のほかを押すと、選ばず、印を濃くし直すこと", () => {
      press("card-0");

      const pressed = listPressedNames();
      const recall = document.querySelector('[data-tutorial-cue="recall"]');

      expect(pressed).toEqual([]);
      expect(recall).not.toBeNull();
    });

    test("戻す手が無い間は、待ったを押せないこと", () => {
      const undoDisabled = getUndoButton().disabled;

      expect(undoDisabled).toBe(true);
    });

    test("押し終えると、できた数を見せてから、待ったを押す一言と印へ替えること", () => {
      press("card-2", "operator-0", "card-1");
      const heldMessage = screen.queryByText(/8に7を足します/);
      const heldPointed = readPointed();
      const acknowledged = document.querySelector(
        '[data-tutorial-cue="acknowledgement"]',
      );
      wait(1000);

      const message = screen.queryByText(/15を8と7に戻します/);
      const pointed = readPointed();

      expect(heldMessage).not.toBeNull();
      expect(heldPointed).toBeNull();
      expect(acknowledged).not.toBeNull();
      expect(message).not.toBeNull();
      expect(pointed).toBe("undo");
    });
  });

  describe("使う数と記号を選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(perform(demonstrate, undoDemonstration));
    });

    test("押す所を示さず、手が止まったときだけ、次に押す所を示すこと", () => {
      const before = readPointed();
      wait(7000);
      press("card-0");
      wait(7000);
      const whileTrying = readPointed();
      wait(2000);

      const idle = readPointed();

      expect(before).toBeNull();
      expect(whileTrying).toBeNull();
      expect(idle).toBe("card-3");
    });

    test("7と−を選んで手が止まったら、続けて押す1を示すこと", () => {
      press("card-1", "operator-1");
      wait(8000);

      const pointed = readPointed();

      expect(pointed).toBe("card-0");
    });

    test("数を選んでいる間に Esc を押すと、選びだけを外し、チュートリアルを閉じないこと", () => {
      press("card-1");
      pressKeys("Escape");

      const pressed = listPressedNames();

      expect(pressed).toEqual([]);
      expect(onClose).not.toHaveBeenCalled();
    });

    test("何も選んでいなければ、Esc でチュートリアルを閉じること", () => {
      pressKeys("Escape");

      expect(onClose).toHaveBeenCalledOnce();
    });

    test("外れた手の後は、待ったへ印を付け、数を押しても選ばないこと", () => {
      press("card-1", "operator-0", "card-2");
      wait(1000);
      press("card-0");

      const message = screen.queryByText(/7\+8は15になるので/);
      const pointed = readPointed();
      const pressed = listPressedNames();

      expect(message).not.toBeNull();
      expect(pointed).toBe("undo");
      expect(pressed).toEqual(["15、7+8"]);
    });

    test("待ったを押すと、計算の前へ戻り、1つ目の数を選んでおくこと", () => {
      press("card-1", "operator-0", "card-2");
      wait(1000);
      fireEvent.click(getUndoButton());

      const message = screen.queryByText(/4に6を掛けると/);
      const pressed = listPressedNames();

      expect(message).not.toBeNull();
      expect(pressed).toEqual(["7"]);
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(perform(demonstrate, undoDemonstration, makeFour));
    });

    test("ヒントを押すまでは、手が止まっても印を付けないこと", () => {
      wait(20_000);
      const before = readPointed();
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const after = readPointed();
      const message = screen.queryByText(/6を作ります/);

      expect(before).toBeNull();
      expect(after).toBe("card-1");
      expect(message).not.toBeNull();
    });

    test("別の数と記号を選んでいるときのヒントは、選びを外し、示す手の1つ目から示すこと", () => {
      press("card-0", "operator-0");
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const pointed = readPointed();
      const pressed = listPressedNames();

      expect(pointed).toBe("card-1");
      expect(pressed).toEqual([]);
    });

    test("ヒントと違う数を押すと、ヒントを消し、もう一度求められるようにすること", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      press("card-0");

      const pointed = readPointed();
      const hintButton = screen.queryByRole("button", { name: "ヒント" });

      expect(pointed).toBeNull();
      expect(hintButton).not.toBeNull();
    });

    test("24へ届かなくなった後のヒントは、待ったを示すこと", () => {
      press("card-1", "operator-0", "card-0");
      wait(1000);
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const pointed = readPointed();

      expect(pointed).toBe("undo");
    });
  });

  describe("最後の1つが24でない場合", () => {
    beforeEach(() => {
      renderTutorial(
        perform(demonstrate, undoDemonstration, makeFour, makeSix, makeTen),
      );
    });

    test("数を押すと、本番と同じく待ったを跳ねさせること", () => {
      const animate = vi.fn(() => ({ cancel() {} }) as unknown as Animation);
      Element.prototype.animate = animate;
      press("card-2");

      const nudged = animate.mock.contexts.some(
        (element) =>
          element instanceof HTMLElement &&
          element.dataset.onlyWayForward === "true",
      );

      expect(nudged).toBe(true);
    });
  });

  describe("6と4から24を作った場合", () => {
    beforeEach(() => {
      Element.prototype.animate = vi.fn(
        () =>
          ({
            finished: new Promise(() => {}),
            cancel() {},
          }) as unknown as Animation,
      );
      renderTutorial(
        perform(demonstrate, undoDemonstration, makeFour, makeSix),
      );
      press("card-0", "operator-2", "card-2");
    });

    test("金になり始めるまでは、完成の一言を出さないこと", () => {
      wait(CLEAR_GOLD_START_MS - 1);

      const message = screen.queryByText("24ができました");

      expect(message).toBeNull();
    });

    test("金になり始めたら、完成の一言を出すこと", () => {
      wait(CLEAR_GOLD_START_MS);

      const message = screen.queryByText("24ができました");

      expect(message).not.toBeNull();
    });
  });

  describe("完成を見せ終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completed);
    });

    test("完成の一言と、覚えたルールを見せること", () => {
      const message = screen.queryByText("24ができました");
      const recap = screen.getByRole("list", { name: "覚えたルール" });

      expect(message).not.toBeNull();
      expect(recap.children).toHaveLength(3);
    });

    test("本番へ進む操作で、本番を始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 2を遊ぶ" }));

      expect(onStart).toHaveBeenCalledOnce();
      expect(onClose).not.toHaveBeenCalled();
    });

    test("もう一度を押すと、導入を見せずに最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

      const pointed = readPointed();
      const names = listCardNames();

      expect(pointed).toBe("card-2");
      expect(names).toEqual(["1", "7", "8", "12"]);
    });
  });

  describe("プレイ中のメニューから開いて完成を見せ終えた場合", () => {
    beforeEach(() => {
      render(
        <Make24Tutorial open initialProgress={completed} onClose={onClose} />,
      );
    });

    test("プレイ中の問題へのつながりを言い、プレイへ戻れること", () => {
      const message = screen.queryByText("プレイ中の問題と同じルールです");
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(message).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("計算で札が無くなり、フォーカスが盤面を離れている場合", () => {
    beforeEach(() => {
      renderTutorial(perform(demonstrate));
    });

    test("Backspace で待ったを受けること", () => {
      const focusedTarget =
        document.activeElement?.closest("[data-key-target]");
      pressKeys("Backspace");

      const names = listCardNames();

      expect(focusedTarget).toBeNull();
      expect(names).toEqual(["1", "7", "8", "12"]);
    });
  });
});
