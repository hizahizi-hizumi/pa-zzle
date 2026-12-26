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
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { cn } from "@/lib/utils";

type ReflectionCuePlace = "cell" | "clue" | "stock";

const cueOutlineClassNames = {
  // 斜め鏡の両端に枠が重ならないよう、マスの縁に寄せる。
  cell: "inset-px",
  clue: "inset-0.5",
  // 選んでいる面の縁に重ねる。
  stock: "inset-[calc(var(--reflection-stock-px)*3)] rounded-md",
} as const satisfies Record<ReflectionCuePlace, string>;

const pointerPlacements = {
  cell: "center",
  clue: "center",
  stock: "below",
} as const satisfies Record<ReflectionCuePlace, "below" | "center">;

type ReflectionCueLayerProps = {
  cues: readonly ReflectionCue[];
  place: ReflectionCuePlace;
  cell?: ReflectionCell;
  /** 浮かび上がらせる範囲を、置き場所の縁より外へ広げる。 */
  spotlightInsets?: CSSProperties;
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
    case "clue":
      return { frame: "edge", pointer: "outside-corner" };
    case "stock":
      return { frame: "edge", pointer: "inside-corner", corner: "bottom-left" };
  }
}

export function ReflectionCueLayer({
  cues,
  place,
  cell,
  spotlightInsets,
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
          style={spotlightInsets}
        >
          <TutorialSpotlight active className="inset-0" />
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
