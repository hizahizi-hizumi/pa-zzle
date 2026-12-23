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

beforeEach(() => {
  vi.useFakeTimers();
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

      const message = screen.queryByText(/計算の前に戻します/);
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
      press("card-1");
      wait(7000);
      const whileTrying = readPointed();
      wait(2000);

      const idle = readPointed();

      expect(before).toBeNull();
      expect(whileTrying).toBeNull();
      expect(idle).toBe("card-3");
    });

    test("外れた手の後は、待ったへ印を付け、数を押しても選ばないこと", () => {
      press("card-1", "operator-0", "card-2");
      wait(1000);
      press("card-0");

      const message = screen.queryByText("7+8は15になりました");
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

      const message = screen.queryByText(/まず4を作ります/);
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

    test("別の数と記号を選んでいるときのヒントは、選んだ記号を外す所から示すこと", () => {
      press("card-0", "operator-0");
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const first = readPointed();
      press("operator-0");

      const second = readPointed();

      expect(first).toBe("operator-0");
      expect(second).toBe("card-1");
    });

    test("24へ届かなくなった後のヒントは、待ったを示すこと", () => {
      press("card-1", "operator-0", "card-0");
      wait(1000);
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const pointed = readPointed();

      expect(pointed).toBe("undo");
    });

    test("24を作った直後は、完成の一言を先に出さないこと", () => {
      Element.prototype.animate = vi.fn(
        () =>
          ({
            finished: new Promise(() => {}),
            cancel() {},
          }) as unknown as Animation,
      );
      press("card-1", "operator-1", "card-0", "operator-2", "card-2");
      wait(CLEAR_GOLD_START_MS - 1);
      const early = screen.queryByText("24ができました");
      wait(1);

      const message = screen.queryByText("24ができました");

      expect(early).toBeNull();
      expect(message).not.toBeNull();
    });

    test("24を作ると、完成の一言を見せ、振り返りと本番へ進む操作を出すこと", () => {
      press("card-1", "operator-1", "card-0", "operator-2", "card-2");
      wait(5000);

      const message = screen.queryByText("24ができました");
      const recap = screen.getByRole("list", { name: "覚えたルール" });
      fireEvent.click(screen.getByRole("button", { name: "レベル 2を遊ぶ" }));

      expect(message).not.toBeNull();
      expect(recap.children).toHaveLength(3);
      expect(onStart).toHaveBeenCalledOnce();
      expect(onClose).not.toHaveBeenCalled();
    });

    test("もう一度を押すと、導入を見せずに最初の手順から始めること", () => {
      press("card-1", "operator-1", "card-0", "operator-2", "card-2");
      wait(5000);
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

      const pointed = readPointed();
      const names = listCardNames();

      expect(pointed).toBe("card-2");
      expect(names).toEqual(["1", "7", "8", "12"]);
    });
  });

  test("計算でフォーカスのある札が無くなった後も、キーで完成まで進められること", () => {
    renderTutorial(perform());
    getTarget("card-2").focus();

    pressKeys("8", "+", "7");
    const vanished = getTarget("card-2");
    wait(1000);
    pressKeys("Backspace");
    wait(1000);
    press("card-3");
    pressKeys("-", "8");
    wait(1000);
    pressKeys("7", "-", "1", "*", "4");
    wait(5000);

    const message = screen.queryByText("24ができました");

    expect(vanished).toBeNull();
    expect(message).not.toBeNull();
  });
});
