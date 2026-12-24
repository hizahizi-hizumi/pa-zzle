const releasedFeatures = {
  "/puzzles/water-sort": true,
  "/puzzles/nanpure": true,
  "/puzzles/minesweeper": true,
  "/puzzles/parking-jam": true,
  "/puzzles/slide-puzzle": true,
  "/puzzles/takuzu": true,
  "/puzzles/reflection": true,
  "/puzzles/hitofude-puzzle": true,
  "/puzzles/ice-floor-maze": true,
  "/puzzles/tsume-shogi": true,
  "/puzzles/hakoiri-musume": true,
  "/puzzles/bridges": true,
  "/puzzles/solitaire": true,
  "/puzzles/fukumenzan": true,
  "/puzzles/light-up": true,
  "/puzzles/magic-square": true,
  "/puzzles/shuttle-parking": true,
  "/puzzles/nurikabe": true,
  "/puzzles/loop-puzzle": true,
  "/puzzles/shikaku": true,
  "/puzzles/tents": false,
  "/puzzles/line-connect": false,
  "/puzzles/number-snake": true,
  "/puzzles/packing-puzzle": false,
  "/puzzles/skyscrapers": false,
  "/puzzles/make-24": false,
  "/puzzles/pearl-loop": true,
  "/puzzles/kotoba-ate": true,
  "/puzzles/fleet-puzzle": false,
} satisfies Record<string, boolean>;

type FeatureFlag = keyof typeof releasedFeatures;

function isFeatureShown(
  isReleased: boolean,
  showsUnreleased: boolean,
): boolean {
  return showsUnreleased || isReleased;
}

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return isFeatureShown(
    releasedFeatures[flag],
    import.meta.env.DEV || __PA_ZZLE_SHOWS_UNRELEASED_FEATURES__,
  );
}

export function isFeatureUnreleased(flag: FeatureFlag): boolean {
  return !releasedFeatures[flag];
}

export const _private = { isFeatureShown };
