import {
  type TangramPieceKind,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

const kindNames: Record<TangramPieceKind, string> = {
  "large-triangle": "大きい三角形",
  "medium-triangle": "中くらいの三角形",
  "small-triangle": "小さい三角形",
  square: "正方形",
  parallelogram: "平行四辺形",
};

export function getPieceAccessibleName(
  pieceIndex: number,
  placed: boolean,
): string {
  const kind = tangramPieces[pieceIndex]!;
  const sameKindIndexes = [...tangramPieces.keys()].filter(
    (index) => tangramPieces[index] === kind,
  );
  const number =
    sameKindIndexes.length > 1 ? sameKindIndexes.indexOf(pieceIndex) + 1 : "";
  return `${kindNames[kind]}${number} ${placed ? "影の上" : "手元"}`;
}
