import {
  countCalculationsByChanges,
  countCalculationsByColumn,
  countChangedCharacters,
} from "@/games/matchstick/problem/generation/reading-model";

const startEquation = "1+1=3";

describe("countChangedCharacters", () => {
  test("違う字の数を数えること", () => {
    const count = countChangedCharacters(startEquation, "7-1=6");

    expect(count).toBe(3);
  });
});

describe("countCalculationsByChanges", () => {
  // 1つの字だけが違う式は、どの字が違うかごとに1回の計算で済む。
  const oneChange = ["7+1=3", "4+1=3", "1+1=2"];

  const changeCases = [
    ["答えが1字だけ違う", oneChange, 1, 1.5],
    ["始めの式と同じに読める式は数えない", ["1+1=3", ...oneChange], 1, 1.5],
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

  test("計算で出す字の端によって、まとめて確かめられる式が変わること", () => {
    const equations = ["7+1=2", "4+1=2", "9+1=2"];

    const last = countCalculationsByChanges(
      startEquation,
      equations,
      2,
      "last",
    );
    const first = countCalculationsByChanges(
      startEquation,
      equations,
      2,
      "first",
    );

    expect(last).toBe(2);
    expect(first).toBe(1);
  });
});

describe("countCalculationsByColumn", () => {
  test("一の位が合わない組は、十の位を確かめずに捨てること", () => {
    const twoDigitStart = "12+1=10";
    const matching = ["19+1=10", "19+1=20"];
    const count = countCalculationsByColumn(
      twoDigitStart,
      [...matching, "14+1=10", "14+1=20"],
      2,
      "last",
    );

    // 1字だけ違う式（19+1=10、14+1=10）までが3通り、2字違う式を足しても増えない。
    expect(count).toBe(3.5);
  });
});
