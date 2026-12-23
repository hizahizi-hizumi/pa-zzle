export const STUCK_NOTICE_LABEL = "待機枠がいっぱいで手詰まり";

/** `ShuttleParkingScene` の `LOT_NOTICE_HEIGHT` に収まるよう、1行に詰める。 */
export function ShuttleParkingStuckNotice() {
  return (
    <p
      role="status"
      className="mx-auto w-fit max-w-full whitespace-nowrap rounded-lg bg-background px-3 py-1.5 text-play-context shadow-raised"
    >
      {STUCK_NOTICE_LABEL}
    </p>
  );
}
