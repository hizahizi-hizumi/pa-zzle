import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import {
  clearKotobaAteDraft,
  placeKotobaAteKana,
  submitKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/transitions";

const words = { opener: "にんめい", answer: "きんにく" };
const openerKnownIndex = 1;

describe("placeKotobaAteKana", () => {
  test("入れた言葉で場所まで分かった文字を飛ばして入れること", () => {
    const before = { guesses: [], draft: createKotobaAteDraft("き") };

    const state = placeKotobaAteKana(words, before, "に", "key");

    expect(state.draft.placed).toEqual(["き", null, "に", null]);
    expect(state.draft.placedOrder).not.toContain(openerKnownIndex);
  });

  test("入る場所が無ければ、状態を変えないこと", () => {
    const full = { guesses: [], draft: createKotobaAteDraft("かみなり") };

    const state = placeKotobaAteKana(words, full, "さ", "key");

    expect(state).toBe(full);
  });
});

describe("submitKotobaAteDraft", () => {
  test("分かった文字を補った言葉を加え、入力を空にすること", () => {
    const { draft } = placeKotobaAteKana(
      words,
      placeKotobaAteKana(
        words,
        { guesses: [], draft: createKotobaAteDraft("き") },
        "か",
        "key",
      ),
      "い",
      "key",
    );

    const state = submitKotobaAteDraft(words, { guesses: [], draft });

    expect(state).toEqual({
      guesses: ["きんかい"],
      draft: createKotobaAteDraft(),
    });
  });

  test("空いた場所があれば、状態を変えないこと", () => {
    const before = { guesses: [], draft: createKotobaAteDraft("き") };

    const state = submitKotobaAteDraft(words, before);

    expect(state).toBe(before);
  });
});

describe("clearKotobaAteDraft", () => {
  test("入れた言葉を残し、入力中の文字をすべて消すこと", () => {
    const state = clearKotobaAteDraft({
      guesses: ["きんかい"],
      draft: createKotobaAteDraft("さし"),
    });

    expect(state).toEqual({
      guesses: ["きんかい"],
      draft: createKotobaAteDraft(),
    });
  });
});
