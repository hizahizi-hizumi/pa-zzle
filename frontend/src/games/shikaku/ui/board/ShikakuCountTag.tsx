import { playPartStyles } from "@/components/play-part-styles";
import { COUNT_TAG_SIDE_PX } from "@/games/shikaku/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type ShikakuCountTagProps = {
  count: number;
  role?: "status";
};

const LARGE_COUNT = 100;

/** 引いた四角の上に出ても四角と取り違えないよう、白い丸い札にする。 */
export function ShikakuCountTag({ count, role }: ShikakuCountTagProps) {
  return (
    <span
      role={role}
      className={cn(
        playPartStyles.outlinedTouch,
        playPartStyles.own,
        "flex items-center justify-center whitespace-nowrap rounded-full font-semibold leading-none",
        count >= LARGE_COUNT ? "text-xs" : "text-base",
      )}
      style={{ width: COUNT_TAG_SIDE_PX, height: COUNT_TAG_SIDE_PX }}
    >
      {count}
      <span className="sr-only">マス</span>
    </span>
  );
}
