import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";

/** 地の絵の見本。上端の帯は `ground.color` の単色なので、絵は同じ色から始める。 */
export function SampleBackdrop({ clearing }: Make24WorldProps) {
  return (
    <div
      className="size-full transition-opacity duration-700 motion-reduce:transition-none"
      style={{
        backgroundImage: "linear-gradient(transparent 40%, #f2cf63)",
        opacity: clearing ? 1 : 0,
      }}
    />
  );
}
