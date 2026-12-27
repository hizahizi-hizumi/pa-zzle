import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  countLineConnectExampleLeftoverCells,
  type LineConnectExampleBoard,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";

type CoverageCaptionProps = {
  example: LineConnectExampleBoard;
};

const coverageLabels: HowToPlayVerdictLabels = {
  allowed: "完成",
  disallowed: "未完成",
};

export function CoverageCaption({ example }: CoverageCaptionProps) {
  if (example.session.status === "cleared") {
    return <HowToPlayVerdict verdict="allowed" labels={coverageLabels} />;
  }
  const leftoverCount = countLineConnectExampleLeftoverCells(example);
  return leftoverCount > 0 ? (
    <HowToPlayVerdict
      verdict="disallowed"
      labels={coverageLabels}
      ruleReason={`空きマスが${leftoverCount}個ある`}
    />
  ) : (
    <HowToPlayVerdict verdict="incomplete" labels={coverageLabels} />
  );
}
