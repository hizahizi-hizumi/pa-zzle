import type {
  TentsBoardView,
  TentsCellView,
} from "@/games/tents/session/session";

/** `meadow` は張れないと分かっている野原（木のマスと、草を生やしたマス）、`soil` はそれ以外の空き地。 */
export type TentsLandKind = "meadow" | "soil";

export type TentsLandCorners = {
  topLeft: boolean;
  topRight: boolean;
  bottomRight: boolean;
  bottomLeft: boolean;
};

/** 同じ地面どうしがつながって見えるよう、丸めるのは、ほかの地面へ突き出た角だけにする。 */
export type TentsLand = {
  kind: TentsLandKind;
  roundedCorners: TentsLandCorners;
};

function getLandKind({ square, placement }: TentsCellView): TentsLandKind {
  return square === "tree" || placement === "grass" ? "meadow" : "soil";
}

/** 盤面のマスの順に並べる。盤面の縁はまっすぐに見せるので、縁に接する角は丸めない。 */
export function listTentsLands({
  size,
  cells,
}: Pick<TentsBoardView, "size" | "cells">): TentsLand[] {
  const kinds = cells.map(getLandKind);

  function findKind(row: number, column: number): TentsLandKind | undefined {
    return row < 0 || column < 0 || row >= size || column >= size
      ? undefined
      : kinds[row * size + column];
  }

  return kinds.map(function describeLand(kind, cellIndex) {
    const row = Math.floor(cellIndex / size);
    const column = cellIndex % size;

    function protrudes(rowOffset: -1 | 1, columnOffset: -1 | 1): boolean {
      const beside = findKind(row, column + columnOffset);
      const across = findKind(row + rowOffset, column);
      if (
        beside === undefined ||
        across === undefined ||
        beside === kind ||
        across === kind
      ) {
        return false;
      }
      // 斜めにだけ接する2つの野原は、角を残してつなげる。
      return (
        kind === "soil" ||
        findKind(row + rowOffset, column + columnOffset) !== kind
      );
    }

    return {
      kind,
      roundedCorners: {
        topLeft: protrudes(-1, -1),
        topRight: protrudes(-1, 1),
        bottomRight: protrudes(1, 1),
        bottomLeft: protrudes(1, -1),
      },
    };
  });
}
