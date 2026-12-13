import { getZukanPiecePath } from "@/features/zukan/ui/zukan-piece-shape";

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

export function findZukanPlayPiecePath(): string | null {
  return playPiece?.path ?? null;
}
