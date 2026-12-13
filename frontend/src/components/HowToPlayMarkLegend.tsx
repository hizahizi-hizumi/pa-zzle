import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";

export type HowToPlayShownMarks = { allowed: boolean; disallowed: boolean };

type HowToPlayMarkLegendProps = {
  /** 記号の意味。手のルールでは手の動詞で言う（✓ 通れる・✕ 通れない など）。 */
  labels: HowToPlayVerdictLabels;
  shownMarks: HowToPlayShownMarks;
};

export function HowToPlayMarkLegend({
  labels,
  shownMarks,
}: HowToPlayMarkLegendProps) {
  const allowed = (
    <HowToPlayVerdictLine mark={<HowToPlayVerdictMark verdict="allowed" />}>
      {labels.allowed}
    </HowToPlayVerdictLine>
  );
  const disallowed = (
    <HowToPlayVerdictLine mark={<HowToPlayVerdictMark verdict="disallowed" />}>
      {labels.disallowed}
    </HowToPlayVerdictLine>
  );
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "both",
          shown: shownMarks.allowed && shownMarks.disallowed,
          content: (
            <span className="flex items-center gap-4">
              {allowed}
              <span className="sr-only">、</span>
              {disallowed}
            </span>
          ),
        },
        {
          id: "allowed",
          shown: shownMarks.allowed && !shownMarks.disallowed,
          content: allowed,
        },
        {
          id: "disallowed",
          shown: !shownMarks.allowed && shownMarks.disallowed,
          content: disallowed,
        },
      ]}
    />
  );
}
