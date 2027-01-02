import { useRef } from "react";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";

type ShuttleParkingBlockedAnnouncementProps = {
  operation: ShuttleParkingOperation | null;
};

const blockedReasonTexts = {
  "path-blocked": "前に車があるので、出られません",
  "dead-end": "この車を枠に入れると、すぐ手詰まりになるので出せません",
} as const;

/** 車の動きと枠の言葉で見せる出せないわけを、読み上げでも伝える。 */
export function ShuttleParkingBlockedAnnouncement({
  operation,
}: ShuttleParkingBlockedAnnouncementProps) {
  // 知らせは保存されるので、開き直したときに、前のわけをもう一度読み上げない。
  const openedOperationIdRef = useRef(operation?.id ?? null);
  const text =
    operation?.type === "blocked" &&
    operation.id !== openedOperationIdRef.current
      ? blockedReasonTexts[operation.reason]
      : "";
  return (
    <p role="status" className="sr-only">
      {/* 同じわけが続いても読み上げ直されるよう、操作ごとに文の要素を作り直す。 */}
      <span key={operation?.id}>{text}</span>
    </p>
  );
}
