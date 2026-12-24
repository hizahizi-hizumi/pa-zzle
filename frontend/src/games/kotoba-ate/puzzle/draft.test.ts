import {
  canEraseKotobaAteDraft,
  changeKanaFormInKotobaAteDraft,
  chooseKotobaAteDraftSlot,
  countKotobaAteDraftRoom,
  createKotobaAteDraft,
  eraseKanaInKotobaAteDraft,
  findKotobaAteDraftCursor,
  getChangeableKotobaAteKana,
  type KotobaAteDraft,
  type KotobaAteKanaSource,
  type KotobaAteSlots,
  placeKanaInKotobaAteDraft,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";

const EMPTY = "＿";

function toSlots(text: string): KotobaAteSlots {
  return Array.from(text, (kana) => (kana === EMPTY ? null : kana));
}

function type(
  draft: KotobaAteDraft,
  text: string,
  knownKana: KotobaAteSlots,
  source: KotobaAteKanaSource = "key",
): KotobaAteDraft {
  return [...text].reduce(
    (current, kana) =>
      placeKanaInKotobaAteDraft(current, kana, knownKana, source),
    draft,
  );
}

function read(draft: KotobaAteDraft, knownKana: KotobaAteSlots): string {
  return readKotobaAteDraftSlots(draft, knownKana)
    .map((kana) => kana ?? EMPTY)
    .join("");
}

const nothingKnown = toSlots("＿＿＿＿");
const empty = createKotobaAteDraft(4);

describe("placeKanaInKotobaAteDraft", () => {
  test.each([
    ["何も分かっていないとき、左から順に", "＿＿＿＿", "かみな", "かみな＿"],
    ["残った文字を飛ばして", "＿ん＿く", "きに", "きんにく"],
    [
      "文字を置いた直後に飛び越えた文字も続けて打つと、置かずに通り過ぎて",
      "＿ん＿く",
      "きんにく",
      "きんにく",
    ],
    [
      "同じ文字を2つ含む言葉を頭から打っても、場所を取り違えずに",
      "＿ん＿ん",
      "はんいん",
      "はんいん",
    ],
    ["分かった文字と同じ文字が先に来ても", "＿＿＿ん", "んあ", "んあ＿ん"],
    ["言葉を頭から続けて押しても", "か＿＿＿", "かたな", "かたな＿"],
    [
      "残った文字と同じ文字で始まる続きも、1度で",
      "かん＿＿",
      "かく",
      "かんかく",
    ],
  ])("キーで押すと、%s入れること", (_, known, typed, expected) => {
    const draft = type(empty, typed, toSlots(known));

    const word = read(draft, toSlots(known));

    expect(word).toBe(expected);
  });

  test.each([
    ["言葉を頭から全部打っても", "かん＿＿", "かんかく", "かんかく"],
    ["残った文字を飛ばして打っても", "かん＿＿", "たん", "かんたん"],
    [
      "残った文字と同じ文字から始まる続きだけを打っても",
      "かん＿＿",
      "かく",
      "かんかく",
    ],
    [
      "続きだけを打って、終わりに残った文字まで続けて打っても",
      "かん＿く",
      "かく",
      "かんかく",
    ],
    [
      "途中の残った文字を飛ばすと入りきらなければ、続きだけを置いて",
      "かん＿た",
      "かく",
      "かんくた",
    ],
    ["1文字だけ残った言葉を頭から打っても", "し＿＿＿", "しんご", "しんご＿"],
  ])(
    "ローマ字で打つと、%s、同じ言葉になること",
    (_, known, typed, expected) => {
      const draft = type(empty, typed, toSlots(known), "romaji");

      const word = read(draft, toSlots(known));

      expect(word).toBe(expected);
    },
  );

  describe("前の場所を空けたまま、終わりに残った文字のすぐ前に置いた場合", () => {
    const knownKana = toSlots("＿＿＿ん");
    const placed = type(chooseKotobaAteDraftSlot(empty, 2), "ぶ", knownKana);

    test.each([
      ["残った文字だけをキーで", "ん", "key", "＿＿ぶん"],
      ["残った文字だけをローマ字で", "ん", "romaji", "＿＿ぶん"],
      ["残った文字と、前の場所の文字をキーで", "んか", "key", "か＿ぶん"],
      ["残った文字を飛ばして、前の場所の文字をキーで", "か", "key", "か＿ぶん"],
    ] as const)(
      "%s続けて打つと、残った文字を置かずに通り過ぎること",
      (_, typed, source, expected) => {
        const draft = type(placed, typed, knownKana, source);

        expect(read(draft, knownKana)).toBe(expected);
      },
    );
  });

  describe("2文字目だけが分かっている場合", () => {
    const knownKana = toSlots("＿ん＿＿");
    const firstPlaced = type(empty, "し", knownKana);
    const covered = type(chooseKotobaAteDraftSlot(empty, 1), "か", knownKana);
    const firstPlacedAfterCovering = type(
      chooseKotobaAteDraftSlot(covered, 0),
      "し",
      knownKana,
    );
    const lastChosen = chooseKotobaAteDraftSlot(empty, 3);
    const knownChosen = chooseKotobaAteDraftSlot(empty, 1);

    test("丸で囲まれた文字を押すと、飛び越えた文字と同じでも空いた場所に入れること", () => {
      const draft = type(firstPlaced, "ん", knownKana, "unlocatedKana");

      expect(read(draft, knownKana)).toBe("しんん＿");
    });

    test("残った文字の上に別の文字を置いた場所は、通り過ぎずに次の空いた場所へ入れること", () => {
      const draft = type(firstPlacedAfterCovering, "ん", knownKana);

      expect(read(draft, knownKana)).toBe("しかん＿");
    });

    test("選んだ場所に入れ、続きは残った場所へ入れること", () => {
      const draft = type(lastChosen, "くきに", knownKana);

      expect(read(draft, knownKana)).toBe("きんにく");
    });

    test("場所まで分かった文字の上にも、選べば別の文字を置けること", () => {
      const draft = type(knownChosen, "か", knownKana);

      expect(read(draft, knownKana)).toBe("＿か＿＿");
    });
  });

  describe("空いた場所が無い場合", () => {
    const full = createKotobaAteDraft(4, "かみなり");

    test("同じ言葉を返すこと", () => {
      const draft = placeKanaInKotobaAteDraft(full, "さ", nothingKnown, "key");

      expect(draft).toBe(full);
    });
  });
});

describe("eraseKanaInKotobaAteDraft", () => {
  describe("最後の場所の次に、1文字目を置いた場合", () => {
    const knownKana = toSlots("＿ん＿＿");
    const placed = type(chooseKotobaAteDraftSlot(empty, 3), "くき", knownKana);

    test("最後に置いた文字から順に消すこと", () => {
      const once = eraseKanaInKotobaAteDraft(placed);
      const twice = eraseKanaInKotobaAteDraft(once);

      expect(read(once, knownKana)).toBe("＿ん＿く");
      expect(read(twice, knownKana)).toBe("＿ん＿＿");
    });
  });

  test.each([
    [
      "空いた場所を選んでいても、最後に置いた文字を",
      chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "かみ"), 3),
      "か＿＿＿",
    ],
    [
      "置いた文字を選んでいれば、その文字を",
      chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "かみなり"), 1),
      "か＿なり",
    ],
  ])("%s消すこと", (_, before, expected) => {
    const draft = eraseKanaInKotobaAteDraft(before);

    expect(read(draft, nothingKnown)).toBe(expected);
  });

  test.each([
    [
      "置いた文字を全部消すと、初めの言葉に戻ること",
      type(empty, "しか", toSlots("し＿＿＿"), "romaji"),
    ],
    [
      "何も置かずに通り過ぎた後は、通り過ぎたことを取り消すこと",
      type(empty, "か", toSlots("かん＿＿"), "romaji"),
    ],
  ])("%s", (_, before) => {
    const draft = eraseKanaInKotobaAteDraft(before);

    expect(draft).toEqual(empty);
  });
});

describe("消した所から打ち直す場合", () => {
  const knownKana = toSlots("＿ん＿く");
  const erased = eraseKanaInKotobaAteDraft(createKotobaAteDraft(4, "かみなり"));
  const erasedBeforeKnownKana = eraseKanaInKotobaAteDraft(
    type(empty, "きんに", knownKana),
  );

  test("消した場所に、次の文字を入れること", () => {
    const draft = type(erased, "み", nothingKnown);

    expect(read(draft, nothingKnown)).toBe("かみなみ");
  });

  test("その先の分かった文字をまた通せること", () => {
    const draft = type(erasedBeforeKnownKana, "かく", knownKana);

    expect(read(draft, knownKana)).toBe("きんかく");
  });
});

describe("canEraseKotobaAteDraft", () => {
  test.each([
    ["何も置いていない", empty, false],
    ["文字を置いた", createKotobaAteDraft(4, "か"), true],
    [
      "文字を置いて、空いた場所を選んだ",
      chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "か"), 2),
      true,
    ],
  ])("%s言葉で、消せる文字があるかを返すこと", (_, draft, expected) => {
    const erasable = canEraseKotobaAteDraft(draft);

    expect(erasable).toBe(expected);
  });
});

describe("changeKanaFormInKotobaAteDraft", () => {
  test.each([
    ["最後に置いた文字", createKotobaAteDraft(4, "はは"), "はば＿＿"],
    [
      "選んだ文字",
      chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "はは"), 0),
      "ばは＿＿",
    ],
    [
      "空いた場所を選んでいれば、最後に置いた文字",
      chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "はは"), 3),
      "はば＿＿",
    ],
  ])("%sの形を変えること", (_, before, expected) => {
    const draft = changeKanaFormInKotobaAteDraft(before, nothingKnown);

    expect(read(draft, nothingKnown)).toBe(expected);
  });

  test.each([
    ["ほかの形が無い文字", createKotobaAteDraft(4, "かん")],
    ["何も置いていない言葉", empty],
  ])("%sでは、同じ言葉を返すこと", (_, before) => {
    const draft = changeKanaFormInKotobaAteDraft(before, nothingKnown);

    expect(draft).toBe(before);
  });
});

describe("入れた直後の文字の形を変える場合", () => {
  const longEmpty = createKotobaAteDraft(5);

  function changeForm(
    draft: KotobaAteDraft,
    knownKana: KotobaAteSlots,
    times: number,
  ): KotobaAteDraft {
    return Array.from({ length: times }).reduce<KotobaAteDraft>(
      (current) => changeKanaFormInKotobaAteDraft(current, knownKana),
      draft,
    );
  }

  test.each([
    ["濁点の付いた文字", "＿＿だ＿＿", "ゆきた", [2]],
    ["小さい文字", "＿ゅ＿＿＿", "しゆ", [1]],
    ["終わりの濁点の付いた文字", "＿＿＿＿ご", "あいうえこ", [4]],
  ])(
    "残った%sと同じ形になると、置かずに通り過ぎること",
    (_, known, typed, expected) => {
      const knownKana = toSlots(known);

      const draft = changeForm(type(longEmpty, typed, knownKana), knownKana, 1);

      expect(draft.passedIndexes).toEqual(expected);
      expect(draft.placedOrder).toHaveLength(typed.length - 1);
    },
  );

  test.each([
    ["通り過ぎた後の続きを", "＿＿だ＿＿", "ゆきた", 1, "るま", "ゆきだるま"],
    ["通り過ぎてもう一度変えた形を", "＿ば＿＿＿", "かは", 2, "", "かばぱ＿＿"],
    [
      "残った文字と同じ文字で通り過ぎてから変えた形を",
      "＿か＿＿＿",
      "あか",
      1,
      "",
      "あかが＿＿",
    ],
    ["残った文字と違う形を", "＿だ＿＿＿", "あか", 1, "", "あだが＿＿"],
  ])("%s、空いた場所へ入れること", (_, known, typed, times, rest, expected) => {
    const knownKana = toSlots(known);

    const changed = changeForm(
      type(longEmpty, typed, knownKana),
      knownKana,
      times,
    );
    const draft = type(changed, rest, knownKana);

    expect(read(draft, knownKana)).toBe(expected);
  });

  test("選んだ場所へ入れた文字は、残った文字と同じ形になっても置いたままにすること", () => {
    const knownKana = toSlots("＿だ＿＿");
    const placed = type(chooseKotobaAteDraftSlot(empty, 2), "た", knownKana);

    const draft = changeForm(placed, knownKana, 1);

    expect(read(draft, knownKana)).toBe("＿だだ＿");
  });
});

describe("getChangeableKotobaAteKana", () => {
  const draft = chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "か"), 1);

  test("場所まで分かった文字を選んでいても、最後に置いた文字を返すこと", () => {
    const kana = getChangeableKotobaAteKana(draft);

    expect(kana).toBe("か");
  });
});

describe("chooseKotobaAteDraftSlot", () => {
  const chosen = chooseKotobaAteDraftSlot(empty, 2);

  test("同じ場所をもう一度選ぶと、選ぶ前に戻ること", () => {
    const draft = chooseKotobaAteDraftSlot(chosen, 2);

    expect(draft).toEqual(empty);
  });
});

describe("長い言葉の場合", () => {
  const knownKana = toSlots("＿＿＿う＿＿＿");
  const longEmpty = createKotobaAteDraft(knownKana.length);

  test("開いている文字を通り過ぎて、終わりまで入れること", () => {
    const draft = type(longEmpty, "せんこうはなび", knownKana, "romaji");

    expect(read(draft, knownKana)).toBe("せんこうはなび");
    expect(draft.passedIndexes).toEqual([]);
    expect(countKotobaAteDraftRoom(draft, knownKana)).toBe(0);
  });
});

describe("findKotobaAteDraftCursor", () => {
  test.each([
    ["始め", empty, toSlots("＿ん＿＿"), 0],
    [
      "1文字目を置いた後",
      createKotobaAteDraft(4, "き"),
      toSlots("＿ん＿＿"),
      2,
    ],
    [
      "全部埋まった後",
      createKotobaAteDraft(4, "かみなり"),
      toSlots("＿＿＿＿"),
      null,
    ],
    [
      "最後の場所に先に置いた後",
      type(chooseKotobaAteDraftSlot(empty, 3), "く", nothingKnown),
      toSlots("＿ん＿＿"),
      0,
    ],
  ])("%sに、次の文字が入る場所を返すこと", (_, draft, knownKana, expected) => {
    const cursor = findKotobaAteDraftCursor(draft, knownKana);

    expect(cursor).toBe(expected);
  });
});

describe("countKotobaAteDraftRoom", () => {
  test.each([
    ["何も置いていない言葉", empty, toSlots("＿＿＿＿"), 4],
    [
      "全部埋まった言葉",
      createKotobaAteDraft(4, "かみなり"),
      toSlots("＿＿＿＿"),
      0,
    ],
    [
      "埋まった言葉の1文字を選んだとき",
      chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "かみなり"), 0),
      toSlots("＿＿＿＿"),
      1,
    ],
    [
      "終わりの分かった文字をまだ打っていないとき",
      createKotobaAteDraft(4, "かみな"),
      toSlots("＿＿＿り"),
      1,
    ],
  ])("%sに、受けられる文字の数を返すこと", (_, draft, knownKana, expected) => {
    const room = countKotobaAteDraftRoom(draft, knownKana);

    expect(room).toBe(expected);
  });
});
