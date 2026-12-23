import type { ReactNode } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { LineConnectCellCue } from "@/games/line-connect/ui/board/cell-cue";

type LineConnectCellProps = {
  cell: number;
  name: string;
  disabled: boolean;
  isTabStop: boolean;
  cue: LineConnectCellCue | undefined;
  spotlit: boolean;
  onPress: (cell: number) => void;
  onFocus: (cell: number) => void;
};

// 布は、テーマによらず明るい。
function renderCue(cue: LineConnectCellCue): ReactNode {
  if (cue.kind === "connected") {
    return <TutorialCue kind="acknowledgement" id={cue.id} ground="light" />;
  }
  const { recallId, pointer } = cue;
  return pointer === "none" ? (
    <TutorialCue kind="mark" recallId={recallId} ground="light" />
  ) : (
    <TutorialCue
      kind="pointer"
      recallId={recallId}
      placement="center"
      swipe={pointer === "tap" ? undefined : pointer.swipe}
      ground="light"
    />
  );
}

/** 読み上げとキーボードのための操作。指とマウスは盤面が直接受けるので、触れる面にはしない。 */
export function LineConnectCell({
  cell,
  name,
  disabled,
  isTabStop,
  cue,
  spotlit,
  onPress,
  onFocus,
}: LineConnectCellProps) {
  return (
    <button
      type="button"
      aria-label={name}
      data-cell={cell}
      disabled={disabled}
      tabIndex={isTabStop ? 0 : -1}
      onFocus={() => onFocus(cell)}
      onClick={() => onPress(cell)}
      className="pointer-events-none relative min-h-0 min-w-0 rounded-[14%] outline-none focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-ring"
    >
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {cue === undefined ? null : (
        <span aria-hidden="true" className="absolute inset-[4%] rounded-[14%]">
          {renderCue(cue)}
        </span>
      )}
    </button>
  );
}
