import type {
  NumberSnakeBoard,
  NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  listNumberSnakeLinks,
  listNumberSnakeSeparatedCells,
} from "@/games/number-snake/puzzle/rules";

type NumberSnakeStatusAnnouncementProps = {
  board: NumberSnakeBoard;
  numbers: NumberSnakeNumbers;
  selectedNumber: number | null;
};

/** 盤面の印と赤で示すことを、読み上げにも伝える。 */
export function NumberSnakeStatusAnnouncement({
  board,
  numbers,
  selectedNumber,
}: NumberSnakeStatusAnnouncementProps) {
  const separatedNumbers = [
    ...listNumberSnakeSeparatedCells(listNumberSnakeLinks(board.size, numbers)),
  ]
    .flatMap((cellIndex) => numbers[cellIndex] ?? [])
    .toSorted((left, right) => left - right);

  return (
    <p role="status" className="sr-only">
      {selectedNumber !== null && `次に置く数字は${selectedNumber}。`}
      {separatedNumbers.length > 0 &&
        `離れている数字は${separatedNumbers.join("、")}。`}
    </p>
  );
}
