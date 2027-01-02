import {
  addKanaToWadoKaichinDraft,
  canEraseWadoKaichinDraft,
  changeKanaFormInWadoKaichinDraft,
  emptyWadoKaichinReadingDraft,
  eraseWadoKaichinDraft,
  getChangeableWadoKaichinKana,
  getWadoKaichinDraftReading,
  markWadoKaichinDraftUsed,
  typeRomajiInWadoKaichinDraft,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";

function createDraft(
  kana: string,
  { pendingRomaji = "", used = false } = {},
): WadoKaichinReadingDraft {
  return { kana, pendingRomaji, used };
}

function typeKeys(
  draft: WadoKaichinReadingDraft,
  letters: string,
): WadoKaichinReadingDraft {
  return [...letters].reduce(typeRomajiInWadoKaichinDraft, draft);
}

describe("addKanaToWadoKaichinDraft", () => {
  test.each([
    ["打っている途中の", createDraft("し"), createDraft("しよ")],
    [
      "英字を打ちかけている",
      createDraft("し", { pendingRomaji: "k" }),
      createDraft("しよ"),
    ],
    ["漢字を入れ終えた", createDraft("し", { used: true }), createDraft("よ")],
    [
      "いちばん長い",
      createDraft("あいうえおかき"),
      createDraft("あいうえおかき"),
    ],
  ])("%s読みに、かなを1字足すこと", (_, draft, expected) => {
    const added = addKanaToWadoKaichinDraft(draft, "よ");

    expect(added).toEqual(expected);
  });
});

describe("typeRomajiInWadoKaichinDraft", () => {
  test.each([
    ["かなに決まる", createDraft(""), "syou", createDraft("しょう")],
    [
      "まだ決まらない",
      createDraft("し"),
      "k",
      createDraft("し", { pendingRomaji: "k" }),
    ],
    ["「ん」の後に母音が続く", createDraft("か"), "na", createDraft("かな")],
    [
      "漢字を入れ終えた後の",
      createDraft("し", { used: true }),
      "ka",
      createDraft("か"),
    ],
    ["つづりに無い", createDraft("し"), "'", createDraft("し")],
    ["「ー」になる", createDraft("し"), "-", createDraft("し")],
    [
      "いちばん長い読みからあふれる",
      createDraft("あいうえおか"),
      "kyak",
      createDraft("あいうえおかき"),
    ],
  ])("%s英字を読みに足すこと", (_, draft, letters, expected) => {
    const typed = typeKeys(draft, letters);

    expect(typed).toEqual(expected);
  });
});

describe("getWadoKaichinDraftReading", () => {
  test.each([
    ["打ちかけの「n」", createDraft("か", { pendingRomaji: "n" }), "かん"],
    [
      "「ん」にならない打ちかけ",
      createDraft("か", { pendingRomaji: "k" }),
      "か",
    ],
  ])("%sがある読みを返すこと", (_, draft, expected) => {
    const reading = getWadoKaichinDraftReading(draft);

    expect(reading).toBe(expected);
  });
});

describe("changeKanaFormInWadoKaichinDraft", () => {
  test.each([
    ["濁音と半濁音のある字", createDraft("かは"), ["かば", "かぱ", "かは"]],
    ["小さい字のある字", createDraft("しよ"), ["しょ", "しよ", "しょ"]],
    ["ほかの形の無い字", createDraft("かん"), ["かん", "かん", "かん"]],
  ])("終わりの%sを、巡る順に変えること", (_, draft, expected) => {
    const first = changeKanaFormInWadoKaichinDraft(draft);
    const second = changeKanaFormInWadoKaichinDraft(first);
    const third = changeKanaFormInWadoKaichinDraft(second);

    expect([first, second, third].map(({ kana }) => kana)).toEqual(expected);
  });

  test("漢字を入れ終えた読みも、続きから直せるようにすること", () => {
    const changed = changeKanaFormInWadoKaichinDraft(
      createDraft("しよ", { used: true }),
    );

    expect(changed).toEqual(createDraft("しょ"));
  });
});

describe("getChangeableWadoKaichinKana", () => {
  test.each([
    ["形を変えられる字で終わる", createDraft("しよ"), "よ"],
    ["ほかの形の無い字で終わる", createDraft("かん"), null],
    ["英字を打ちかけている", createDraft("しよ", { pendingRomaji: "k" }), null],
    ["空の", emptyWadoKaichinReadingDraft, null],
  ])("%s読みの、形を変えられる字を返すこと", (_, draft, expected) => {
    const kana = getChangeableWadoKaichinKana(draft);

    expect(kana).toBe(expected);
  });
});

describe("eraseWadoKaichinDraft", () => {
  test.each([
    ["かなだけの", createDraft("しょう"), createDraft("しょ")],
    [
      "英字を打ちかけている",
      createDraft("し", { pendingRomaji: "ky" }),
      createDraft("し", { pendingRomaji: "k" }),
    ],
    [
      "漢字を入れ終えた",
      createDraft("しょう", { used: true }),
      createDraft("しょ"),
    ],
    ["空の", createDraft(""), createDraft("")],
  ])("%s読みから、終わりの1字を消すこと", (_, draft, expected) => {
    const erased = eraseWadoKaichinDraft(draft);

    expect(erased).toEqual(expected);
  });
});

describe("canEraseWadoKaichinDraft", () => {
  test.each([
    ["空の", createDraft(""), false],
    ["かなのある", createDraft("し"), true],
    ["英字だけの", createDraft("", { pendingRomaji: "k" }), true],
  ])("%s読みに、消せる字があるかを返すこと", (_, draft, expected) => {
    const erasable = canEraseWadoKaichinDraft(draft);

    expect(erasable).toBe(expected);
  });
});

describe("markWadoKaichinDraftUsed", () => {
  test("「ん」と読んだ打ちかけの「n」も、かなにして残すこと", () => {
    const used = markWadoKaichinDraftUsed(
      createDraft("か", { pendingRomaji: "n" }),
    );

    expect(used).toEqual(createDraft("かん", { used: true }));
  });
});
