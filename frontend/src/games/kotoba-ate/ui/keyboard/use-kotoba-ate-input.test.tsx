import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import {
  createKotobaAteDraft,
  type KotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/draft";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";

const onPlaceKana = vi.fn();
const onEraseKana = vi.fn();
const onPrepareForKana = vi.fn();
const onStartInput = vi.fn();
const onSubmit = vi.fn();
const onSubmitUnfinished = vi.fn();
const nothingKnown = [null, null, null, null];

function renderInput({
  draft = "",
  knownKana = nothingKnown,
  draftReplaceable = false,
  replying = false,
  disabled = false,
  area = null,
}: {
  draft?: string | KotobaAteDraft;
  knownKana?: readonly (string | null)[];
  draftReplaceable?: boolean;
  replying?: boolean;
  disabled?: boolean;
  area?: HTMLElement | null;
} = {}) {
  return renderHook(() =>
    useKotobaAteInput({
      draft: typeof draft === "string" ? createKotobaAteDraft(4, draft) : draft,
      knownKana,
      draftReplaceable,
      replying,
      disabled,
      keyboardAreaRef: { current: area },
      onStartInput,
      onPrepareForKana,
      onPlaceKana,
      onEraseKana,
      onChangeKanaForm: vi.fn(),
      onSubmit,
      onSubmitUnfinished,
    }),
  ).result;
}

function pressKeys(keys: readonly string[]): void {
  for (const key of keys) {
    fireEvent.keyDown(document.body, { key });
  }
}

beforeEach(() => {
  onPlaceKana.mockClear();
  onEraseKana.mockClear();
  onPrepareForKana.mockClear();
  onStartInput.mockClear();
  onSubmit.mockClear();
  onSubmitUnfinished.mockClear();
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

      expect(onPlaceKana.mock.calls).toEqual([["しゅ", "romaji"]]);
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

        expect(onPlaceKana.mock.calls).toEqual([[expected, "romaji"]]);
      },
    );

    test.each([
      ["修飾キーと一緒に押した英字", { key: "a", ctrlKey: true }],
      ["押し続けて繰り返した英字", { key: "a", repeat: true }],
    ])("%sを受けないこと", (_, keyDown) => {
      fireEvent.keyDown(document.body, keyDown);

      expect(onPlaceKana).not.toHaveBeenCalled();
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

  describe("終わりの文字が分かっていて、残りがそろっている場合", () => {
    beforeEach(() => {
      input = renderInput({
        draft: "はんい",
        knownKana: [null, null, null, "ん"],
      });
    });

    test("n の1打のまま決定すると、分かった「ん」を打ってから決定すること", () => {
      pressKeys(["n", "Enter"]);

      expect(onPlaceKana.mock.calls).toEqual([["ん", "romaji"]]);
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(onPrepareForKana).not.toHaveBeenCalled();
    });
  });

  describe("空いた場所が無く、文字にならない英字を打ちかけている場合", () => {
    beforeEach(() => {
      input = renderInput({
        draft: "とらん",
        knownKana: [null, null, null, "く"],
      });
      pressKeys(["k"]);
    });

    test("そろっている言葉を、英字を捨てて決定すること", () => {
      const { complete } = input.current;
      pressKeys(["Enter"]);

      expect(complete).toBe(true);
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(onSubmitUnfinished).not.toHaveBeenCalled();
      expect(input.current.pendingRomaji).toBe("");
    });
  });

  describe("残った文字を通り過ぎてから続きを打つと、入る場所が埋まる場合", () => {
    beforeEach(() => {
      input = renderInput({
        draft: {
          ...createKotobaAteDraft(4),
          passedIndexes: [0],
        },
        knownKana: ["か", "ん", null, null],
      });
    });

    test("最後の打ち方で残った英字を捨てること", () => {
      pressKeys(["k", "k"]);

      expect(onPlaceKana.mock.calls).toEqual([["っ", "romaji"]]);
      expect(input.current.pendingRomaji).toBe("");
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

  describe("使えない言葉が残っていて、ローマ字にならない字を打った場合", () => {
    beforeEach(() => {
      input = renderInput({
        draft: "か".repeat(KOTOBA_ATE_WORD_LENGTH),
        draftReplaceable: true,
      });
    });

    test("残っている言葉を空けないこと", () => {
      pressKeys(["q"]);

      expect(onPrepareForKana).not.toHaveBeenCalled();
      expect(input.current.pendingRomaji).toBe("");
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

      expect(onPlaceKana).toHaveBeenCalledWith("ん", "romaji");
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    test("画面のキーを押すと、打ちかけの英字を捨てること", () => {
      act(() => input.current.pressKana("か"));

      expect(input.current.pendingRomaji).toBe("");
      expect(onPlaceKana.mock.calls).toEqual([["か", "key"]]);
    });
  });

  test.each([
    ["4文字目が n のまま", ["n"], true],
    ["4文字目が k のまま", ["k"], false],
  ])("%sの言葉を、決定できるかで見分けること", (_, keys, expected) => {
    const result = renderInput({
      draft: "か".repeat(KOTOBA_ATE_WORD_LENGTH - 1),
    });
    pressKeys(keys);

    const { complete } = result.current;

    expect(complete).toBe(expected);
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

    test("Enter で決定しても受けず、続きを打てるよう英字を残すこと", () => {
      pressKeys(["Enter"]);

      expect(onSubmit).not.toHaveBeenCalled();
      expect(onSubmitUnfinished).toHaveBeenCalledOnce();
      expect(input.current.pendingRomaji).toBe("s");
    });
  });

  describe.each([
    ["「ん」にならない英字", "k"],
    ["「ん」になる英字", "n"],
  ])("返事の途中で、%sを打ちかけている場合", (_, letter) => {
    beforeEach(() => {
      input = renderInput({ replying: true });
      pressKeys([letter]);
      onStartInput.mockClear();
    });

    test("Enter で、断りも決定もせず、残りの返事を見せることだけを知らせること", () => {
      pressKeys(["Enter"]);

      expect(onStartInput).toHaveBeenCalledOnce();
      expect(onSubmitUnfinished).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
      expect(onPlaceKana).not.toHaveBeenCalled();
      expect(input.current.pendingRomaji).toBe(letter);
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

      expect(onPlaceKana).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe("プレイの中のボタンにフォーカスが残っている場合", () => {
    let button: HTMLButtonElement;

    beforeEach(() => {
      const area = document.createElement("section");
      button = document.createElement("button");
      area.append(button);
      document.body.append(area);
      renderInput({ area });
      button.focus();
    });

    test("文字を打つとフォーカスを外し、次の Enter で決定すること", () => {
      fireEvent.keyDown(button, { key: "a" });
      fireEvent.keyDown(document.activeElement!, { key: "Enter" });

      expect(document.activeElement).toBe(document.body);
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    test("文字を打つまでは、Enter でそのボタンを押せること", () => {
      fireEvent.keyDown(button, { key: "Enter" });

      expect(document.activeElement).toBe(button);
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe("メニューを閉じて、開いたボタンにフォーカスが戻った場合", () => {
    let button: HTMLButtonElement;

    beforeEach(() => {
      const area = document.createElement("section");
      button = document.createElement("button");
      area.append(button);
      document.body.append(area);
      renderInput({ area });
    });

    test("ポインターで開いていたら、フォーカスを外すこと", () => {
      fireEvent.pointerDown(button);
      act(() => button.focus());

      expect(document.activeElement).toBe(document.body);
    });

    test("Tab で選んで開いていたら、フォーカスを残すこと", () => {
      fireEvent.pointerDown(button);
      fireEvent.keyDown(document.body, { key: "Tab" });
      act(() => button.focus());

      expect(document.activeElement).toBe(button);
    });
  });

  test.each([
    ["文字の途中の英字", ["k"], 1],
    ["消すキー", ["Backspace"], 1],
    ["ローマ字にならない字", ["q"], 0],
    ["決定", ["Enter"], 0],
  ])(
    "%sを、入力の始まりとして知らせるかを見分けること",
    (_, keys, expected) => {
      renderInput();
      pressKeys(keys);

      const { calls } = onStartInput.mock;

      expect(calls).toHaveLength(expected);
    },
  );

  describe("入力を止めている場合", () => {
    beforeEach(() => {
      renderInput({ disabled: true });
    });

    test("キーを受けないこと", () => {
      pressKeys(["a"]);

      expect(onPlaceKana).not.toHaveBeenCalled();
    });
  });
});
