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
      className="grid grid-cols-2 gap-2"
      onPointerDownCapture={ignoreUnsettledPress}
    >
      <ActionKey tone="start" handlers={replayHandlers}>
        <replay.icon />
        {replay.label}
      </ActionKey>
      <ActionKey tone="start" handlers={startNewProblemHandlers}>
        <startNewProblem.icon />
        {startNewProblem.label}
      </ActionKey>
    </div>
  );
}
