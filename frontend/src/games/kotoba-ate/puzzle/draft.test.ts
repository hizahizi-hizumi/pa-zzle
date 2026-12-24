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
const empty = createKotobaAteDraft();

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
    [
      "まだ何も置いていなければ、残った文字と同じ文字も",
      "かん＿＿",
      "か",
      "かんか＿",
    ],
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

  test("丸で囲まれた文字を押すと、飛び越えた文字と同じでも空いた場所に入れること", () => {
    const knownKana = toSlots("＿ん＿＿");
    const placed = type(empty, "し", knownKana);

    const draft = type(placed, "ん", knownKana, "unlocatedKana");

    expect(read(draft, knownKana)).toBe("しんん＿");
  });

  test("残った文字の上に別の文字を置いた場所は、通り過ぎずに次の空いた場所へ入れること", () => {
    const knownKana = toSlots("＿ん＿＿");
    const covered = type(chooseKotobaAteDraftSlot(empty, 1), "か", knownKana);
    const placed = type(chooseKotobaAteDraftSlot(covered, 0), "し", knownKana);

    const draft = type(placed, "ん", knownKana);

    expect(read(draft, knownKana)).toBe("しかん＿");
  });

  test("空いた場所が無ければ、同じ言葉を返すこと", () => {
    const full = createKotobaAteDraft("かみなり");

    const draft = placeKanaInKotobaAteDraft(full, "さ", nothingKnown, "key");

    expect(draft).toBe(full);
  });

  test("選んだ場所に入れ、続きは残った場所へ入れること", () => {
    const knownKana = toSlots("＿ん＿＿");
    const chosen = chooseKotobaAteDraftSlot(empty, 3);

    const draft = type(chosen, "くきに", knownKana);

    expect(read(draft, knownKana)).toBe("きんにく");
  });

  test("場所まで分かった文字の上にも、選べば別の文字を置けること", () => {
    const knownKana = toSlots("＿ん＿＿");
    const chosen = chooseKotobaAteDraftSlot(empty, 1);

    const draft = type(chosen, "か", knownKana);

    expect(read(draft, knownKana)).toBe("＿か＿＿");
  });
});

describe("eraseKanaInKotobaAteDraft", () => {
  test("最後に置いた文字から順に消すこと", () => {
    const knownKana = toSlots("＿ん＿＿");
    const placed = type(chooseKotobaAteDraftSlot(empty, 3), "くき", knownKana);

    const once = eraseKanaInKotobaAteDraft(placed);
    const twice = eraseKanaInKotobaAteDraft(once);

    expect(read(once, knownKana)).toBe("＿ん＿く");
    expect(read(twice, knownKana)).toBe("＿ん＿＿");
  });

  test("空いた場所を選んでいても、最後に置いた文字を消すこと", () => {
    const chosen = chooseKotobaAteDraftSlot(createKotobaAteDraft("かみ"), 3);

    const draft = eraseKanaInKotobaAteDraft(chosen);

    expect(read(draft, nothingKnown)).toBe("か＿＿＿");
  });

  test("置いた文字を全部消すと、初めの言葉に戻ること", () => {
    const knownKana = toSlots("し＿＿＿");
    const typed = type(empty, "しか", knownKana, "romaji");

    const draft = eraseKanaInKotobaAteDraft(typed);

    expect(draft).toEqual(empty);
  });

  test("何も置かずに通り過ぎた後は、通り過ぎたことを取り消すこと", () => {
    const passed = type(empty, "か", toSlots("かん＿＿"), "romaji");

    const draft = eraseKanaInKotobaAteDraft(passed);

    expect(draft).toEqual(empty);
  });

  test("消した場所に、次の文字を入れること", () => {
    const erased = eraseKanaInKotobaAteDraft(createKotobaAteDraft("かみなり"));

    const draft = type(erased, "み", nothingKnown);

    expect(read(draft, nothingKnown)).toBe("かみなみ");
  });

  test("選んだ文字を消すこと", () => {
    const chosen = chooseKotobaAteDraftSlot(
      createKotobaAteDraft("かみなり"),
      1,
    );

    const draft = eraseKanaInKotobaAteDraft(chosen);

    expect(read(draft, nothingKnown)).toBe("か＿なり");
  });

  test("消した所から打ち直すとき、その先の分かった文字をまた通せること", () => {
    const knownKana = toSlots("＿ん＿く");
    const erased = eraseKanaInKotobaAteDraft(type(empty, "きんに", knownKana));

    const draft = type(erased, "かく", knownKana);

    expect(read(draft, knownKana)).toBe("きんかく");
  });
});

describe("canEraseKotobaAteDraft", () => {
  test.each([
    ["何も置いていない", empty, false],
    ["文字を置いた", createKotobaAteDraft("か"), true],
    [
      "文字を置いて、空いた場所を選んだ",
      chooseKotobaAteDraftSlot(createKotobaAteDraft("か"), 2),
      true,
    ],
  ])("%s言葉で、消せる文字があるかを返すこと", (_, draft, expected) => {
    const erasable = canEraseKotobaAteDraft(draft);

    expect(erasable).toBe(expected);
  });
});

describe("changeKanaFormInKotobaAteDraft", () => {
  test.each([
    ["最後に置いた文字", createKotobaAteDraft("はは"), "はば＿＿"],
    [
      "選んだ文字",
      chooseKotobaAteDraftSlot(createKotobaAteDraft("はは"), 0),
      "ばは＿＿",
    ],
    [
      "空いた場所を選んでいれば、最後に置いた文字",
      chooseKotobaAteDraftSlot(createKotobaAteDraft("はは"), 3),
      "はば＿＿",
    ],
  ])("%sの形を変えること", (_, before, expected) => {
    const draft = changeKanaFormInKotobaAteDraft(before);

    expect(read(draft, nothingKnown)).toBe(expected);
  });

  test.each([
    ["ほかの形が無い文字", createKotobaAteDraft("かん")],
    ["何も置いていない言葉", empty],
  ])("%sでは、同じ言葉を返すこと", (_, before) => {
    const draft = changeKanaFormInKotobaAteDraft(before);

    expect(draft).toBe(before);
  });
});

describe("getChangeableKotobaAteKana", () => {
  test("場所まで分かった文字を選んでいても、最後に置いた文字を返すこと", () => {
    const draft = chooseKotobaAteDraftSlot(createKotobaAteDraft("か"), 1);

    const kana = getChangeableKotobaAteKana(draft);

    expect(kana).toBe("か");
  });
});

describe("chooseKotobaAteDraftSlot", () => {
  test("同じ場所をもう一度選ぶと、選ぶ前に戻ること", () => {
    const chosen = chooseKotobaAteDraftSlot(empty, 2);

    const draft = chooseKotobaAteDraftSlot(chosen, 2);

    expect(draft).toEqual(empty);
  });
});

describe("findKotobaAteDraftCursor", () => {
  test.each([
    ["始め", empty, "＿ん＿＿", 0],
    ["1文字目を置いた後", createKotobaAteDraft("き"), "＿ん＿＿", 2],
    ["全部埋まった後", createKotobaAteDraft("かみなり"), "＿＿＿＿", null],
    [
      "最後の場所に先に置いた後",
      type(chooseKotobaAteDraftSlot(empty, 3), "く", nothingKnown),
      "＿ん＿＿",
      0,
    ],
  ])("%sに、次の文字が入る場所を返すこと", (_, draft, known, expected) => {
    const cursor = findKotobaAteDraftCursor(draft, toSlots(known));

    expect(cursor).toBe(expected);
  });
});

describe("countKotobaAteDraftRoom", () => {
  test.each([
    ["何も置いていない言葉", empty, "＿＿＿＿", 4],
    ["全部埋まった言葉", createKotobaAteDraft("かみなり"), "＿＿＿＿", 0],
    [
      "埋まった言葉の1文字を選んだとき",
      chooseKotobaAteDraftSlot(createKotobaAteDraft("かみなり"), 0),
      "＿＿＿＿",
      1,
    ],
    [
      "終わりの分かった文字をまだ打っていないとき",
      createKotobaAteDraft("かみな"),
      "＿＿＿り",
      1,
    ],
  ])("%sに、受けられる文字の数を返すこと", (_, draft, known, expected) => {
    const room = countKotobaAteDraftRoom(draft, toSlots(known));

    expect(room).toBe(expected);
  });
});
