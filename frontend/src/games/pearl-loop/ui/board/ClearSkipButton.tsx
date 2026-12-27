type ClearSkipButtonProps = { onSkip: () => void };

/** クリア演出の間、いちばん近い `relative` の範囲のどこを押しても、演出を飛ばせるようにする。 */
export function ClearSkipButton({ onSkip }: ClearSkipButtonProps) {
  return (
    <button
      type="button"
      aria-label="演出を飛ばす"
      className="absolute inset-0 z-10 cursor-default touch-manipulation bg-transparent outline-none"
      onClick={onSkip}
    />
  );
}
