import { countLineConnectCells } from "@/games/line-connect/puzzle/board";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";
import {
  createLineConnectExampleBoard,
  findLineConnectExampleHintCell,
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
    ["しつけ糸を引く操作", bastingExamples.draw],
    ["しつけ糸を線にする操作", bastingExamples.join],
    ["しつけ糸を消す操作", bastingExamples.remove],
  ])("%sの例は、触る前に最初の手がかりを盤面の中に出すこと", (_, example) => {
    const cell = findLineConnectExampleHintCell(
      createLineConnectExampleBoard(example),
    );

    expect(cell).toBe(getLineConnectHowToPlayHintCell(example.hints[0]!));
    expect(cell).toBeLessThan(countLineConnectCells(example.board));
  });
});
