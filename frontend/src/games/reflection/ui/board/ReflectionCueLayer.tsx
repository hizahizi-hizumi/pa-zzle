import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
  type HowToPlayPressHintFrame,
  type HowToPlayPressHintPointer,
} from "@/components/HowToPlayPressHint";
import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { ReflectionCell } from "@/games/reflection/puzzle/board";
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
        <TutorialSpotlight
          key={cue.kind}
          active
          className={spotlightClassNames[place]}
        />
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
