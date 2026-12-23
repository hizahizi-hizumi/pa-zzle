import type { CSSProperties } from "react";

import { pastureColorStyle } from "@/games/loop-puzzle/ui/pasture-colors";

/** 見出しの帯と、盤の下の知らせとボタンの帯には、草の束を重ねない。 */
const TUFTS_CLASS_NAME =
  "size-full bg-(--pasture-ground-tuft) [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,transparent_5rem,black_8rem,black_calc(100%-9rem),transparent_calc(100%-7rem)),var(--pasture-tuft-tile)] [mask-size:100%_100%,56px_64px]";

const tuftTile = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="64" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round"><path d="M14 20l-1.5-4M17 20v-5.6M20 20l1.5-4M42 52l-1.5-4M45 52v-5.6M48 52l1.5-4"/></svg>',
)}")`;

type LoopPuzzleGroundProps = {
  /** 説明の文を地の上に直に置く画面では、文字に重ならないよう草の束を敷かない。 */
  plain?: boolean;
};

export function LoopPuzzleGround({ plain = false }: LoopPuzzleGroundProps) {
  return (
    <div className="size-full bg-(--pasture-ground)" style={pastureColorStyle}>
      {!plain && (
        <div
          className={TUFTS_CLASS_NAME}
          style={{ "--pasture-tuft-tile": tuftTile } as CSSProperties}
        />
      )}
    </div>
  );
}
