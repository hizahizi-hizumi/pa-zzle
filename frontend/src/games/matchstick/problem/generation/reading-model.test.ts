import {
  canBalanceByDigitCounts,
  canBalanceByTens,
  countCalculationsByChanges,
  countCalculationsInAnyOrder,
  countChangedCharacters,
} from "@/games/matchstick/problem/generation/reading-model";

describe("countChangedCharacters", () => {
  test("違う字の数を数えること", () => {
    const count = countChangedCharacters("1+1=3", "7-1=6");

    expect(count).toBe(3);
  });
});

describe("canBalanceByDigitCounts", () => {
  const balanceCases = [
    [
      "2けた＋2けた＝1けたは、いちばん小さくても20なので、合わない",
      "12+13=7",
      false,
    ],
    [
      "1けた−2けた＝1けたは、いちばん大きくても負なので、合わない",
      "2-15=7",
      false,
    ],
    ["1けた＝2けた＋1けたは、右辺が10以上なので、合わない", "7=12+5", false],
    ["1けた＋1けた＝2けたは、5+5=10 のように、合うことがある", "1+2=99", true],
    [
      "2けた−2けた＝1けたは、数が大きく離れていても、合うことがある",
      "99-10=7",
      true,
    ],
    ["1けた＝2けた−1けたは、9=10-1 のように、合うことがある", "7=99-1", true],
  ] as const;

  test.each(balanceCases)("%sとすること", (_, equation, expected) => {
    const balances = canBalanceByDigitCounts(equation);

    expect(balances).toBe(expected);
  });
});

describe("canBalanceByTens", () => {
  const balanceCases = [
    ["30台−20台＝1けたは、30-29=1 のように、合うことがある", "38-21=5", true],
    [
      "20台−30台＝1けたは、一の位がどの数でも負なので、合わない",
      "28-31=5",
      false,
    ],
    [
      "40台−20台＝1けたは、いちばん近い 40-29 でも11なので、合わない",
      "48-21=5",
      false,
    ],
    [
      "1けた＋40台＝60台は、いちばん大きい 9+49 でも58なので、合わない",
      "2+40=69",
      false,
    ],
    ["1けた＋40台＝50台は、繰り上がれば、合うことがある", "2+40=59", true],
    [
      "2けたの数が無い式は、十の位からは何も言えないので、残す",
      "1+1+1=9",
      true,
    ],
  ] as const;

  test.each(balanceCases)("%sとすること", (_, equation, expected) => {
    const balances = canBalanceByTens(equation);

    expect(balances).toBe(expected);
  });
});

describe("countCalculationsByChanges", () => {
  // 左の数だけが違う2つの式は、左の数を計算で出せば1回で確かめられる。
  const oneChange = ["7+1=3", "4+1=3", "1+1=2"];

  const changeCases = [
    ["2回の計算のどちらかで当たるので、平均1.5回", oneChange, 1, 1.5],
    [
      "1字違いの2回を先に全部確かめてから、2字違いの2回のどちらかで当たるので、平均3.5回",
      [...oneChange, "7+1=2", "4+1=2"],
      2,
      3.5,
    ],
    [
      "答えより多くの字が変わる式は確かめる前に終わるので、平均1.5回",
      [...oneChange, "7+1=2", "4+1=2"],
      1,
      1.5,
    ],
  ] as const;

  test.each(changeCases)(
    "%sと数えること",
    (_, equations, answerChangeCount, expected) => {
      const count = countCalculationsByChanges(
        "1+1=3",
        equations,
        answerChangeCount,
        "last",
      );

      expect(count).toBe(expected);
    },
  );
});

describe("countCalculationsInAnyOrder", () => {
  // 右の数を計算で出すと、7+1・4+1・9+1 の3回。左の数を計算で出すと、□+1=2 の1回。
  const endCases = [
    ["last", 2],
    ["first", 1],
  ] as const;

  test.each(endCases)(
    "計算で出す字の端を %s にすると、全部の計算の真ん中で当たると数えること",
    (calculatedEnd, expected) => {
      const count = countCalculationsInAnyOrder(
        "1+1=3",
        ["7+1=2", "4+1=2", "9+1=2"],
        calculatedEnd,
      );

      expect(count).toBe(expected);
    },
  );
});
