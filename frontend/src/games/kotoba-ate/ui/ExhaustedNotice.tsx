import { playMenuOperationItems } from "@/components/play-menu-operations";
import { Button } from "@/components/ui/button";

type ExhaustedNoticeProps = {
  onReplay: () => void;
  onStartNewProblem: () => void;
};

export const EXHAUSTED_NOTICE_LABEL = "回数切れ";

const { replay, startNewProblem } = playMenuOperationItems;

export function ExhaustedNotice({
  onReplay,
  onStartNewProblem,
}: ExhaustedNoticeProps) {
  return (
    <div
      role="status"
      className="flex size-full flex-col items-center justify-center gap-4"
    >
      <p className="text-play-context">{EXHAUSTED_NOTICE_LABEL}</p>
      <div className="flex justify-center gap-2">
        <Button type="button" variant="secondary" onClick={onReplay}>
          <replay.icon />
          {replay.label}
        </Button>
        <Button type="button" variant="secondary" onClick={onStartNewProblem}>
          <startNewProblem.icon />
          {startNewProblem.label}
        </Button>
      </div>
    </div>
  );
}
