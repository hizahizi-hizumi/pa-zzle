import { campIconViewBox } from "@/games/tents/ui/board/TentsBoard/camp-icon-geometry";

export function GrassIcon() {
  return (
    <svg viewBox={campIconViewBox} aria-hidden="true" className="size-full">
      <path
        d="M0 6.5q.3-6 0-10.5M-3.2 6.5q-.8-5-4.3-7.5M3.2 6.5q.8-5 4.3-7.5"
        className="fill-none stroke-(--camp-grass-blade) stroke-(length:--tents-grass-blade-width)"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
