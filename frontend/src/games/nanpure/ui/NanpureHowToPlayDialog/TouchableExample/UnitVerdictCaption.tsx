import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { NanpureUnitKind } from "@/games/nanpure/puzzle/rules";
import { describeNanpureConflictKinds } from "@/games/nanpure/ui/NanpureHowToPlayDialog/conflict-reason";
import type { NanpureExampleVerdict } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";

type UnitVerdictCaptionProps = {
  verdict: NanpureExampleVerdict;
  otherConflictKinds: readonly NanpureUnitKind[];
};

const shapeLabels = { allowed: "できる", disallowed: "できない" };

export function UnitVerdictCaption({
  verdict,
  otherConflictKinds,
}: UnitVerdictCaptionProps) {
  return (
    <HowToPlayVerdict
      verdict={verdict}
      labels={shapeLabels}
      reason={describeNanpureConflictKinds(otherConflictKinds, { also: true })}
    />
  );
}
