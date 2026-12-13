import {
  TutorialScrimFrame,
  type TutorialScrimFrameProps,
} from "@/components/TutorialOverlay/TutorialScrimFrame";
import {
  TutorialStage,
  type TutorialStageProps,
} from "@/components/TutorialOverlay/TutorialStage";

export type {
  TutorialBoardIntro,
  TutorialFinish,
  TutorialIntroScene,
  TutorialPlayStart,
  TutorialRuleListItem,
} from "@/components/TutorialOverlay/TutorialScreen";
export type { TutorialStageBoardIntro } from "@/components/TutorialOverlay/TutorialStage";

type TutorialOverlayProps =
  | (TutorialScrimFrameProps & { presentation?: "scrim" })
  | (TutorialStageProps & { presentation: "stage" });

export function TutorialOverlay(props: TutorialOverlayProps) {
  if (props.presentation === "stage") {
    return <TutorialStage {...props} />;
  }
  return <TutorialScrimFrame {...props} />;
}
