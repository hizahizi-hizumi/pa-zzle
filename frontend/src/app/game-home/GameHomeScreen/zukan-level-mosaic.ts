import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

/** 横長の縮図でもマスが正方形に見える列の数。 */
export function countZukanLevelMosaicColumns(problemCount: number): number {
  return Math.max(1, Math.ceil(Math.sqrt(problemCount * 2)));
}

export function listZukanLevelMosaicPaths(
  statuses: readonly ZukanProblemStatus[],
  columnCount: number,
): ReadonlyMap<ZukanProblemStatus, string> {
  const paths = new Map<ZukanProblemStatus, string>();
  let runStart = 0;
  for (let index = 1; index <= statuses.length; index += 1) {
    const status = statuses[runStart];
    const continuesRun =
      index < statuses.length &&
      statuses[index] === status &&
      index % columnCount !== 0;
    if (status === undefined || continuesRun) {
      continue;
    }
    const row = Math.floor(runStart / columnCount);
    const column = runStart % columnCount;
    paths.set(
      status,
      `${paths.get(status) ?? ""}M${column},${row}h${index - runStart}v1h${runStart - index}z`,
    );
    runStart = index;
  }
  return paths;
}
