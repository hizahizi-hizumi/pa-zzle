import { countLineConnectCells } from "@/games/line-connect/puzzle/board";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";
import {
  createLineConnectExampleBoard,
  findLineConnectExampleHint,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import {
  bastingExamples,
  connectRuleExample,
  coverageRuleExamples,
  crossingRuleExample,
  drawOperationExample,
  getLineConnectHowToPlayHintCell,
  goalFigure,
  joinOperationExample,
  pressLineOperationExample,
  redrawOperationExample,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";

describe("goalFigure", () => {
  test("線を全部つないだ姿が、決まりを満たした完成になること", () => {
    const solved = isLineConnectSolved(
      goalFigure.board,
      goalFigure.routes.map((route) => createConnectedLineConnectLine(route)),
    );

    expect(solved).toBe(true);
  });
});

describe("例の盤面", () => {
  test.each([
    ["つなぐルール", connectRuleExample],
    ["全部埋めるルール", coverageRuleExamples.uncovered],
    ["交わらないルール", crossingRuleExample],
    ["線を引く操作", drawOperationExample],
    ["線の先どうしをつなぐ操作", joinOperationExample],
    ["途中から変える操作", redrawOperationExample],
    ["ほかの線を選ぶ操作", pressLineOperationExample],
    ["下書きの線を引く操作", bastingExamples.draw],
    ["下書きの線を線にする操作", bastingExamples.join],
    ["下書きの線を消す操作", bastingExamples.remove],
  ])("%sの例は、触る前に最初の手がかりを盤面の中に出すこと", (_, example) => {
    const cell = findLineConnectExampleHint(
      createLineConnectExampleBoard(example),
    )?.cell;

    expect(cell).toBe(getLineConnectHowToPlayHintCell(example.hints[0]!));
    expect(cell).toBeLessThan(countLineConnectCells(example.board));
  });
});
