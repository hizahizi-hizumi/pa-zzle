import type { Ref } from "react";
import { getSeparationNoticeLines } from "@/games/bridges/ui/BridgesPlay/separation-notice";

type BridgesSeparationNoticeProps = {
  groupCount: number;
  ref?: Ref<HTMLParagraphElement>;
};

export function BridgesSeparationNotice({
  groupCount,
  ref,
}: BridgesSeparationNoticeProps) {
  const { situation, rule } = getSeparationNoticeLines(groupCount);
  return (
    <p ref={ref} className="text-center text-play-context">
      {situation}
      <br />
      {rule}
    </p>
  );
}
