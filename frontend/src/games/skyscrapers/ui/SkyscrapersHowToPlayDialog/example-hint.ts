import {
  findSelectedExampleCity,
  hasSameExampleCities,
  type SkyscrapersExampleGroup,
  type SkyscrapersExamplePress,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-group";

/** 手がかりどおりに押したところまで。`cities` は、次の手がかりを出す街の姿。 */
export type SkyscrapersExampleHintProgress = {
  step: number;
  cities: SkyscrapersExampleGroup;
};

type LotPress = Extract<SkyscrapersExamplePress, { kind: "lot" }>;

function isSamePress(
  left: SkyscrapersExamplePress,
  right: SkyscrapersExamplePress,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function isSelected(
  { sessions }: SkyscrapersExampleGroup,
  { city, cellIndex }: LotPress,
): boolean {
  return sessions[city]?.selectedCellIndex === cellIndex;
}

/** 高さを押す手がかりの前に、選ばれているはずのマス。 */
function findRequiredLot(
  hints: readonly SkyscrapersExamplePress[],
  step: number,
): LotPress | null {
  return (
    hints.slice(0, step).findLast((hint): hint is LotPress => {
      return hint.kind === "lot";
    }) ?? null
  );
}

export function findSkyscrapersExampleHint(
  hints: readonly SkyscrapersExamplePress[],
  { step, cities }: SkyscrapersExampleHintProgress,
  group: SkyscrapersExampleGroup,
): SkyscrapersExamplePress | null {
  const hint = hints[step];
  if (hint === undefined || !hasSameExampleCities(group, cities)) {
    return null;
  }
  const lot = hint.kind === "height" ? findRequiredLot(hints, step) : null;
  return lot !== null && !isSelected(group, lot) ? lot : hint;
}

export function followSkyscrapersExampleHint(
  hints: readonly SkyscrapersExamplePress[],
  progress: SkyscrapersExampleHintProgress,
  press: SkyscrapersExamplePress,
  before: SkyscrapersExampleGroup,
  after: SkyscrapersExampleGroup,
  initial: SkyscrapersExampleGroup,
): SkyscrapersExampleHintProgress {
  const hint = findSkyscrapersExampleHint(hints, progress, before);
  if (hint !== null && isSamePress(hint, press)) {
    const followed = hints[progress.step];
    return followed !== undefined && isSamePress(followed, press)
      ? { step: progress.step + 1, cities: after }
      : progress;
  }
  const returned =
    !hasSameExampleCities(before, after) &&
    hasSameExampleCities(after, initial);
  if (!returned) {
    return progress;
  }
  const [first] = hints;
  const startsSelected =
    first?.kind === "lot" &&
    findSelectedExampleCity(after) !== null &&
    isSelected(after, first);
  return { step: startsSelected ? 1 : 0, cities: initial };
}
