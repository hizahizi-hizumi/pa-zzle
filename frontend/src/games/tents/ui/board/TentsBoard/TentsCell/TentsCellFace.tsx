import { playPartStyles } from "@/components/play-part-styles";
import type { TentsCellView } from "@/games/tents/session/session";
import { violationMarkTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { NoTentMark } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/NoTentMark";
import { TentIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TentIcon";
import { TreeIcon } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace/TreeIcon";
import { cn } from "@/lib/utils";

type TentsCellFaceProps = {
  view: TentsCellView;
  completed: boolean;
};

/** 赤は、囲む要素の `group` と `data-violated` で出す。 */
export function TentsCellFace({ view, completed }: TentsCellFaceProps) {
  const { square, placement } = view;
  return (
    <>
      {placement === "grass" && (
        <span
          data-clear="vanish"
          className={cn(
            "pointer-events-none absolute inset-0",
            completed && "opacity-0",
          )}
        >
          <NoTentMark />
        </span>
      )}
      {square === "tree" && (
        <span className="pointer-events-none absolute inset-0">
          <TreeIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            {/* 並んで赤くなったマスの間に、区切りの線を残す。 */}
            <span
              className={cn(
                "absolute inset-[calc(var(--border-width-play-rule)/2)]",
                playPartStyles.wrongFace,
              )}
            />
            <span className="absolute inset-0">
              <TreeIcon tone="violated" />
            </span>
          </span>
        </span>
      )}
      {placement === "tent" && (
        <span className="pointer-events-none absolute inset-0">
          <TentIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            {/* 並んで赤くなったマスの間に、区切りの線を残す。 */}
            <span
              className={cn(
                "absolute inset-[calc(var(--border-width-play-rule)/2)]",
                playPartStyles.wrongFace,
              )}
            />
            <span className="absolute inset-0">
              <TentIcon tone="violated" />
            </span>
          </span>
        </span>
      )}
    </>
  );
}
