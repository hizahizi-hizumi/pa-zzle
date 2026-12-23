import {
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
} from "@/games/make-24/play/selection";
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

  const unchangedCases = [
    ["札の無い場所", cards, 3],
    ["最後に残った1枚", lastCard, 2],
  ] as const;

  test.each(unchangedCases)(
    "%s を押しても、選びを変えないこと",
    (_, board, cardIndex) => {
      const press = pressMake24Card(board, null, cardIndex);

      expect(press).toEqual({ type: "select", selection: null });
    },
  );
});

describe("pressMake24Operator", () => {
  const cases = [
    ["札だけを選んでいると、記号を選ぶ", null, "divide"],
    ["別の記号を選んでいると、押した記号に替える", "add", "divide"],
    ["同じ記号を選んでいると、記号だけを外す", "divide", null],
  ] as const;

  test.each(cases)("%s こと", (_, operator, expected) => {
    const selection = pressMake24Operator({ cardIndex: 1, operator }, "divide");

    expect(selection).toEqual({ cardIndex: 1, operator: expected });
  });

  test("札を選んでいないと、記号を選ばないこと", () => {
    const selection = pressMake24Operator(null, "divide");

    expect(selection).toBeNull();
  });
});

describe("selectCombinedMake24Card", () => {
  test("ほかの札が残っていれば、できた札を選ぶこと", () => {
    const selection = selectCombinedMake24Card(cards, 2);

    expect(selection).toEqual({ cardIndex: 2, operator: null });
  });

  test("最後の1枚になったら、何も選ばないこと", () => {
    const selection = selectCombinedMake24Card(lastCard, 2);

    expect(selection).toBeNull();
  });
});
