import { useId } from "react";
import { WavePattern } from "@/games/bridges/ui/WavePattern";

const wideWaveTile = {
  width: 233,
  height: 181,
  marks: [
    { x: 31, y: 42, large: false },
    { x: 152, y: 97, large: true },
    { x: 78, y: 158, large: false },
  ],
} as const;

export function SeaWideWaves() {
  const id = useId();
  return (
    <>
      <defs>
        <WavePattern id={id} tile={wideWaveTile} unit={1} />
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </>
  );
}
