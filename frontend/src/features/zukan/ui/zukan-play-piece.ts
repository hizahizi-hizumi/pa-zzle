import {
  findZukanPieceShape,
  getZukanPiecePath,
} from "@/features/zukan/ui/zukan-piece-shape";
import {
  countZukanSheetColumns,
  estimateZukanSheetWidthPx,
} from "@/features/zukan/ui/zukan-sheet-layout";
import type { ZukanSheetPlace } from "@/features/zukan/zukan-collection";

const DEFAULT_ZUKAN_PIECE_SHAPE = "1,-1,1,-1";

let playPiece: { problemId: string; path: string } | null = null;

export function rememberZukanPlayPiece(
  problemId: string,
  piecePath: string,
): void {
  playPiece = { problemId, path: piecePath };
}

export function getZukanSolvedPiecePath(problemId: string | undefined): string {
  return playPiece !== null && playPiece.problemId === problemId
    ? playPiece.path
    : getZukanPiecePath(DEFAULT_ZUKAN_PIECE_SHAPE);
}

/** 続けて解いた問題は台紙から持ち出していないので、これから開く台紙の列の数を見積もって、はまる枠の形を求める。 */
export function getZukanPlacedPiecePath(place: ZukanSheetPlace | null): string {
  if (place === null || playPiece?.problemId === place.problemId) {
    return getZukanSolvedPiecePath(place?.problemId);
  }
  const { index, problemCount } = place;
  return getZukanPiecePath(
    findZukanPieceShape(
      index,
      problemCount,
      problemCount,
      countZukanSheetColumns(
        estimateZukanSheetWidthPx(window.innerWidth),
        problemCount,
      ),
    ),
  );
}

export function findZukanPlayPiecePath(): string | null {
  return playPiece?.path ?? null;
}
