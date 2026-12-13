import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  type BridgesExampleBoard,
  judgeBridgesExampleConnection,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/example-board";
import { overIslandsReason } from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/caption-words";

type ConnectionCaptionProps = {
  example: BridgesExampleBoard;
};

const connectionLabels: HowToPlayVerdictLabels = {
  allowed: "できる",
  disallowed: "できない",
};

export function ConnectionCaption({ example }: ConnectionCaptionProps) {
  const { verdict, overIslands } = judgeBridgesExampleConnection(example);
  return (
    <HowToPlayVerdict
      verdict={verdict}
      labels={connectionLabels}
      reason={overIslands ? overIslandsReason : undefined}
    />
  );
}
