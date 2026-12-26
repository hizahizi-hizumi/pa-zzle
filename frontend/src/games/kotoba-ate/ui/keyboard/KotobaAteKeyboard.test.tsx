import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

const onPressKana = vi.fn();
const onSubmit = vi.fn();
const onChangeForm = vi.fn();
const onErase = vi.fn();
const onStartNewProblem = vi.fn();

function RowSelectingKeyboard(
  props: Omit<ComponentProps<typeof KotobaAteKeyboard>, "rowSelection">,
) {
  const [selectedRowIndex, setSelectedRowIndex] = useState(0);
  return (
    <KotobaAteKeyboard
      rowSelection={{ selectedRowIndex, onSelectRow: setSelectedRowIndex }}
      {...props}
    />
  );
}

function createKeyboard(
  overrides: Partial<ComponentProps<typeof RowSelectingKeyboard>> = {},
) {
  return (
    <RowSelectingKeyboard
      kanaMarks={
        new Map([
          ["は", "absent"],
          ["ば", "elsewhere"],
        ])
      }
      changeableKana={null}
      erasable
      guessesLeft={6}
      complete={false}
      interactionDisabled={false}
      ended={false}
      cleared={false}
      onPressKana={onPressKana}
      onChangeForm={onChangeForm}
      onErase={onErase}
      onSubmit={onSubmit}
      onReplay={vi.fn()}
      onStartNewProblem={onStartNewProblem}
      {...overrides}
    />
  );
}

function renderKeyboard(
  overrides?: Partial<ComponentProps<typeof RowSelectingKeyboard>>,
) {
  return render(createKeyboard(overrides));
}

function getKey(name: RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

function getKanaKey(kana: string): HTMLElement {
  return getKey(new RegExp(`^${kana}($|、|。)`));
}

function listKanaKeyNames(): (string | null)[] {
  const rowGroup = screen.queryByRole("group", { name: "行" });
  return within(screen.getByRole("group", { name: "文字のキー" }))
    .getAllByRole("button")
    .filter((key) => !rowGroup?.contains(key))
    .map((key) => key.getAttribute("aria-label"))
    .filter((name) => name !== null && name !== "決定");
}

function listSelectedRows(): (string | null)[] {
  return screen
    .getAllByRole("button", { pressed: true })
    .map((tab) => tab.getAttribute("aria-label"));
}

function touch(key: HTMLElement, pointerId: number): void {
  fireEvent.pointerDown(key, {
    pointerId,
    pointerType: "touch",
    isPrimary: pointerId === 1,
  });
}

function stubWideScreen(wide: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: wide,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

beforeEach(() => {
  onPressKana.mockClear();
  onSubmit.mockClear();
  onChangeForm.mockClear();
  onErase.mockClear();
  onStartNewProblem.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("KotobaAteKeyboard", () => {
  describe("狭い画面の場合", () => {
    beforeEach(() => {
      stubWideScreen(false);
      renderKeyboard();
    });

    test("始めは「あ」の行を選び、その行の文字だけを出すこと", () => {
      const names = listKanaKeyNames();

      expect(listSelectedRows()).toEqual(["あ行"]);
      expect(names).toEqual(["あ", "い", "う", "え", "お"]);
    });

    test.each([
      ["や行", ["や", "ゆ", "よ"]],
      ["わ行", ["わ", "を", "ん", "ー"]],
    ])("「%s」を選ぶと、その行の文字に替えること", (row, expected) => {
      touch(getKey(new RegExp(`^${row}$`)), 1);

      const names = listKanaKeyNames();

      expect(listSelectedRows()).toEqual([row]);
      expect(names).toEqual(expected);
    });

    test("文字を入れても「決定」を押しても、選んだ行を変えないこと", () => {
      touch(getKey(/^か行$/), 1);
      touch(getKanaKey("き"), 1);
      fireEvent.click(getKey(/^決定$/), { detail: 0 });

      const selected = listSelectedRows();

      expect(selected).toEqual(["か行"]);
      expect(onPressKana.mock.calls).toEqual([["き"]]);
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    test("行を押した指を離す前に、もう1本の指で押した文字も受けること", () => {
      touch(getKey(/^か行$/), 1);
      touch(getKanaKey("こ"), 2);
      touch(getKey(/^ま行$/), 3);
      touch(getKanaKey("も"), 4);

      expect(onPressKana.mock.calls).toEqual([["こ"], ["も"]]);
    });

    test("調べた結果を、行の名前には付けず、文字ごとに伝えること", () => {
      const row = getKey(/^は行$/);
      touch(row, 1);

      const name = getKanaKey("は").getAttribute("aria-label");

      expect(row.getAttribute("aria-label")).toBe("は行");
      expect(name).toBe("は、入っていない。ば、場所が違う");
    });
  });

  describe("広い画面の場合", () => {
    beforeEach(() => {
      stubWideScreen(true);
      renderKeyboard();
    });

    test("行を選ばせずに、五十音をすべて出すこと", () => {
      const names = listKanaKeyNames();

      expect(names).toHaveLength(
        kotobaAteKeyColumns.flat().filter(Boolean).length,
      );
      expect(screen.queryByRole("group", { name: "行" })).toBeNull();
    });

    test("小さい文字は、調べたものだけを出すこと", () => {
      const shown = ["は", "ひ"].map((kana) => getKanaKey(kana).textContent);

      expect(shown).toEqual(["はば", "ひ"]);
    });
  });

  describe("狭い画面で、図として一部の列を指定した場合", () => {
    beforeEach(() => {
      stubWideScreen(false);
      renderKeyboard({
        figure: { columns: ["な", "ま"], actions: [], hint: null },
      });
    });

    test("本番と同じにすべての行から選ばせること", () => {
      const rows = within(
        screen.getByRole("group", { name: "行" }),
      ).getAllByRole("button");

      expect(rows).toHaveLength(kotobaAteKeyColumns.length);
    });
  });

  describe("広い画面で、図として一部の列を指定した場合", () => {
    beforeEach(() => {
      stubWideScreen(true);
      renderKeyboard({
        figure: { columns: ["な", "ま"], actions: [], hint: null },
      });
    });

    test("指定した列だけを出すこと", () => {
      const names = listKanaKeyNames();

      expect(names).toEqual([..."なにぬねのまみむめも"]);
    });
  });

  describe("狭い画面で、図として列を1つも指定しない場合", () => {
    beforeEach(() => {
      stubWideScreen(false);
      renderKeyboard({
        figure: { columns: [], actions: ["submit"], hint: null },
      });
    });

    test("文字のキーを出さないこと", () => {
      const keys = screen.getAllByRole("button");

      expect(keys).toEqual([getKey(/^決定$/)]);
    });
  });

  describe.each([
    ["狭い画面", false, ["あ", "う"]],
    ["広い画面", true, ["か", "ま"]],
  ])("%sで言葉を入れている間の場合", (_, wide, [first = "", second = ""]) => {
    beforeEach(() => {
      stubWideScreen(wide);
      renderKeyboard();
    });

    test("重ねて押した2つ目の指も、触れてすぐに受けること", () => {
      touch(getKanaKey(first), 1);
      touch(getKanaKey(second), 2);

      expect(onPressKana.mock.calls).toEqual([[first], [second]]);
    });

    test("指で押した後に続く click を、もう1回と数えないこと", () => {
      const key = getKanaKey(first);
      touch(key, 1);
      fireEvent.click(key, { detail: 1 });

      expect(onPressKana).toHaveBeenCalledOnce();
    });

    test("マウスで押してもフォーカスを移さないこと", () => {
      const key = getKanaKey(first);
      const mouseDown = createEvent.mouseDown(key);
      fireEvent(key, mouseDown);

      expect(mouseDown.defaultPrevented).toBe(true);
    });

    test("フォーカスしたキーをキーボードで押すと受けること", () => {
      fireEvent.click(getKanaKey(first), { detail: 0 });

      expect(onPressKana).toHaveBeenCalledWith(first);
    });
  });

  describe.each([
    ["「は」の", "は", null, 1],
    ["「な」の", "な", "true", 0],
    ["無い", null, "true", 0],
  ])(
    "形を変える文字が%s場合",
    (_, changeableKana, expectedDisabled, expectedCalls) => {
      beforeEach(() => {
        renderKeyboard({ changeableKana });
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

  describe.each([
    ["「消す」", /^消す$/, { erasable: true }, { erasable: false }],
    ["「決定」", /^決定$/, { complete: true }, { complete: false }],
  ])("%sにフォーカスしている場合", (_, name, before, after) => {
    let rerender: ReturnType<typeof renderKeyboard>["rerender"];

    beforeEach(() => {
      ({ rerender } = renderKeyboard(before));
      getKey(name).focus();
    });

    test("文字が消えてキーの見え方が変わっても、フォーカスを残すこと", () => {
      rerender(createKeyboard(after));
      const focused = document.activeElement;

      expect(focused).toBe(getKey(name));
    });
  });

  describe("あと3回決定できる場合", () => {
    beforeEach(() => {
      renderKeyboard({ guessesLeft: 3 });
    });

    test("残りの回数を「決定」の中に見せること", () => {
      const guessesLeft = within(getKey(/^決定$/)).queryByText("あと3回");

      expect(guessesLeft).not.toBeNull();
    });
  });

  describe.each([
    ["狭い画面", false, 5],
    ["広い画面", true, kotobaAteKeyColumns.flat().filter(Boolean).length],
  ])("%sで回数を使い切った場合", (_, wide, expectedKanaKeyCount) => {
    beforeEach(() => {
      stubWideScreen(wide);
      renderKeyboard({ interactionDisabled: true, ended: true });
    });

    test("調べた結果を見返せるよう、文字のキーを残すこと", () => {
      const kanaKeyNames = listKanaKeyNames();

      expect(kanaKeyNames).toHaveLength(expectedKanaKeyCount);
    });
  });

  describe("入力を止めている場合", () => {
    beforeEach(() => {
      renderKeyboard({ interactionDisabled: true });
    });

    test.each([/^あ$/, /^か行$/, /^消す$/, /^決定$/])(
      "「%s」のキーに触れて離しても受けないこと",
      (name) => {
        const key = getKey(name);
        fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
        fireEvent.pointerUp(key, { pointerId: 1, pointerType: "touch" });

        const calls = [onPressKana, onErase, onSubmit].flatMap(
          ({ mock }) => mock.calls,
        );

        expect(calls).toEqual([]);
        expect(listSelectedRows()).toEqual(["あ行"]);
      },
    );
  });

  describe("「消す」を押し続けた場合", () => {
    let rerender: ReturnType<typeof renderKeyboard>["rerender"];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      ({ rerender } = renderKeyboard());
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

    test.each([
      ["回数を使い切ってキーが外れる", { ended: true }],
      ["入力を受けなくなる", { interactionDisabled: true }],
    ])("%sと消すのをやめ、キーが戻っても続きを消さないこと", (_, change) => {
      rerender(createKeyboard(change));
      act(() => vi.advanceTimersByTime(1_000));
      rerender(createKeyboard());
      act(() => vi.advanceTimersByTime(1_000));

      expect(onErase).toHaveBeenCalledOnce();
    });

    test("押した指が失われると、消すのをやめること", () => {
      fireEvent.lostPointerCapture(getKey(/^消す$/), { pointerId: 1 });
      act(() => vi.advanceTimersByTime(1_000));

      expect(onErase).toHaveBeenCalledOnce();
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
      submitKey.parentElement!.setPointerCapture = capturePointer;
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
