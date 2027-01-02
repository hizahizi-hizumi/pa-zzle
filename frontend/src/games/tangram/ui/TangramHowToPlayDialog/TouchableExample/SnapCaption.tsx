import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";

type SnapCaptionProps = {
  /** 置く前は手がかりの示す所、置いた後は置いた所。 */
  spot: "corner" | "side";
};

const spotLabels = { corner: "角に合う", side: "輪郭の途中" } as const;
const spots = ["corner", "side"] as const;

export function SnapCaption({ spot }: SnapCaptionProps) {
  return (
    <HowToPlayCaptionLayers
      layers={spots.map((shown) => ({
        id: shown,
        shown: shown === spot,
        content: spotLabels[shown],
      }))}
    />
  );
}
