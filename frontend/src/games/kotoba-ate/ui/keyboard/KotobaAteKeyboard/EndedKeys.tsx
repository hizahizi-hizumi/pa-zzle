import { playMenuOperationItems } from "@/components/play-menu-operations";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import {
  useReleaseHandlers,
  useSettledPressGuard,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import type { KotobaAteKeyGround } from "@/games/kotoba-ate/ui/mark-appearance";

type EndedKeysProps = {
  ground: KotobaAteKeyGround;
  onReplay: () => void;
  onStartNewProblem: () => void;
};

const { replay, startNewProblem } = playMenuOperationItems;

export function EndedKeys({
  ground,
  onReplay,
  onStartNewProblem,
}: EndedKeysProps) {
  const replayHandlers = useReleaseHandlers(onReplay);
  const startNewProblemHandlers = useReleaseHandlers(onStartNewProblem);
  const ignoreUnsettledPress = useSettledPressGuard();
  return (
    <div
      className="grid grid-cols-2 gap-2"
      onPointerDownCapture={ignoreUnsettledPress}
    >
      <ActionKey ground={ground} tone="edit" handlers={replayHandlers}>
        <replay.icon />
        {replay.label}
      </ActionKey>
      <ActionKey ground={ground} tone="edit" handlers={startNewProblemHandlers}>
        <startNewProblem.icon />
        {startNewProblem.label}
      </ActionKey>
    </div>
  );
}
