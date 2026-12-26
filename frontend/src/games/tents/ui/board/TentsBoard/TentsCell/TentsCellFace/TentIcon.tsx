import { campIconViewBox } from "@/games/tents/ui/board/TentsBoard/camp-icon-geometry";
import {
  TentShape,
  type TentTone,
} from "@/games/tents/ui/board/TentsBoard/TentShape";

type TentIconProps = {
  tone: Exclude<TentTone, "lit">;
};

export function TentIcon({ tone }: TentIconProps) {
  return (
    <svg
      viewBox={campIconViewBox}
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      <TentShape tone={tone} />
    </svg>
  );
}
