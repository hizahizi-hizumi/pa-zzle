import type { StickPose } from "@/games/matchstick/ui/board/board-geometry";
import { silhouettePath } from "@/games/matchstick/ui/board/matchstick-shape";
import { cn } from "@/lib/utils";

/** `next` は次に押す所、`placed` は手順どおりに置けた所。 */
export type MatchstickMark =
  | { kind: "next"; recallId: number | null }
  | { kind: "placed"; id: number };

type MatchstickPlaceMarkProps = {
  pose: StickPose;
  placeKey: string;
  mark: MatchstickMark;
};

// 外側の半分だけが見えるので、見せたい太さの倍にする。
const MARK_WIDTH_PX = 5;
const RECALL_WIDTH_PX = 9;

const outlineClassName =
  "fill-none stroke-play-line [stroke-linejoin:round] [vector-effect:non-scaling-stroke]";
const fadeAwayClassName =
  "fill-mode-forwards animate-out fade-out-0 delay-(--duration-slow) duration-(--duration-slow) ease-standard";

/**
 * チュートリアルの印。共通の四角い印は、棒が細く隣の棒と近いので、縁が棒につながって見えたり、頭の端を切ったりする。
 * 棒の外形に沿った線にして、どの棒にも重ならないようにする。棒より下に描く。
 */
export function MatchstickPlaceMark({
  pose: { x, y, angle },
  placeKey,
  mark,
}: MatchstickPlaceMarkProps) {
  const transform = `translate(${x} ${y}) rotate(${angle})`;
  if (mark.kind === "placed") {
    return (
      <path
        key={mark.id}
        d={silhouettePath}
        transform={transform}
        strokeWidth={MARK_WIDTH_PX}
        data-matchstick-mark="placed"
        data-place={placeKey}
        className={cn(outlineClassName, fadeAwayClassName)}
      />
    );
  }
  return (
    <>
      <path
        d={silhouettePath}
        transform={transform}
        strokeWidth={MARK_WIDTH_PX}
        data-matchstick-mark="next"
        data-place={placeKey}
        className={outlineClassName}
      />
      {mark.recallId !== null && (
        <path
          key={mark.recallId}
          d={silhouettePath}
          transform={transform}
          strokeWidth={RECALL_WIDTH_PX}
          className={cn(outlineClassName, fadeAwayClassName)}
        />
      )}
    </>
  );
}
