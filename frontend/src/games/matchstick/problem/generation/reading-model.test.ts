import {
  countCalculationsByChanges,
  countCalculationsByColumn,
  countChangedCharacters,
  listEquationsToCalculate,
} from "@/games/matchstick/problem/generation/reading-model";

const startEquation = "1+1=3";

describe("countChangedCharacters", () => {
  test("違う字の数を数えること", () => {
    const count = countChangedCharacters(startEquation, "7-1=6");

    expect(count).toBe(3);
  });
});

describe("listEquationsToCalculate", () => {
  const skippedCases = [
    ["始めの式と同じに読める式", "12-9=7"],
    ["0で始まる数の入った式", "05+9=14"],
    ["2けた＋2けた＝1けたの式", "12+13=7"],
    ["1けた−2けたの式", "2-15=7"],
    ["1けた＝2けた＋1けたの式", "7=12+5"],
  ] as const;

  test.each(skippedCases)("%sを、計算せずに捨てること", (_, equation) => {
    const equations = listEquationsToCalculate("12-9=7", [equation]);

    expect(equations).toEqual([]);
  });

  const keptCases = [
    ["答えが大きく外れていても、けた数では決まらない式", "99-10=7"],
    ["1けた＋1けた＝2けたの式", "1+2=99"],
    ["1けた＝2けた−1けたの式", "7=99-1"],
    ["0だけの数が入った式", "10-0=7"],
  ] as const;

  test.each(keptCases)("%sを、計算する式に残すこと", (_, equation) => {
    const equations = listEquationsToCalculate("12-9=7", [equation]);

    expect(equations).toEqual([equation]);
  });
});

describe("countCalculationsByChanges", () => {
  // 1つの字だけが違う式は、どの字が違うかごとに1回の計算で済む。
  const oneChange = ["7+1=3", "4+1=3", "1+1=2"];

  const changeCases = [
    ["答えが1字だけ違う", oneChange, 1, 1.5],
    [
      "1字だけ違う組を先に全部確かめる",
      [...oneChange, "7+1=2", "4+1=2"],
      2,
      3.5,
    ],
  ] as const;

  test.each(changeCases)(
    "%sとして数えること",
    (_, equations, answerChangeCount, expected) => {
      const count = countCalculationsByChanges(
        startEquation,
        equations,
        answerChangeCount,
        "last",
      );

      expect(count).toBe(expected);
    },
  );

  const sharedLeft = ["7+1=2", "4+1=2", "9+1=2"];
  const endCases = [
    ["last", 2],
    ["first", 1],
  ] as const;

  test.each(endCases)(
    "計算で出す字の端を %s にして、その字だけが違う式をまとめて数えること",
    (calculatedEnd, expected) => {
      const count = countCalculationsByChanges(
        startEquation,
        sharedLeft,
        2,
        calculatedEnd,
      );

      expect(count).toBe(expected);
    },
  );
});

describe("countCalculationsByColumn", () => {
  const onesEquations = ["19+1=10", "19+1=20", "14+1=10", "14+1=20"];

  test("一の位が合わない組は、十の位を確かめずに捨てること", () => {
    const count = countCalculationsByColumn(
      "12+1=10",
      onesEquations,
      2,
      "last",
    );

    // 1字だけ違う式（19+1=10、14+1=10）までが3通り、2字違う式を足しても増えない。
    expect(count).toBe(3.5);
  });

  const carryCases = [
    // 20台−30台 は、一の位がどの数でも負になるので、十の位の1回だけで捨てられる。
    [
      "一の位がどの数でも合わない20台−30台",
      "20-30=5",
      ["20-31=5", "20-32=5", "20-33=5", "20-34=5"],
      1,
    ],
    // 30台−20台 は、一の位で繰り下がれば1けたになるので、一の位の4通りを計算する。
    [
      "一の位で繰り下がれば合う30台−20台",
      "30-20=5",
      ["30-21=5", "30-22=5", "30-23=5", "30-24=5"],
      2.5,
    ],
  ] as const;

  test.each(carryCases)(
    "%sの組の、計算の数を数えること",
    (_, twoDigitStart, equations, expected) => {
      const count = countCalculationsByColumn(
        twoDigitStart,
        equations,
        1,
        "last",
      );

      expect(count).toBe(expected);
    },
  );

  // 一の位からは、1字違いが3通り（1・2・3）で、2字違いは増えないので 3.5 回。
  // 十の位からは、1字違いが1通り（2）、2字違いが3通り（5・6・7）なので 3 回。
  const columnEquations = [
    "21-30=5",
    "22-30=5",
    "23-30=5",
    "51-30=5",
    "61-30=5",
    "71-30=5",
  ];

  test("始める位を途中で変えずに、少なく済む方の位から始めた数にすること", () => {
    const count = countCalculationsByColumn(
      "20-30=5",
      columnEquations,
      2,
      "last",
    );

    expect(count).toBe(3);
  });
});
