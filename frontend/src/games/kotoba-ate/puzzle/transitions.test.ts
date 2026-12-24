import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import {
  clearKotobaAteDraft,
  placeKotobaAteKana,
  submitKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/transitions";

const words = { opener: "にんめい", answer: "きんにく" };
const openerKnownIndex = 1;

const firstKanaPlaced = { guesses: [], draft: createKotobaAteDraft("き") };

describe("placeKotobaAteKana", () => {
  const full = { guesses: [], draft: createKotobaAteDraft("かみなり") };

  test("入れた言葉で場所まで分かった文字を飛ばして入れること", () => {
    const state = placeKotobaAteKana(words, firstKanaPlaced, "に", "key");

    expect(state.draft.placed).toEqual(["き", null, "に", null]);
    expect(state.draft.placedOrder).not.toContain(openerKnownIndex);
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
      draft: createKotobaAteDraft(),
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
    draft: createKotobaAteDraft("さし"),
  };

  test("入れた言葉を残し、入力中の文字をすべて消すこと", () => {
    const state = clearKotobaAteDraft(before);

    expect(state).toEqual({
      guesses: ["きんかい"],
      draft: createKotobaAteDraft(),
    });
  });
});
