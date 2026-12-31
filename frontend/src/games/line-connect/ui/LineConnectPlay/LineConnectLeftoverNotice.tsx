type LineConnectLeftoverNoticeProps = {
  hasLeftover: boolean;
};

/** 読み上げは `LineConnectStatusAnnouncement` が受け持つ。 */
export function LineConnectLeftoverNotice({
  hasLeftover,
}: LineConnectLeftoverNoticeProps) {
  return hasLeftover ? (
    <p className="absolute inset-x-0 top-full pt-1 text-center text-play-context">
      空きマスがあります
    </p>
  ) : null;
}
