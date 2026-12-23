import {
  createMake24CombinationOperation,
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
  selectUndoneMake24Card,
} from "@/games/make-24/play/press";
import {
  createMake24Card,
  createMake24Cards,
} from "@/games/make-24/puzzle/cards";

const cards = [...createMake24Cards([2, 5, 7]), null];
const lastCard = [null, null, createMake24Card(7), null];

describe("pressMake24Card", () => {
  const selectCases = [
    [
      "何も選んでいないと、押した札を選ぶ",
      null,
      { cardIndex: 0, operator: null },
    ],
    [
      "記号を選ぶ前に別の札を押すと、選びを移す",
      { cardIndex: 1, operator: null },
      { cardIndex: 0, operator: null },
    ],
    [
      "押して選んだ札をもう一度押すと、選びを外す",
      { cardIndex: 0, operator: null },
      null,
    ],
    [
      "自動で選ばれた札を押すと、押して選んだ札として選んだままにする",
      { cardIndex: 0, operator: null, automatic: true },
      { cardIndex: 0, operator: null },
    ],
    [
      "選んでいる札をもう一度押すと、選んだ記号ごと外す",
      { cardIndex: 0, operator: "add" },
      null,
    ],
  ] as const satisfies readonly (readonly [
    string,
    Make24Selection | null,
    Make24Selection | null,
  ])[];

  test.each(selectCases)("%s こと", (_, selection, expected) => {
    const press = pressMake24Card(cards, selection, 0);

    expect(press).toEqual({ type: "select", selection: expected });
  });

  test("札と記号を選んでから別の札を押すと、選んだ順に合わせる手にすること", () => {
    const press = pressMake24Card(
      cards,
      { cardIndex: 2, operator: "subtract" },
      1,
    );

    expect(press).toEqual({
      type: "combine",
      combination: { firstIndex: 2, operator: "subtract", secondIndex: 1 },
    });
  });

  test("札の無い場所を押しても、選びを変えないこと", () => {
    const press = pressMake24Card(cards, null, 3);

    expect(press).toEqual({ type: "select", selection: null });
  });

  test("最後の1枚を押すと、合わせる相手がいないと返すこと", () => {
    const press = pressMake24Card(lastCard, null, 2);

    expect(press).toEqual({ type: "refuse", reason: "last-card" });
  });
});

describe("pressMake24Operator", () => {
  const cases = [
    ["札だけを選んでいると、記号を選ぶ", null, "divide"],
    ["別の記号を選んでいると、押した記号に替える", "add", "divide"],
    ["同じ記号を選んでいると、記号だけを外す", "divide", null],
  ] as const;

  test.each(cases)("%s こと", (_, operator, expected) => {
    const press = pressMake24Operator(
      cards,
      { cardIndex: 1, operator },
      "divide",
    );

    expect(press).toEqual({
      type: "select",
      selection: { cardIndex: 1, operator: expected },
    });
  });

  test("自動で選ばれた札に記号を選ぶと、押して選んだ札と同じ扱いにすること", () => {
    const press = pressMake24Operator(
      cards,
      { cardIndex: 1, operator: null, automatic: true },
      "divide",
    );

    expect(press).toEqual({
      type: "select",
      selection: { cardIndex: 1, operator: "divide" },
    });
  });

  const refusedCases = [
    ["札が残っていて何も選んでいない", cards, "card-missing"],
    ["札が最後の1枚の", lastCard, "last-card"],
  ] as const;

  test.each(refusedCases)(
    "%s 盤面では、記号を選べない理由を返すこと",
    (_, board, reason) => {
      const press = pressMake24Operator(board, null, "divide");

      expect(press).toEqual({ type: "refuse", reason });
    },
  );
});

describe("selectCombinedMake24Card", () => {
  test("ほかの札が残っていれば、できた札を自動で選ぶこと", () => {
    const selection = selectCombinedMake24Card(cards, 2);

    expect(selection).toEqual({
      cardIndex: 2,
      operator: null,
      automatic: true,
    });
  });

  test("最後の1枚になったら、何も選ばないこと", () => {
    const selection = selectCombinedMake24Card(lastCard, 2);

    expect(selection).toBeNull();
  });
});

describe("selectUndoneMake24Card", () => {
  const combinedCards = [null, createMake24Card(7), ...cards.slice(2)];

  test("戻した計算で先に使った札を、自動で選ぶこと", () => {
    const selection = selectUndoneMake24Card(combinedCards, cards);

    expect(selection).toEqual({
      cardIndex: 0,
      operator: null,
      automatic: true,
    });
  });

  test("戻った札が無ければ、何も選ばないこと", () => {
    const selection = selectUndoneMake24Card(cards, cards);

    expect(selection).toBeNull();
  });
});

describe("createMake24CombinationOperation", () => {
  const combination = {
    firstIndex: 2,
    operator: "subtract",
    secondIndex: 0,
  } as const;

  test("合わせた手に、溶け合う前の2枚を添えること", () => {
    const operation = createMake24CombinationOperation(
      4,
      cards,
      combination,
      "combined",
    );

    expect(operation).toEqual({
      id: 4,
      type: "combined",
      firstIndex: 2,
      secondIndex: 0,
      firstCard: cards[2],
      secondCard: cards[0],
    });
  });

  test("受け付けなかった手には null を返すこと", () => {
    const operation = createMake24CombinationOperation(
      4,
      cards,
      combination,
      "ignored",
    );

    expect(operation).toBeNull();
  });
});
