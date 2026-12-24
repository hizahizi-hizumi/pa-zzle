import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import {
  clearKotobaAteDraft,
  placeKotobaAteKana,
  submitKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/transitions";

const words = { answer: "きんにく", openedIndex: 1 };

const firstKanaPlaced = { guesses: [], draft: createKotobaAteDraft(4, "き") };

describe("placeKotobaAteKana", () => {
  const full = { guesses: [], draft: createKotobaAteDraft(4, "かみなり") };

  test("始めから開いている文字を飛ばして入れること", () => {
    const state = placeKotobaAteKana(words, firstKanaPlaced, "に", "key");

    expect(state.draft.placed).toEqual(["き", null, "に", null]);
    expect(state.draft.placedOrder).not.toContain(words.openedIndex);
  });

  test("入る場所が無ければ、状態を変えないこと", () => {
    const state = placeKotobaAteKana(words, full, "さ", "key");

    expect(state).toBe(full);
  });
});

describe("submitKotobaAteDraft", () => {
  const wordCompleted = placeKotobaAteKana(
    words,
    placeKotobaAteKana(words, firstKanaPlaced, "か", "key"),
    "い",
    "key",
  );

  test("分かった文字を補った言葉を加え、入力を空にすること", () => {
    const state = submitKotobaAteDraft(words, wordCompleted);

    expect(state).toEqual({
      guesses: ["きんかい"],
      draft: createKotobaAteDraft(4),
    });
  });

  test("空いた場所があれば、状態を変えないこと", () => {
    const state = submitKotobaAteDraft(words, firstKanaPlaced);

    expect(state).toBe(firstKanaPlaced);
  });
});

describe("clearKotobaAteDraft", () => {
  const before = {
    guesses: ["きんかい"],
    draft: createKotobaAteDraft(4, "さし"),
  };

  test("入れた言葉を残し、入力中の文字をすべて消すこと", () => {
    const state = clearKotobaAteDraft(before);

    expect(state).toEqual({
      guesses: ["きんかい"],
      draft: createKotobaAteDraft(4),
    });
  });
});
