import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  type LineConnectExampleBoard,
  listLineConnectExampleConnectedLines,
  listLineConnectExampleInitiallyConnectedLines,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";

type CrossingCaptionProps = {
  example: LineConnectExampleBoard;
};

export function CrossingCaption({ example }: CrossingCaptionProps) {
  const connected = listLineConnectExampleConnectedLines(example);
  const [line = 0] = listLineConnectExampleInitiallyConnectedLines(example);
  const allConnected =
    connected.length === example.session.problem.board.pairs.length;
  const labels: HowToPlayVerdictLabels = {
    allowed: allConnected
      ? "両方つながった"
      : `${line + 1}の線はつながっている`,
    disallowed: `${line + 1}の線が切れた`,
  };
  return (
    <HowToPlayVerdict
      verdict={connected.includes(line) ? "allowed" : "disallowed"}
      labels={labels}
    />
  );
}
