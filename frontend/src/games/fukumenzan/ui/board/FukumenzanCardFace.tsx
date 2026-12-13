import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { cn } from "@/lib/utils";

type FukumenzanCardFaceProps = {
  digit: FukumenzanDigit;
  noticed?: boolean;
  lifted?: boolean;
};

export function FukumenzanCardFace({
  digit,
  noticed = false,
  lifted = false,
}: FukumenzanCardFaceProps) {
  return (
    <span
      className={cn(
        "relative flex size-full items-center justify-center rounded-[14%] border-2 font-sans font-semibold leading-none [font-size:min(60cqh,80cqw)]",
        fukumenzanToneClassNames.cardFace,
        noticed && fukumenzanToneClassNames.notice,
        lifted && "opacity-35",
      )}
    >
      {noticed && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-0 rounded-[inherit]",
            fukumenzanToneClassNames.noticeFill,
          )}
        />
      )}
      <span className="relative">{digit}</span>
    </span>
  );
}
