import {
  chooseKotobaAteDraftSlot,
  createKotobaAteDraft,
  placeKanaInKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/draft";
import { markKotobaAteWord } from "@/games/kotoba-ate/puzzle/rules";
import { revealedKotobaAteWord } from "@/games/kotoba-ate/ui/board/use-word-reveal";
import { listKotobaAteWordSlotViews } from "@/games/kotoba-ate/ui/board/word-slot-view";

const answer = "きんにく";
const markedWords = ["にんめい", "はんいん"].map((word) => ({
  word,
  marks: markKotobaAteWord(word, answer),
}));
const settled = {
  openedKana: [null, null, null, null],
  markedWords,
  reveal: revealedKotobaAteWord,
  draft: createKotobaAteDraft(4, "き"),
  pendingRomaji: "",
  acceptsInput: true,
};

describe("listKotobaAteWordSlotViews", () => {
  test("置いた文字と、場所まで分かった文字と、空いた場所を見分けること", () => {
    const views = listKotobaAteWordSlotViews(settled);

    expect(views).toEqual([
      {
        content: { type: "placed", kana: "き", coveredKana: null },
        receivesNextKana: false,
      },
      { content: { type: "known", kana: "ん" }, receivesNextKana: false },
      { content: { type: "empty" }, receivesNextKana: true },
      { content: { type: "empty" }, receivesNextKana: false },
    ]);
  });

  test("言葉を入れる前から、開いている文字を場所まで分かった文字として見せること", () => {
    const views = listKotobaAteWordSlotViews({
      ...settled,
      openedKana: [null, null, "に", null, null, null, null],
      markedWords: [],
      draft: createKotobaAteDraft(7),
    });

    expect(views).toHaveLength(7);
    expect(views[2]?.content).toEqual({ type: "known", kana: "に" });
  });

  test("分かった文字の上に別の文字を置くと、隠れた文字も残すこと", () => {
    const [, covered] = listKotobaAteWordSlotViews({
      ...settled,
      draft: createKotobaAteDraft(4, "きか"),
    });

    expect(covered?.content).toEqual({
      type: "placed",
      kana: "か",
      coveredKana: "ん",
    });
  });

  test("打ちかけのローマ字を、選んだ場所に見せること", () => {
    const views = listKotobaAteWordSlotViews({
      ...settled,
      draft: chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "き"), 0),
      pendingRomaji: "k",
    });

    expect(views[0]).toEqual({
      content: { type: "pending", romaji: "k" },
      receivesNextKana: true,
    });
  });

  test("入力を受けない間は、次の文字の場所を示さないこと", () => {
    const views = listKotobaAteWordSlotViews({
      ...settled,
      acceptsInput: false,
    });

    expect(views.some(({ receivesNextKana }) => receivesNextKana)).toBe(false);
  });

  test("空いた場所が無いときの打ちかけのローマ字を、続けて打てる残った文字の場所に見せること", () => {
    const views = listKotobaAteWordSlotViews({
      ...settled,
      markedWords: ["にんめい", "ごんぞく"].map((word) => ({
        word,
        marks: markKotobaAteWord(word, answer),
      })),
      draft: placeKanaInKotobaAteDraft(
        createKotobaAteDraft(4, "き"),
        "に",
        [null, "ん", null, "く"],
        "key",
      ),
      pendingRomaji: "k",
    });

    expect(views[3]).toEqual({
      content: { type: "pending", romaji: "k" },
      receivesNextKana: false,
    });
  });

  test("別の文字を置いた場所の返事では、消えた跡に戻る分かった文字を持つこと", () => {
    const [, covered] = listKotobaAteWordSlotViews({
      ...settled,
      markedWords: ["にんめい", "はかいん"].map((word) => ({
        word,
        marks: markKotobaAteWord(word, answer),
      })),
      reveal: { revealedKanaCount: 2, settled: false },
    });

    expect(covered?.content).toEqual({
      type: "replied",
      kana: "か",
      mark: "absent",
      coveredKana: "ん",
    });
  });

  test("返事の途中は決定した言葉を見せ、前から分かっていた文字を分かったままにすること", () => {
    const views = listKotobaAteWordSlotViews({
      ...settled,
      reveal: { revealedKanaCount: 1, settled: false },
    });

    expect(views.map(({ content }) => content)).toEqual([
      { type: "replied", kana: "は", mark: "absent", coveredKana: null },
      { type: "waiting", kana: "ん", known: true, coveredKana: null },
      { type: "waiting", kana: "い", known: false, coveredKana: null },
      { type: "waiting", kana: "ん", known: false, coveredKana: null },
    ]);
  });
});
