import { createMake24Result } from "@/games/make-24/play/use-make-24-play";
import { getMake24ScoreCriteria } from "@/games/make-24/ui/result/Make24ResultScreen/score-criteria";

describe("getMake24ScoreCriteria", () => {
  const result = createMake24Result(
    {
      expression: {
        kind: "operation",
        left: {
          kind: "operation",
          left: { kind: "number", value: 2 },
          operator: "add",
          right: { kind: "number", value: 10 },
        },
        operator: "multiply",
        right: {
          kind: "operation",
          left: { kind: "number", value: 7 },
          operator: "subtract",
          right: { kind: "number", value: 5 },
        },
      },
      elapsedMs: 90_000,
      missedTargetCount: 2,
      restartCount: 0,
    },
    { formStage: 1, averageFirstCalculationMisses: 3, writtenTokenCount: 11 },
  );

  test("基準時間が何から決まるかを、式ではなく言葉で示すこと", () => {
    const [speed] = getMake24ScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は、24の作り方の思いつきにくさ、始めに計算する2つの数の見つけにくさ、式の長さで決まる。",
    );
  });

  test("24以外の答えと戻す操作では減点しないと示すこと", () => {
    const [speed] = getMake24ScoreCriteria(result);

    expect(speed?.description).toContain(
      "24以外の答え・「盤面を戻す」では減点しない。",
    );
  });
});
