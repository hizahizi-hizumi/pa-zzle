import type { CSSProperties } from "react";

import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
  type HowToPlayPressHintFrame,
  type HowToPlayPressHintPointer,
} from "@/components/HowToPlayPressHint";
import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { ReflectionCell } from "@/games/reflection/puzzle/board";
import type { ReflectionSide } from "@/games/reflection/puzzle/laser";
import { LASER_TIP_OUTSET } from "@/games/reflection/ui/board/board-geometry";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { cn } from "@/lib/utils";

type ReflectionCuePlace = "cell" | "row-clue" | "column-clue" | "stock";

const cueOutlineClassNames = {
  cell: "inset-1",
  "row-clue": "inset-0.5",
  "column-clue": "inset-0.5",
  stock: "inset-0.5",
} as const satisfies Record<ReflectionCuePlace, string>;

const spotlightClassNames = {
  cell: "inset-0",
  "row-clue": "inset-y-0 -inset-x-[5%]",
  "column-clue": "inset-x-0 -inset-y-[5%]",
  stock: "inset-0",
} as const satisfies Record<ReflectionCuePlace, string>;

/** 盤面の端のマスでは、枠の口にある光路の端まで浮かび上がらせる。 */
function getCellSpotlightStyle(
  boardEdges: readonly ReflectionSide[],
): CSSProperties {
  return Object.fromEntries(
    boardEdges.map((side) => [side, `${-LASER_TIP_OUTSET * 100}%`]),
  );
}

const pointerPlacements = {
  cell: "center",
  "row-clue": "center",
  "column-clue": "center",
  stock: "below",
} as const satisfies Record<ReflectionCuePlace, "below" | "center">;

type ReflectionCueLayerProps = {
  cues: readonly ReflectionCue[];
  place: ReflectionCuePlace;
  cell?: ReflectionCell;
  boardEdges?: readonly ReflectionSide[];
};

type HintPlacement = {
  frame: HowToPlayPressHintFrame;
  pointer: HowToPlayPressHintPointer;
  corner?: HowToPlayPressHintCorner;
};

function getHintPlacement(
  place: ReflectionCuePlace,
  cell: ReflectionCell | undefined,
): HintPlacement {
  switch (place) {
    case "cell":
      if (cell === null || cell === undefined) {
        return { frame: "inside", pointer: "center" };
      }
      return {
        frame: "inside",
        pointer: "inside-corner",
        corner: cell === "backslash" ? "bottom-left" : "bottom-right",
      };
    case "row-clue":
    case "column-clue":
      return { frame: "edge", pointer: "outside-corner" };
    case "stock":
      return { frame: "edge", pointer: "inside-corner", corner: "bottom-left" };
  }
}

export function ReflectionCueLayer({
  cues,
  place,
  cell,
  boardEdges = [],
}: ReflectionCueLayerProps) {
  return cues.map(function renderCue(cue) {
    if (cue.kind === "hint") {
      return (
        <HowToPlayPressHint
          key={cue.kind}
          outline="square"
          {...getHintPlacement(place, cell)}
        />
      );
    }
    if (cue.kind === "spotlight") {
      return (
        <span
          key={cue.kind}
          className="pointer-events-none absolute inset-0"
          style={getCellSpotlightStyle(boardEdges)}
        >
          <TutorialSpotlight active className={spotlightClassNames[place]} />
        </span>
      );
    }
    return (
      <span
        key={cue.kind}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute",
          cueOutlineClassNames[place],
        )}
      >
        {cue.kind === "mark" ? (
          cue.pointed ? (
            <TutorialCue
              kind="pointer"
              recallId={cue.recallId}
              placement={pointerPlacements[place]}
            />
          ) : (
            <TutorialCue kind="mark" recallId={cue.recallId} />
          )
        ) : (
          <TutorialCue kind="acknowledgement" id={cue.id} />
        )}
      </span>
    );
  });
}
