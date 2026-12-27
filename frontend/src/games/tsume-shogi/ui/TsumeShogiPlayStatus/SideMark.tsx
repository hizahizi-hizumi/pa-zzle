import type { TsumeShogiSide } from "@/games/tsume-shogi/puzzle/position";
import { cn } from "@/lib/utils";

type SideMarkProps = {
  side: TsumeShogiSide;
  character: string;
};

/** ▲と△は書体によって大きさがそろわないので、字の代わりに同じ形で描く。 */
export function SideMark({ side, character }: SideMarkProps) {
  return (
    <>
      <span className="sr-only">{character}</span>
      <svg
        viewBox="0 -6 12 12"
        aria-hidden="true"
        className={cn(
          "size-3 shrink-0 stroke-current",
          side === "attacker" ? "fill-current" : "fill-none",
        )}
      >
        <path d="M4.5 -4l4 7.6h-8z" strokeLinejoin="round" />
      </svg>
    </>
  );
}
