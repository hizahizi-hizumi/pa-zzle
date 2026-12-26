/** 枠が空いていても出るので、出せない車ばかりだと分かるように言う。 */
export const STUCK_NOTICE_LABEL = "どれを出しても手詰まり";

/** `ShuttleParkingScene` の `LOT_NOTICE_SPACE` に収まるよう、1行に詰める。 */
export function ShuttleParkingStuckNotice() {
  return (
    <p
      role="status"
      className="mx-auto w-fit max-w-full whitespace-nowrap rounded-lg bg-play-given px-3 py-1.5 text-play-board text-play-context"
    >
      {STUCK_NOTICE_LABEL}
    </p>
  );
}
