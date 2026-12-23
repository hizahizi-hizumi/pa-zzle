import { retractionCountFlows } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { createFleetPuzzleRetractionCountFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/retraction-count-flows";

describe("createFleetPuzzleRetractionCountFigure", () => {
  const figures = retractionCountFlows.map(
    createFleetPuzzleRetractionCountFigure,
  );

  test("本番と同じ数え方で、流れごとの置き直しの回数を求めること", () => {
    const counts = figures.map(({ retractedShipCount }) => retractedShipCount);

    expect(counts).toEqual([0, 1, 0, 1, 0, 1]);
  });

  test("どの流れも、右上に船があり左下に海がある同じ姿から始まること", () => {
    const openings = figures.map(({ frames }) => frames[0]?.figure.marks);

    expect(new Set(openings.map((marks) => JSON.stringify(marks)))).toEqual(
      new Set([JSON.stringify([null, "ship", "water", null])]),
    );
  });

  test("矢印の言葉に、手と2回以上の回数を言うこと", () => {
    const steps = figures.map(({ steps: names, returnStep }) => [
      ...names,
      ...(returnStep === undefined ? [] : [`戻る:${returnStep}`]),
    ]);

    expect(steps).toEqual([
      ["押す"],
      ["押す", "押す"],
      ["押す", "押す", "戻る:押す/2回"],
      ["数字を/押す", "待った/2回"],
      ["待った"],
      ["盤面を/戻す"],
    ]);
  });

  test("コマごとに、その手で押したマスか数字を示すこと", () => {
    const pressed = figures.map(({ frames }) =>
      frames
        .slice(1)
        .map(({ pressedCell, pressedLine }) => pressedCell ?? pressedLine),
    );

    expect(pressed).toEqual([
      [1],
      [2, 1],
      [2, 1],
      [{ axis: "row", index: 0 }, undefined],
      [undefined],
      [undefined],
    ]);
  });

  test("途中のコマは、その手の結果の姿を見せること", () => {
    const middles = figures
      .filter(({ frames }) => frames.length === 3)
      .map(({ frames }) => frames[1]?.figure.marks);

    expect(middles).toEqual([
      [null, "ship", null, null],
      [null, "ship", null, null],
      ["water", "ship", "water", null],
    ]);
  });

  test("最後のコマから戻す手は、1つ前のコマと同じ姿へ戻すこと", () => {
    const { moves, returnMove } = retractionCountFlows[2];
    const returned = createFleetPuzzleRetractionCountFigure({
      moves: [...moves, returnMove],
      caption: "",
    });

    expect(returned.frames.at(-1)?.figure.marks).toEqual(
      figures[2]?.frames[1]?.figure.marks,
    );
  });

  test("最後のコマで船が消えていること", () => {
    const remaining = figures.map(({ frames }) =>
      frames.at(-1)?.figure.marks.includes("ship"),
    );

    expect(remaining).toEqual(figures.map(() => false));
  });
});
