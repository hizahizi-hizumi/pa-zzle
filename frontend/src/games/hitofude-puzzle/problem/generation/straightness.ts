// 研究用 Python の straight_ratio の run と同じ値。
const STRAIGHT_RUN_CELL_COUNT = 4;

// 研究用 Python の straight_ratio と同じ定義。行優先の番号で隣接マスをたどる道を前提とする。
export function measureHitofudePuzzleStraightRatio(
  path: readonly number[],
): number {
  if (path.length < 3) {
    return 0;
  }
  const covered = new Uint8Array(path.length);
  let runStart = 0;
  for (let step = 1; step < path.length; step += 1) {
    const isLastStep = step === path.length - 1;
    const continuesRun =
      !isLastStep &&
      path[step + 1]! - path[step]! === path[runStart + 1]! - path[runStart]!;
    if (continuesRun) {
      continue;
    }
    if (step - runStart + 1 >= STRAIGHT_RUN_CELL_COUNT) {
      covered.fill(1, runStart, step + 1);
    }
    runStart = step;
  }
  return covered.reduce((sum, value) => sum + value, 0) / path.length;
}
