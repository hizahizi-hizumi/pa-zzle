import {
  type ReflectionCell,
  reflectionPieces,
} from "@/games/reflection/puzzle/board";

export type ReflectionCellCode = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const reflectionCellsByCode = [
  null,
  ...reflectionPieces,
] as const satisfies readonly ReflectionCell[];

export const reflectionCellCodes = reflectionCellsByCode.map(
  (_, code) => code as ReflectionCellCode,
);

export function toReflectionCellCode(cell: ReflectionCell): ReflectionCellCode {
  return (
    cell === null ? 0 : reflectionPieces.indexOf(cell) + 1
  ) as ReflectionCellCode;
}

export function fromReflectionCellCode(
  code: ReflectionCellCode,
): ReflectionCell {
  return reflectionCellsByCode[code];
}
