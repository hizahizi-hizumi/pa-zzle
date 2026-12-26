import { campIconViewBox } from "@/games/tents/ui/board/TentsBoard/camp-icon-geometry";

export function NoTentMark() {
  return (
    <svg viewBox={campIconViewBox} aria-hidden="true" className="size-full">
      <circle r={3.6} className="fill-play-mark" />
    </svg>
  );
}
