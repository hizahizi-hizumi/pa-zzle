import { playMenuOperationItems } from "@/components/play-menu-operations";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import {
  useReleaseHandlers,
  useSettledPressGuard,
} from "@/games/kotoba-ate/ui/keyboard/key-press";

type EndedKeysProps = {
  onReplay: () => void;
  onStartNewProblem: () => void;
};

const { replay, startNewProblem } = playMenuOperationItems;

export function EndedKeys({ onReplay, onStartNewProblem }: EndedKeysProps) {
  const replayHandlers = useReleaseHandlers(onReplay);
  const startNewProblemHandlers = useReleaseHandlers(onStartNewProblem);
  const ignoreUnsettledPress = useSettledPressGuard();
  return (
    <div
      className="grid grid-cols-2 gap-play-groups"
      onPointerDownCapture={ignoreUnsettledPress}
    >
      <ActionKey handlers={replayHandlers}>
        <replay.icon className="size-[1em]" />
        <span className="font-medium">{replay.label}</span>
      </ActionKey>
      <ActionKey handlers={startNewProblemHandlers}>
        <startNewProblem.icon className="size-[1em]" />
        <span className="font-medium">{startNewProblem.label}</span>
      </ActionKey>
    </div>
  );
}
