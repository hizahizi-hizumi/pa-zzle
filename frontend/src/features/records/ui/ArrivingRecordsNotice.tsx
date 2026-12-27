export function ArrivingRecordsNotice() {
  return (
    <p
      role="status"
      // 返事はすぐに届くことが多いので、少し待ってから見せ、一瞬だけ出て消えないようにする。
      className="py-12 text-center text-supporting text-muted-foreground animate-in fade-in duration-(--duration-slow) delay-(--duration-slow) fill-mode-backwards motion-reduce:animate-none"
    >
      記録を読み込んでいます
    </p>
  );
}
