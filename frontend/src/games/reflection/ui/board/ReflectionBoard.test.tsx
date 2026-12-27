import { cleanup, render } from "@testing-library/react";

import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import { computeReflectionClues } from "@/games/reflection/puzzle/laser";
import { listReflectionClueMatches } from "@/games/reflection/puzzle/rules";
import { ReflectionBoard } from "@/games/reflection/ui/board/ReflectionBoard";

const clues = computeReflectionClues(
  parseReflectionBoard(["...", ".@.", "..."]),
);
const board = parseReflectionBoard(["...", "..@", "..."]);
const clueMatches = listReflectionClueMatches(board, clues);

function ignoreInput() {}

function renderBoard(allPiecesPlaced: boolean): void {
  render(
    <ReflectionBoard
      board={board}
      clues={clues}
      clueMatches={clueMatches}
      selection={null}
      laser={null}
      interactionDisabled={false}
      progress="playing"
      allPiecesPlaced={allPiecesPlaced}
      onSelectCell={ignoreInput}
      onSelectClue={ignoreInput}
      onRemovePiece={ignoreInput}
      onClearAnimationComplete={ignoreInput}
    />,
  );
}

afterEach(cleanup);

describe("ReflectionBoard", () => {
  test.each([
    ["手持ちが残っている間は、合っていない数字も示さない", false, 0],
    [
      "手持ちをすべて置いたら、合っていない数字だけを示す",
      true,
      clueMatches.filter((matched) => !matched).length,
    ],
  ])("%sこと", (_, allPiecesPlaced, expected) => {
    renderBoard(allPiecesPlaced);

    const marked = document.querySelectorAll(
      '[data-unmatched-at-end="true"][data-matched="false"]',
    );

    expect(marked).toHaveLength(expected);
  });
});
