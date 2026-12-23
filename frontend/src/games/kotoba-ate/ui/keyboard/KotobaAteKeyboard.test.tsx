import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";

const onPressKana = vi.fn();
const onSubmit = vi.fn();
const onChangeForm = vi.fn();
const onErase = vi.fn();
const onStartNewProblem = vi.fn();

function renderKeyboard(
  overrides: Partial<ComponentProps<typeof KotobaAteKeyboard>> = {},
): void {
  render(
    <KotobaAteKeyboard
      kanaMarks={
        new Map([
          ["は", "absent"],
          ["ば", "elsewhere"],
        ])
      }
      draft=""
      erasable
      complete={false}
      interactionDisabled={false}
      ended={false}
      onPressKana={onPressKana}
      onChangeForm={onChangeForm}
      onErase={onErase}
      onSubmit={onSubmit}
      onReplay={vi.fn()}
      onStartNewProblem={onStartNewProblem}
      {...overrides}
    />,
  );
}

function getKey(name: RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

beforeEach(() => {
  onPressKana.mockClear();
  onSubmit.mockClear();
  onChangeForm.mockClear();
  onErase.mockClear();
  onStartNewProblem.mockClear();
});

afterEach(cleanup);

describe("KotobaAteKeyboard", () => {
  describe("言葉を入れている間の場合", () => {
    beforeEach(() => {
      renderKeyboard();
    });

    test("1つのキーの中で、文字ごとに調べた結果を伝えること", () => {
      const name = getKey(/^は/).getAttribute("aria-label");

      expect(name).toBe("は、入っていない。ば、場所が違う");
    });

    test("重ねて押した2つ目の指も、触れてすぐに受けること", () => {
      fireEvent.pointerDown(getKey(/^か/), {
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
      });
      fireEvent.pointerDown(getKey(/^ま/), {
        pointerId: 2,
        pointerType: "touch",
        isPrimary: false,
      });

      expect(onPressKana.mock.calls).toEqual([["か"], ["ま"]]);
    });

    test("指で押した後に続く click を、もう1回と数えないこと", () => {
      const key = getKey(/^か/);
      fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
      fireEvent.click(key, { detail: 1 });

      expect(onPressKana).toHaveBeenCalledOnce();
    });

    test("マウスで押してもフォーカスを移さないこと", () => {
      const key = getKey(/^か/);
      const mouseDown = createEvent.mouseDown(key);
      fireEvent(key, mouseDown);

      expect(mouseDown.defaultPrevented).toBe(true);
    });

    test("フォーカスしたキーをキーボードで押すと受けること", () => {
      fireEvent.click(getKey(/^か/), { detail: 0 });

      expect(onPressKana).toHaveBeenCalledWith("か");
    });
  });

  describe.each([
    ["は", null, 1],
    ["な", "true", 0],
    ["", "true", 0],
  ])(
    "入力中の最後の文字が「%s」の場合",
    (draft, expectedDisabled, expectedCalls) => {
      beforeEach(() => {
        renderKeyboard({ draft });
      });

      test("形を変えられるかを伝え、変えられるだけ受けること", () => {
        const key = getKey(/゛゜小/);
        fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
        const unavailable = key.getAttribute("aria-disabled");

        expect(unavailable).toBe(expectedDisabled);
        expect(onChangeForm).toHaveBeenCalledTimes(expectedCalls);
      });
    },
  );

  describe.each([
    ["ある", true, null],
    ["無い", false, "true"],
  ])("消せる文字が%s場合", (_, erasable, expectedDisabled) => {
    beforeEach(() => {
      renderKeyboard({ erasable });
    });

    test("押せるかを「消す」で伝えること", () => {
      const unavailable = getKey(/^消す$/).getAttribute("aria-disabled");

      expect(unavailable).toBe(expectedDisabled);
    });
  });

  describe("入力を止めている場合", () => {
    beforeEach(() => {
      renderKeyboard({ draft: "かきくけ", interactionDisabled: true });
    });

    test.each([/^か/, /^消す$/, /^決定$/])(
      "「%s」のキーに触れて離しても受けないこと",
      (name) => {
        const key = getKey(name);
        fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
        fireEvent.pointerUp(key, { pointerId: 1, pointerType: "touch" });

        const calls = [onPressKana, onErase, onSubmit].flatMap(
          ({ mock }) => mock.calls,
        );

        expect(calls).toEqual([]);
      },
    );
  });

  describe("「消す」を押し続けた場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderKeyboard({ draft: "かきく" });
      fireEvent.pointerDown(getKey(/^消す$/), {
        pointerId: 1,
        pointerType: "touch",
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("離すまで続けて消すこと", () => {
      act(() => vi.advanceTimersByTime(1_000));
      const callsWhileHeld = onErase.mock.calls.length;
      fireEvent.pointerUp(getKey(/^消す$/), { pointerId: 1 });
      act(() => vi.advanceTimersByTime(1_000));

      expect(callsWhileHeld).toBeGreaterThan(2);
      expect(onErase).toHaveBeenCalledTimes(callsWhileHeld);
    });

    test("すぐ離すと1回だけ消すこと", () => {
      fireEvent.pointerUp(getKey(/^消す$/), { pointerId: 1 });
      act(() => vi.advanceTimersByTime(1_000));

      expect(onErase).toHaveBeenCalledOnce();
    });
  });

  describe("「決定」にマウスを押し下げた場合", () => {
    const mouse = { pointerId: 1, pointerType: "mouse", button: 0 };
    const capturePointer = vi.fn();
    let submitKey: HTMLElement;

    beforeEach(() => {
      capturePointer.mockClear();
      renderKeyboard();
      submitKey = getKey(/^決定$/);
      submitKey.setPointerCapture = capturePointer;
      fireEvent.pointerDown(submitKey, mouse);
    });

    test("外で離してもこのキーで受けられるよう、ポインターを捕まえること", () => {
      const capturedPointerIds = capturePointer.mock.calls;

      expect(capturedPointerIds).toEqual([[mouse.pointerId]]);
    });

    test("キーの中で離すと決定すること", () => {
      const callsWhilePressing = onSubmit.mock.calls.length;
      fireEvent.pointerUp(submitKey, { ...mouse, clientX: 0, clientY: 0 });

      expect(callsWhilePressing).toBe(0);
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    test("外へずらして離すと、その後にキーの上で離しても決定しないこと", () => {
      fireEvent.pointerUp(submitKey, { ...mouse, clientX: 50, clientY: 0 });
      fireEvent.pointerUp(submitKey, { ...mouse, clientX: 0, clientY: 0 });

      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe("使い切った場合", () => {
    const touch = { pointerId: 1, pointerType: "touch", clientX: 0 };

    function tapStartNewProblem(): void {
      const key = getKey(/^別の問題$/);
      fireEvent.pointerDown(key, touch);
      fireEvent.pointerUp(key, touch);
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["performance"] });
      renderKeyboard({ interactionDisabled: true, ended: true });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("前のキーを続けて押している指では始め直さないこと", () => {
      for (let count = 0; count < 10; count += 1) {
        vi.advanceTimersByTime(120);
        tapStartNewProblem();
      }

      expect(onStartNewProblem).not.toHaveBeenCalled();
    });

    test("間を置いて押すと始め直すこと", () => {
      vi.advanceTimersByTime(1_000);
      tapStartNewProblem();

      expect(onStartNewProblem).toHaveBeenCalledOnce();
    });

    test("入力の操作の代わりに、始め直す操作を並べること", () => {
      const names = ["決定", "リセット", "別の問題"].map(
        (name) => screen.queryByRole("button", { name })?.textContent,
      );

      expect(names).toEqual([undefined, "リセット", "別の問題"]);
    });
  });
});
