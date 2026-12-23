import {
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
      interactionDisabled={false}
      ended={false}
      onPressKana={onPressKana}
      onChangeForm={vi.fn()}
      onErase={vi.fn()}
      onSubmit={onSubmit}
      onReplay={vi.fn()}
      onStartNewProblem={vi.fn()}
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

  test.each([
    ["は", null],
    ["な", "true"],
    ["", "true"],
  ])(
    "入力中の最後の文字が「%s」の言葉で、形を変えられるかを伝えること",
    (draft, expected) => {
      renderKeyboard({ draft });

      const unavailable = getKey(/゛゜小/).getAttribute("aria-disabled");

      expect(unavailable).toBe(expected);
    },
  );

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
    beforeEach(() => {
      renderKeyboard({ interactionDisabled: true, ended: true });
    });

    test("入力の操作の代わりに、始め直す操作を並べること", () => {
      const names = ["決定", "リセット", "別の問題"].map(
        (name) => screen.queryByRole("button", { name })?.textContent,
      );

      expect(names).toEqual([undefined, "リセット", "別の問題"]);
    });
  });
});
