import {
  type CellSet,
  emptyCellSet,
  hasCell,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import { listOrientedCellOrders } from "@/games/lights-off/problem/generation/symmetry";

type LeastChecksInput = {
  lights: CellSet;
  /** 確かめる前に、まだ押すかもしれないマス。 */
  availableCells: CellSet;
  /** 確かめて「押さない」と分かるマスと、1か所ずつの重さ。 */
  refutationCostByCell: ReadonlyMap<number, number>;
  /** 確かめた後と、偶奇をたどった後にも残るマス。 */
  remainingCells: CellSet;
  usesUnlitCells: boolean;
  pressedAtLeastOnce: readonly CellSet[];
};

/**
 * 必ず押すマスの1つを決めるのに、確かめるマスの重さの和の、小さい値。
 *
 * 押すマスを決めるには、同じ明かりを変えられるほかのマスが全部「押さない」と分かればよい。そのそれぞれは、押すと無理だと
 * 確かめるか、消えているマスの偶奇から導く。同じマスを2か所の理由に使っても、確かめるのは1回と数える。
 * 理由の組み合わせの全部は調べないので、最小より大きいことがある。盤の向きで値が変わらないよう、8つの向きの順で求めて比べる。
 */
export function measureLightsOffLeastChecks(
  { size, pressableCells, footprints }: LightsOffReadingBoard,
  {
    lights,
    availableCells,
    refutationCostByCell,
    remainingCells,
    usesUnlitCells,
    pressedAtLeastOnce,
  }: LeastChecksInput,
): number {
  function weigh(checkedCells: CellSet): number {
    return listCells(checkedCells).reduce(
      (sum, cellIndex) => sum + refutationCostByCell.get(cellIndex)!,
      0,
    );
  }

  const choicesByUnlitCell = new Map(
    (usesUnlitCells ? listCells(pressableCells & ~lights) : []).flatMap(
      (cellIndex) => {
        const choices = listCells(footprints[cellIndex]! & availableCells);
        return choices.length > 0 ? [[cellIndex, choices] as const] : [];
      },
    ),
  );

  /** マスを `cellOrder` の順に見て、「押さない」と分かるマスごとに、理由になる確かめるマスを集める。 */
  function collectReasons(cellOrder: readonly number[]) {
    const ranks = cellOrder.reduce<number[]>((ranked, cellIndex, rank) => {
      ranked[cellIndex] = rank;
      return ranked;
    }, []);
    const unlitChoices = cellOrder.flatMap((unlitCell) => {
      const choices = choicesByUnlitCell.get(unlitCell);
      return choices === undefined
        ? []
        : [[...choices].sort((left, right) => ranks[left]! - ranks[right]!)];
    });
    const checksByCell = new Map<number, CellSet>(
      [...refutationCostByCell.keys()].map((cellIndex) => [
        cellIndex,
        1n << BigInt(cellIndex),
      ]),
    );
    const costByCell = new Map(refutationCostByCell);

    function joinChecks(cellIndices: readonly number[]): CellSet | null {
      let checks = emptyCellSet;
      for (const cellIndex of cellIndices) {
        const own = checksByCell.get(cellIndex);
        if (own === undefined) {
          return null;
        }
        checks |= own;
      }
      return checks;
    }

    let hasChanged = usesUnlitCells;
    while (hasChanged) {
      hasChanged = false;
      for (const choices of unlitChoices) {
        for (const cellIndex of choices) {
          if (hasCell(remainingCells, cellIndex)) {
            continue;
          }
          const checks = joinChecks(
            choices.filter((choice) => choice !== cellIndex),
          );
          if (checks === null) {
            continue;
          }
          const cost = weigh(checks);
          if (cost < (costByCell.get(cellIndex) ?? Number.POSITIVE_INFINITY)) {
            checksByCell.set(cellIndex, checks);
            costByCell.set(cellIndex, cost);
            hasChanged = true;
          }
        }
      }
    }
    return joinChecks;
  }

  const excludedByDecision = [
    ...listCells(lights).map((litCell) => footprints[litCell]!),
    ...pressedAtLeastOnce,
  ].flatMap((cells) => {
    const choices = cells & availableCells;
    return listCells(choices & remainingCells).length === 1
      ? [listCells(choices & ~remainingCells)]
      : [];
  });
  const cellOrders = usesUnlitCells
    ? listOrientedCellOrders(size)
    : listOrientedCellOrders(size).slice(0, 1);
  return Math.min(
    ...cellOrders.flatMap((cellOrder) => {
      const joinChecks = collectReasons(cellOrder);
      return excludedByDecision.map((cellIndices) =>
        weigh(joinChecks(cellIndices)!),
      );
    }),
  );
}
