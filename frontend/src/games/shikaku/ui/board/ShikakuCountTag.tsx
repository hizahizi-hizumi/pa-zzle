import { COUNT_TAG_SIDE_PX } from "@/games/shikaku/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type ShikakuCountTagProps = {
  count: number;
  role?: "status";
};

const LARGE_COUNT = 100;

export function ShikakuCountTag({ count, role }: ShikakuCountTagProps) {
  return (
    <span
      role={role}
      className={cn(
        "flex items-center justify-center whitespace-nowrap rounded-sm border-2 border-(--floor-plan-draft-line) bg-(--floor-plan-count-tag) font-bold font-sans text-(--floor-plan-count-text) tabular-nums leading-none",
        count >= LARGE_COUNT ? "text-xs" : "text-base",
      )}
      style={{ width: COUNT_TAG_SIDE_PX, height: COUNT_TAG_SIDE_PX }}
    >
      {count}
      <span className="sr-only">マス</span>
    </span>
  );
}
