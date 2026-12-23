import type { TentsCellView } from "@/games/tents/session/session";
import { violationMarkTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { GrassIcon } from "@/games/tents/ui/board/TentsCellFace/GrassIcon";
import { TentIcon } from "@/games/tents/ui/board/TentsCellFace/TentIcon";
import { TreeIcon } from "@/games/tents/ui/board/TentsCellFace/TreeIcon";
import { cn } from "@/lib/utils";

type TentsCellFaceProps = {
  view: TentsCellView;
  tentClearStep?: number | null;
};

function getSoilClassName({ square, placement }: TentsCellView): string {
  if (square === "tree") {
    return "bg-(--camp-tree-soil)";
  }
  return placement === "grass" ? "bg-(--camp-grass-soil)" : "bg-(--camp-soil)";
}

/** 赤は、囲む要素の `group` と `data-violated` で出す。 */
export function TentsCellFace({
  view,
  tentClearStep = null,
}: TentsCellFaceProps) {
  const { square, placement } = view;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 border-r border-b border-(--camp-soil-line)",
          getSoilClassName(view),
        )}
      />
      <span
        aria-hidden="true"
        data-clear-part="dusk"
        className="pointer-events-none absolute inset-0 bg-(--camp-dusk) opacity-0 in-data-completed:opacity-100"
      />
      {placement === "grass" && (
        <span className="pointer-events-none absolute inset-0">
          <GrassIcon />
        </span>
      )}
      {square === "tree" && (
        <span className="pointer-events-none absolute inset-[4%]">
          <TreeIcon tone="normal" />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <TreeIcon tone="violated" />
          </span>
        </span>
      )}
      {placement === "tent" && (
        <span
          data-clear-part="tent"
          data-clear-step={tentClearStep ?? undefined}
          className="pointer-events-none absolute inset-[4%]"
        >
          <TentIcon tone="normal" lanternClearStep={tentClearStep} />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <TentIcon tone="violated" />
          </span>
        </span>
      )}
    </>
  );
}
