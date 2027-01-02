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
  "/puzzles/tents": true,
  "/puzzles/line-connect": true,
  "/puzzles/number-snake": true,
  "/puzzles/packing-puzzle": true,
  "/puzzles/skyscrapers": true,
  "/puzzles/make-24": true,
  "/puzzles/pearl-loop": true,
  "/puzzles/kotoba-ate": true,
  "/puzzles/fleet-puzzle": true,
  "/puzzles/lights-off": true,
  "/puzzles/number-pyramid": true,
} satisfies Record<string, boolean>;

export type FeatureFlag = keyof typeof releasedFeatures;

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

export function isRegisteredFeature(name: string): name is FeatureFlag {
  return Object.hasOwn(releasedFeatures, name);
}

export function isFeatureUnreleased(flag: FeatureFlag): boolean {
  return !releasedFeatures[flag];
}

export const _private = { isFeatureShown };
