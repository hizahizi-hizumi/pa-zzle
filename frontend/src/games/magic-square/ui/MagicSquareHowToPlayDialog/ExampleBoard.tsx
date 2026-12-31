import { type ReactNode, useCallback, useState } from "react";

import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { listMagicSquareLineEvaluations } from "@/games/magic-square/puzzle/rules";
import type { MagicSquareSession } from "@/games/magic-square/session/session";
import {
  getMagicSquareFrameUnits,
  type MagicSquareBoardRegion,
} from "@/games/magic-square/ui/board/board-layout";
import { animateMagicSquareClear } from "@/games/magic-square/ui/board/clear-animation";
import {
  MagicSquareBoard,
  type MagicSquareCellRejection,
} from "@/games/magic-square/ui/board/MagicSquareBoard";

export const MAGIC_SQUARE_EXAMPLE_CELL = "clamp(52px, 12cqw, 72px)";

export function getMagicSquareExampleWidth(columns: number): string {
  return `min(100cqw, ${columns} * ${MAGIC_SQUARE_EXAMPLE_CELL})`;
}

// 本番の数の欄と同じ形に近づけるため、その内側の幅を上限にする。
export const MAGIC_SQUARE_EXAMPLE_PAD_WIDTH = "min(100cqw, 35rem)";

type ExampleBoardProps = {
  session: MagicSquareSession;
  region: MagicSquareBoardRegion;
  selectedCellIndex: number | null;
  width?: string;
  onSelectCell?: (cellIndex: number) => void;
  rejection?: MagicSquareCellRejection | null;
  renderCellOverlay?: (cellIndex: number) => ReactNode;
};

function ignore(): void {}

export function ExampleBoard({
  session,
  region,
  selectedCellIndex,
  width,
  onSelectCell,
  rejection = null,
  renderCellOverlay,
}: ExampleBoardProps) {
  const { puzzleState, problem } = session;
  const units = getMagicSquareFrameUnits(puzzleState.size, region);
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  // 演出の部品は、演出の完了を知らせる関数が替わると演出を始め直すので、描き直しても同じ関数を渡す。
  const finishClearAnimation = useCallback(
    () => setClearAnimationDone(true),
    [],
  );
  return (
    <div
      style={{
        width: width ?? getMagicSquareExampleWidth(units.columns),
        aspectRatio: `${units.columns} / ${units.rows}`,
      }}
    >
      <BoardClearAnimation
        active={session.status === "cleared" && !clearAnimationDone}
        cleared={session.status === "cleared"}
        onComplete={finishClearAnimation}
        animate={animateMagicSquareClear}
      >
        <MagicSquareBoard
          givens={problem.givens}
          board={puzzleState}
          memos={puzzleState.memos}
          lineEvaluations={listMagicSquareLineEvaluations(puzzleState)}
          selectedCellIndex={selectedCellIndex}
          interactionDisabled={onSelectCell === undefined}
          region={region}
          rejection={rejection}
          renderCellOverlay={renderCellOverlay}
          onSelectCell={onSelectCell ?? ignore}
        />
      </BoardClearAnimation>
    </div>
  );
}
