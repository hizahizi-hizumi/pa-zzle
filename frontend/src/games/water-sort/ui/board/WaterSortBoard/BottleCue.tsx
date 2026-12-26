import type { CSSProperties } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import type { WaterSortBottleCue } from "@/games/water-sort/ui/board/bottle-cue";
import {
  getTubeBoxBottomRadius,
  STOPPER_HEAD_TOP,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

const OUTLINE_GAP_PX = 3;

/** ガラスと重ならないよう、外側から囲む。 */
function getTubeOutlineStyle(geometry: TubeGeometry): CSSProperties {
  const bottomRadius = getTubeBoxBottomRadius(geometry);
  return {
    inset: -OUTLINE_GAP_PX,
    borderRadius: `5px 5px 50% 50% / 5px 5px ${bottomRadius} ${bottomRadius}`,
  };
}

/**
 * そろった試験管の印の形。そろった印は置き場所の上の縁に載るので、口から上に出たゴム栓の頭より、
 * 印の大きさの分だけ上から囲み、印を栓に重ねない。
 */
function getStopperedTubeOutlineStyle(geometry: TubeGeometry): CSSProperties {
  return {
    ...getTubeOutlineStyle(geometry),
    top: `calc(${(STOPPER_HEAD_TOP / geometry.height) * 100}% - 12px)`,
  };
}

type BottleCueProps = {
  cue: WaterSortBottleCue;
  geometry: TubeGeometry;
};

export function BottleCue({ cue, geometry }: BottleCueProps) {
  return (
    <span
      aria-hidden="true"
      data-bottle-cue={cue.kind === "completed" ? "completed" : "hint"}
      className="pointer-events-none absolute"
      style={
        cue.kind === "completed"
          ? getStopperedTubeOutlineStyle(geometry)
          : getTubeOutlineStyle(geometry)
      }
    >
      {cue.kind === "completed" ? (
        <TutorialCue kind="achievement" />
      ) : (
        <TutorialCue
          kind="pointer"
          recallId={cue.kind === "recall" ? cue.id : null}
        />
      )}
    </span>
  );
}
