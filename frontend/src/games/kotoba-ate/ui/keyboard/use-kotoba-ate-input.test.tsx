import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";

const onAppendKana = vi.fn();
const onEraseKana = vi.fn();
const onPrepareForKana = vi.fn();
const onSubmit = vi.fn();

function renderInput({
  draft = "",
  draftReplaceable = false,
  disabled = false,
}: {
  draft?: string;
  draftReplaceable?: boolean;
  disabled?: boolean;
} = {}) {
  return renderHook(() =>
    useKotobaAteInput({
      draft,
      draftReplaceable,
      disabled,
      keyboardAreaRef: { current: null },
      onPrepareForKana,
      onAppendKana,
      onEraseKana,
      onChangeLastKanaForm: vi.fn(),
      onSubmit,
    }),
  ).result;
}

function pressKeys(keys: readonly string[]): void {
  for (const key of keys) {
    fireEvent.keyDown(document.body, { key });
  }
}

beforeEach(() => {
  onAppendKana.mockClear();
  onEraseKana.mockClear();
  onPrepareForKana.mockClear();
  onSubmit.mockClear();
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("useKotobaAteInput", () => {
  let input: ReturnType<typeof renderInput>;

  describe("まだ何も入れていない場合", () => {
    beforeEach(() => {
      input = renderInput();
    });

    test("ローマ字を1打ずつ読み、決まった文字を入れること", () => {
      pressKeys(["s", "y", "u", "k"]);

      expect(onAppendKana.mock.calls).toEqual([["しゅ"]]);
      expect(input.current.pendingRomaji).toBe("k");
    });

    test.each([
      ["英字", ["KeyK", "KeyA"], "か"],
      ["のばす音", ["Minus"], "ー"],
      ["「ん」を区切る記号", ["KeyN", "Quote"], "ん"],
    ])(
      "日本語入力がオンのままでも、キーの位置から%sを読むこと",
      (_, codes, expected) => {
        for (const code of codes) {
          fireEvent.keyDown(document.body, { key: "Process", code });
        }

        expect(onAppendKana.mock.calls).toEqual([[expected]]);
      },
    );

    test.each([
      ["修飾キーと一緒に押した英字", { key: "a", ctrlKey: true }],
      ["押し続けて繰り返した英字", { key: "a", repeat: true }],
    ])("%sを受けないこと", (_, keyDown) => {
      fireEvent.keyDown(document.body, keyDown);

      expect(onAppendKana).not.toHaveBeenCalled();
    });
  });

  describe("文字がそろっている場合", () => {
    beforeEach(() => {
      input = renderInput({ draft: "か".repeat(KOTOBA_ATE_WORD_LENGTH) });
    });

    test("打った英字を残さず、入りきらないことを知らせること", () => {
      pressKeys(["k"]);

      expect(input.current.pendingRomaji).toBe("");
      expect(onPrepareForKana).toHaveBeenCalledOnce();
    });
  });

  describe("使えない言葉が残っている場合", () => {
    beforeEach(() => {
      input = renderInput({
        draft: "か".repeat(KOTOBA_ATE_WORD_LENGTH),
        draftReplaceable: true,
      });
    });

    test("打った英字を、新しい言葉の打ちかけにすること", () => {
      pressKeys(["k"]);

      expect(onPrepareForKana).toHaveBeenCalledOnce();
      expect(input.current.pendingRomaji).toBe("k");
    });
  });

  describe("英字を1つ打ちかけている場合", () => {
    beforeEach(() => {
      input = renderInput({ draft: "か" });
      pressKeys(["n"]);
    });

    test("Backspace で、入れた文字ではなく打ちかけの英字を消すこと", () => {
      pressKeys(["Backspace"]);

      expect(input.current.pendingRomaji).toBe("");
      expect(onEraseKana).not.toHaveBeenCalled();
    });

    test("Enter で、残った n を「ん」にしてから決定すること", () => {
      pressKeys(["Enter"]);

      expect(onAppendKana).toHaveBeenCalledWith("ん");
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    test("画面のキーを押すと、打ちかけの英字を捨てること", () => {
      act(() => input.current.pressKana("か"));

      expect(input.current.pendingRomaji).toBe("");
      expect(onAppendKana.mock.calls).toEqual([["か"]]);
    });
  });

  describe("打ちかけの英字が無い場合", () => {
    beforeEach(() => {
      renderInput({ draft: "か" });
    });

    test("Backspace で、最後の文字を消すこと", () => {
      pressKeys(["Backspace"]);

      expect(onEraseKana).toHaveBeenCalledOnce();
    });

    test("Backspace を押し続けると、続けて消すこと", () => {
      fireEvent.keyDown(document.body, { key: "Backspace" });
      fireEvent.keyDown(document.body, { key: "Backspace", repeat: true });

      expect(onEraseKana).toHaveBeenCalledTimes(2);
    });
  });

  describe("「ん」にならない英字を打ちかけている場合", () => {
    beforeEach(() => {
      input = renderInput({ draft: "か" });
      pressKeys(["s"]);
    });

    test("Enter で決定しても、続きを打てるよう英字を残すこと", () => {
      pressKeys(["Enter"]);

      expect(onSubmit).toHaveBeenCalledOnce();
      expect(input.current.pendingRomaji).toBe("s");
    });
  });

  describe("画面の外側のボタンにフォーカスがある場合", () => {
    let outsideButton: HTMLButtonElement;

    beforeEach(() => {
      renderInput();
      outsideButton = document.createElement("button");
      document.body.append(outsideButton);
    });

    test("キーを受けないこと", () => {
      fireEvent.keyDown(outsideButton, { key: "a" });
      fireEvent.keyDown(outsideButton, { key: "Enter" });

      expect(onAppendKana).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe("入力を止めている場合", () => {
    beforeEach(() => {
      renderInput({ disabled: true });
    });

    test("キーを受けないこと", () => {
      pressKeys(["a"]);

      expect(onAppendKana).not.toHaveBeenCalled();
    });
  });
});
