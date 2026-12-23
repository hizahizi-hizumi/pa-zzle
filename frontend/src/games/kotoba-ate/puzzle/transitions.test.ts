import {
  appendKotobaAteKana,
  changeLastKotobaAteKanaForm,
  clearKotobaAteDraft,
  eraseKotobaAteKana,
  submitKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/transitions";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

const emptyState = { guesses: [], draft: "" };
const fullState = { guesses: [], draft: "か".repeat(KOTOBA_ATE_WORD_LENGTH) };
const almostFullDraft = "か".repeat(KOTOBA_ATE_WORD_LENGTH - 1);

describe("appendKotobaAteKana", () => {
  test("入力中の言葉の後ろに足すこと", () => {
    const state = appendKotobaAteKana({ guesses: [], draft: "か" }, "き");

    expect(state.draft).toBe("かき");
  });

  describe("空きが1つの場合", () => {
    test("2文字のうち入る1文字だけを足すこと", () => {
      const state = appendKotobaAteKana(
        { guesses: [], draft: almostFullDraft },
        "しゃ",
      );

      expect(state.draft).toBe(`${almostFullDraft}し`);
    });
  });

  describe("空きが無い場合", () => {
    test("状態を変えないこと", () => {
      const state = appendKotobaAteKana(fullState, "き");

      expect(state).toBe(fullState);
    });
  });
});

describe("eraseKotobaAteKana", () => {
  test("最後の1文字を消すこと", () => {
    const state = eraseKotobaAteKana({ guesses: [], draft: "かき" });

    expect(state.draft).toBe("か");
  });

  describe("消す文字が無い場合", () => {
    test("状態を変えないこと", () => {
      const state = eraseKotobaAteKana(emptyState);

      expect(state).toBe(emptyState);
    });
  });
});

describe("changeLastKotobaAteKanaForm", () => {
  test("最後の1文字だけを次の形に変えること", () => {
    const state = changeLastKotobaAteKanaForm({ guesses: [], draft: "はは" });

    expect(state.draft).toBe("はば");
  });

  test.each([
    ["ほかの形が無い文字", { guesses: [], draft: "かん" }],
    ["空の言葉", emptyState],
  ])("%s では状態を変えないこと", (_, before) => {
    const state = changeLastKotobaAteKanaForm(before);

    expect(state).toBe(before);
  });
});

describe("submitKotobaAteDraft", () => {
  test("入力中の言葉を入れた言葉に加え、入力を空にすること", () => {
    const state = submitKotobaAteDraft({ guesses: ["さ"], draft: "か" });

    expect(state).toEqual({ guesses: ["さ", "か"], draft: "" });
  });
});

describe("clearKotobaAteDraft", () => {
  test("入れた言葉を残し、入力中の文字をすべて消すこと", () => {
    const state = clearKotobaAteDraft({
      guesses: ["かきくけこ"],
      draft: "さし",
    });

    expect(state).toEqual({ guesses: ["かきくけこ"], draft: "" });
  });
});
