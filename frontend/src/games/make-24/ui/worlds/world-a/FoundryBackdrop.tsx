import {
  GRAIN_TILE_PX,
  useSandGrain,
} from "@/games/make-24/ui/worlds/world-a/sand-grain";

/** 夜の作業台に広がる鋳物砂。 */
export function FoundryBackdrop() {
  const grain = useSandGrain();
  return (
    <div
      className="size-full"
      style={{
        backgroundImage: grain && `url(${grain})`,
        backgroundSize: `${GRAIN_TILE_PX}px`,
      }}
    />
  );
}
