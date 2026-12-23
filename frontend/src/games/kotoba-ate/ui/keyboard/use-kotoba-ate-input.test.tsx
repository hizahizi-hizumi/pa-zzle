import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";

const onAppendKana = vi.fn();
const onEraseKana = vi.fn();
const onSubmit = vi.fn();

function renderInput({
  draft = "",
  disabled = false,
}: {
  draft?: string;
  disabled?: boolean;
} = {}) {
  return renderHook(() =>
    useKotobaAteInput({
      draft,
      disabled,
      keyboardAreaRef: { current: null },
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
  onSubmit.mockClear();
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("useKotobaAteInput", () => {
  test("ローマ字を1打ずつ読み、決まった文字を入れること", () => {
    const input = renderInput();
    pressKeys(["s", "y", "u", "k"]);

    expect(onAppendKana.mock.calls).toEqual([["しゅ"]]);
    expect(input.current.pendingRomaji).toBe("k");
  });

  test("日本語入力がオンのままでも、キーの位置から英字を読むこと", () => {
    renderInput();
    fireEvent.keyDown(document.body, { key: "Process", code: "KeyA" });

    expect(onAppendKana).toHaveBeenCalledWith("あ");
  });

  test("文字がそろっているときは、打った英字を残さないこと", () => {
    const input = renderInput({ draft: "か".repeat(KOTOBA_ATE_WORD_LENGTH) });
    pressKeys(["k"]);

    expect(input.current.pendingRomaji).toBe("");
  });

  describe("英字を1つ打ちかけている場合", () => {
    let input: ReturnType<typeof renderInput>;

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

  test("打ちかけが無いときの Backspace で、最後の文字を消すこと", () => {
    renderInput({ draft: "か" });
    pressKeys(["Backspace"]);

    expect(onEraseKana).toHaveBeenCalledOnce();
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

  test.each([
    ["入力を止めている間", { disabled: true }, { key: "a" }],
    ["修飾キーを押している間", {}, { key: "a", ctrlKey: true }],
    ["押し続けの繰り返し", {}, { key: "a", repeat: true }],
  ])("%s は受けないこと", (_, options, keyDown) => {
    renderInput(options);
    fireEvent.keyDown(document.body, keyDown);

    expect(onAppendKana).not.toHaveBeenCalled();
  });
});
