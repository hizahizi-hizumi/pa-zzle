/** `path` のうち、今の線 `remainingPaths` に残っていない区間を、残った線の端のマスから始めて終えるように分ける。 */
export function listLineConnectBrokenStretches(
  path: readonly number[],
  remainingPaths: readonly (readonly number[])[],
): number[][] {
  function isRemaining(from: number, to: number): boolean {
    return remainingPaths.some(function hasStep(remaining) {
      const index = remaining.indexOf(from);
      return (
        index !== -1 &&
        (remaining[index + 1] === to || remaining[index - 1] === to)
      );
    });
  }

  const stretches: number[][] = [];
  let stretch: number[] | null = null;
  for (const [index, to] of path.slice(1).entries()) {
    const from = path[index]!;
    if (isRemaining(from, to)) {
      stretch = null;
      continue;
    }
    if (stretch === null) {
      stretch = [from];
      stretches.push(stretch);
    }
    stretch.push(to);
  }
  return stretches;
}
