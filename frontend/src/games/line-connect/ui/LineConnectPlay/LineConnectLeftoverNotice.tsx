import { useRef } from "react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { animateLineConnectLeftoverText } from "@/games/line-connect/ui/board/animate-notice";
import { useNoticeAnimation } from "@/games/line-connect/ui/board/use-notice-animation";

type LineConnectLeftoverNoticeProps = {
  hasLeftover: boolean;
  notice: LineConnectPlayNotice | null;
};

/** 読み上げは `LineConnectStatusAnnouncement` が受け持つ。 */
export function LineConnectLeftoverNotice({
  hasLeftover,
  notice,
}: LineConnectLeftoverNoticeProps) {
  const textRef = useRef<HTMLParagraphElement>(null);
  useNoticeAnimation(textRef, notice, animateLineConnectLeftoverText);

  return hasLeftover ? (
    <p
      ref={textRef}
      className="absolute inset-x-0 top-full pt-1 text-center text-play-context"
    >
      空きマスがあります
    </p>
  ) : null;
}
